/**
 * Test uparivanja igrača sa stranice izveštaja sa našom bazom
 * (lib/player-matching.ts) — uključujući slučaj „Xande Silva“ koji se pojavio
 * kao igrač pogrešnog kluba.
 */
import { matchPagePlayers, scoreNameMatch } from "./lib/player-matching";

let pass = 0, fail = 0;
const ok = (l: string, c: boolean, extra = "") => (c ? pass++ : (fail++, console.log(`FAIL ${l}${extra ? " — " + extra : ""}`)));

const HOME = "club-oly", AWAY = "club-ira";
const db = [
  { id: "oly-silva", first_name: "Pedro", last_name: "Silva", club_id: HOME },
  { id: "oly-kaabi", first_name: "Ayoub", last_name: "El Kaabi", club_id: HOME },
  { id: "oly-jota", first_name: "", last_name: "Jota", club_id: HOME },
  { id: "ira-xande", first_name: "Xande", last_name: "Silva", club_id: AWAY },
  { id: "ira-joao", first_name: "Joao", last_name: "Silva", club_id: AWAY },
  { id: "ira-jovic", first_name: "Luka", last_name: "Jović", club_id: AWAY },
];

// Na stranici je samo Xande Silva (Iraklis, gost) — Olympiacos nema nikakvog „Silva“.
const page = [
  { nameOnPage: "Xande Silva", isHome: false as boolean | null },
  { nameOnPage: "Ayoub El Kaabi", isHome: true as boolean | null },
  { nameOnPage: "Luka Jovic", isHome: false as boolean | null },
];
const m = matchPagePlayers(db, page, HOME);
ok("Xande Silva ide Iraklisu", m.get("ira-xande")?.nameOnPage === "Xande Silva");
ok("Silva iz Olympiacosa NE preuzima Xande Silvu", !m.has("oly-silva"));
ok("drugi Silva iz Iraklisa NE preuzima isti red", !m.has("ira-joao"));
ok("El Kaabi se upari", m.get("oly-kaabi")?.nameOnPage === "Ayoub El Kaabi");
ok("dijakritici (Jović ↔ Jovic)", m.get("ira-jovic")?.nameOnPage === "Luka Jovic");
ok("jedan red sa stranice najviše jednom", new Set([...m.values()]).size === m.size);

// Dva Silve u istom klubu: razlikuje ih ime.
const two = matchPagePlayers(
  db.filter((p) => p.club_id === AWAY),
  [{ nameOnPage: "Joao Silva", isHome: false }, { nameOnPage: "Xande Silva", isHome: false }],
  HOME
);
ok("Joao Silva → Joao", two.get("ira-joao")?.nameOnPage === "Joao Silva");
ok("Xande Silva → Xande", two.get("ira-xande")?.nameOnPage === "Xande Silva");

// Samo prezime na stranici („Silva“) i jedan kandidat po strani.
const sur = matchPagePlayers(
  [db[3]],
  [{ nameOnPage: "Silva", isHome: false }],
  HOME
);
ok("samo prezime na stranici se upari", sur.get("ira-xande")?.nameOnPage === "Silva");

// Početno slovo imena.
ok("„X. Silva“ jače od „J. Silva“", scoreNameMatch(db[3], "X. Silva") > scoreNameMatch(db[3], "J. Silva"));
ok("Jota Silva ≠ Xande Silva po imenu (kažnjeno)", scoreNameMatch(db[3], "Jota Silva") < scoreNameMatch(db[3], "Xande Silva"));

// Strana nepoznata (null): uparuje se po imenu, ali i dalje jedan-na-jedan.
const unk = matchPagePlayers(db, [{ nameOnPage: "Xande Silva", isHome: null }], HOME);
ok("strana nepoznata: ipak tačan klub zahvaljujući imenu", unk.get("ira-xande") !== undefined && !unk.has("oly-silva") && !unk.has("ira-joao"));

// Igrač sa jednim imenom u bazi (first_name prazno).
const single = matchPagePlayers([db[2]], [{ nameOnPage: "Jota", isHome: true }], HOME);
ok("jedno ime u bazi", single.get("oly-jota")?.nameOnPage === "Jota");

// Nepovezani ljudi se ne upare.
ok("potpuno različito ime nije par", scoreNameMatch(db[0], "Marcos Alonso") === 0);


// --- Drugačija transkripcija prezimena i nadimci (izveštaj ESPN, 2026-12) ---------
const volos = { id: "vol-gero", first_name: "Athanasios", last_name: "Papathanasiou-Gerofokas", club_id: "club-vol" };
const ast = { id: "ast-chrys", first_name: "Konstantinos", last_name: "Chrysopoulos", club_id: "club-ast" };
const ira = { id: "ira-ivi", first_name: "Ivi", last_name: "López", club_id: "club-ira" };
ok("Gerofokoas ↔ Gerofokas (razlika od jednog slova, crtica)", scoreNameMatch(volos, "Athanasios Papathanasiou Gerofokoas") >= 35);
ok("Chrisopoulos ↔ Chrysopoulos", scoreNameMatch(ast, "Konstantinos Chrisopoulos") >= 35);
ok("približno prezime uz DRUGO ime nije par", scoreNameMatch(ast, "Nikos Chrisopoulos") < 35);
ok("približno prezime bez imena nije par", scoreNameMatch(ast, "Chrisopoulos") < 35);
ok("kratko prezime (5 slova) se ne uparuje približno (Silva ≠ Silve)", scoreNameMatch(db[3], "Xande Silve") === 0);
ok("nadimak: „Ivi“ ↔ Ivi López", scoreNameMatch(ira, "Ivi") >= 35);
ok("nadimak ne važi za drugačije ime", scoreNameMatch(ira, "Ivan") === 0);
const fz = matchPagePlayers([volos], [{ nameOnPage: "Athanasios Papathanasiou Gerofokoas", isHome: null }], "club-vol");
ok("matchPagePlayers prihvata približno prezime", fz.get("vol-gero") !== undefined);
const nk = matchPagePlayers([ira], [{ nameOnPage: "Ivi", isHome: false }], "club-oly");
ok("nadimak ide samo igraču sa iste strane", nk.get("ira-ivi") !== undefined);
const nk2 = matchPagePlayers([ira], [{ nameOnPage: "Ivi", isHome: true }], "club-oly");
ok("nadimak sa druge strane meča se ne uparuje", nk2.size === 0);
// Tačno ime i dalje pobeđuje približno: dva slična prezimena u istom klubu.
const pap = matchPagePlayers(
  [
    { id: "a", first_name: "Giorgos", last_name: "Papadopoulos", club_id: "c" },
    { id: "b", first_name: "Nikos", last_name: "Papadopoulou", club_id: "c" },
  ],
  [{ nameOnPage: "Nikos Papadopoulou", isHome: true }],
  "c"
);
ok("tačno ime pobeđuje približno (Papadopoulou ≠ Papadopoulos)", pap.get("b") !== undefined && !pap.has("a"));

// „Iñigo“ na izveštaju (samo ime, sa ñ) ↔ Iñigo Piña u bazi.
const inigo = { id: "inigo", first_name: "Iñigo", last_name: "Piña", club_id: "club-x" };
ok("nadimak sa ñ: „Iñigo“ ↔ Iñigo Piña", scoreNameMatch(inigo, "Iñigo") >= 35);
ok("„Inigo“ bez ñ ↔ Iñigo Piña", scoreNameMatch(inigo, "Inigo") >= 35);
ok("pun naziv „Iñigo Piña“ i dalje tačan pogodak", scoreNameMatch(inigo, "Iñigo Piña") === 100);
const ing = matchPagePlayers([inigo], [{ nameOnPage: "Iñigo", isHome: true }], "club-x");
ok("matchPagePlayers: „Iñigo“ → Iñigo Piña", ing.get("inigo") !== undefined);

// ESPN piše „Tsiggaras“, u bazi je ispravno „Tsingaras“ (razlika od jednog slova).
const tsin = { id: "tsin", first_name: "Theocharis", last_name: "Tsingaras", club_id: "club-atr" };
ok("Tsiggaras (ESPN) ↔ Tsingaras (baza)", scoreNameMatch(tsin, "Theocharis Tsiggaras") >= 35);
ok("Tsiggaras uz drugo ime nije par", scoreNameMatch(tsin, "Nikos Tsiggaras") < 35);

// ESPN piše „Simelidis“, u bazi je ispravno „Symelidis“ (y/i).
const sym = { id: "sym", first_name: "Panagiotis", last_name: "Symelidis", club_id: "club-lev" };
ok("Simelidis (ESPN) ↔ Symelidis (baza)", scoreNameMatch(sym, "Panagiotis Simelidis") >= 35);

// ESPN piše „Shelis“, u bazi je ispravno „Sielis“ (šestoslovno prezime, jedno slovo razlike).
const sie = { id: "sie", first_name: "Christos", last_name: "Sielis", club_id: "club-ofi" };
ok("Shelis (ESPN) ↔ Sielis (baza)", scoreNameMatch(sie, "Christos Shelis") >= 35);
ok("Shelis uz drugo ime nije par", scoreNameMatch(sie, "Nikos Shelis") < 35);
ok("Shelis bez imena nije par", scoreNameMatch(sie, "Shelis") < 35);

// ESPN piše „Hatim Essaoubi“, u bazi je „Hatim Es-Saoubi“ (crtica).
const essa = { id: "essa", first_name: "Hatim", last_name: "Es-Saoubi", club_id: "club-x" };
ok("Essaoubi ↔ Es-Saoubi (crtica)", scoreNameMatch(essa, "Hatim Essaoubi") >= 35);
ok("Es-Saoubi tačan zapis i dalje 100", scoreNameMatch(essa, "Hatim Es-Saoubi") === 100);
ok("Essaoubi uz drugo ime nije par", scoreNameMatch(essa, "Nikos Essaoubi") < 35);
ok("samo prezime „Essaoubi“ (bez imena) je par", scoreNameMatch(essa, "Essaoubi") >= 35);
const ess = matchPagePlayers([essa], [{ nameOnPage: "Hatim Essaoubi", isHome: true }], "club-x");
ok("matchPagePlayers: Essaoubi → Es-Saoubi", ess.get("essa") !== undefined);

console.log(`${pass} prošlo, ${fail} palo`);
process.exit(fail ? 1 : 0);
