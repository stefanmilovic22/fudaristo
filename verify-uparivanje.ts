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

console.log(`${pass} prošlo, ${fail} palo`);
process.exit(fail ? 1 : 0);
