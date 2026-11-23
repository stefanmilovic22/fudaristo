/**
 * Test ESPN parsera na sintetičkom odgovoru (isti oblik kao site.api.espn.com
 * summary). Proverava minute igrača — jedino što se ne čita direktno iz ESPN-a.
 */
import { parseEspnSummary } from "./lib/espn-parser";

let pass = 0, fail = 0;
const ok = (l: string, c: boolean, extra = "") => (c ? pass++ : (fail++, console.log(`FAIL ${l}${extra ? " — " + extra : ""}`)));

const ath = (id: number, name: string) => ({ id: String(id), fullName: name });
const sec = (min: number) => ({ value: min * 60 });
const sub = (inId: number, outId: number, min: number) => ({
  type: { type: "substitution" },
  clock: sec(min),
  participants: [{ athlete: ath(inId, "in") }, { athlete: ath(outId, "out") }],
});

const json = {
  header: { competitions: [{ competitors: [
    { homeAway: "home", score: "1", team: { id: "10", displayName: "Home FC" } },
    { homeAway: "away", score: "0", team: { id: "20", displayName: "Away FC" } },
  ] }] },
  rosters: [
    { homeAway: "home", roster: [
      { athlete: ath(1, "Starter Full"), starter: true, stats: [{ name: "totalGoals", value: 1 }] },
      { athlete: ath(2, "Starter Off67"), starter: true, subbedOut: true },
      { athlete: ath(3, "Sub On67"), starter: false, subbedIn: true },
      { athlete: ath(4, "Sub Late92"), starter: false, subbedIn: true },
      { athlete: ath(5, "Starter Off93"), starter: true, subbedOut: true },
      { athlete: ath(6, "Unused Sub"), starter: false },
      { athlete: ath(7, "Off No Event"), starter: true, subbedOut: true },
      { athlete: ath(8, "On No Event"), starter: false, subbedIn: true },
    ] },
    { homeAway: "away", roster: [] },
  ],
  keyEvents: [sub(3, 2, 67), sub(4, 5, 92)],
};

const r = parseEspnSummary(json);
const by = (n: string) => r.players.find((p) => p.nameOnPage.includes(n))!;

ok("starter bez izmene = 90", by("Starter Full").minutesPlayed === 90);
ok("gol se čita", by("Starter Full").goals === 1);
ok("starter izašao u 67. = 67", by("Off67").minutesPlayed === 67);
ok("rezerva ušla u 67. = 23", by("Sub On67").minutesPlayed === 23, String(by("Sub On67").minutesPlayed));
ok("rezerva ušla u 92. (nadoknada) = bar 1, ne negativno", by("Late92").minutesPlayed === 1, String(by("Late92").minutesPlayed));
ok("starter izašao u 92. ne prelazi 90", by("Off93").minutesPlayed === 90, String(by("Off93").minutesPlayed));
ok("neiskorišćena rezerva = 0", by("Unused").minutesPlayed === 0);
ok("izašao bez događaja → upozorenje", r.warnings.some((w) => w.includes("Off No Event")));
ok("ušao bez događaja → 1 min + upozorenje", by("On No Event").minutesPlayed === 1 && r.warnings.some((w) => w.includes("On No Event")));
ok("nijedan igrač nema negativne minute", r.players.every((p) => (p.minutesPlayed ?? 0) >= 0));
ok("rezultat 1:0", r.homeScore === 1 && r.awayScore === 0);


// ---------------------------------------------------------------------------
// Penali: odbranjen penal (+5 golmanu), izvođaču −2; golman se određuje iz učesnika
// događaja ili kao golman protivničke strane koji je bio u igri u tom minutu.
// ---------------------------------------------------------------------------
const gk = (id: number, name: string, extra: object = {}) => ({ athlete: ath(id, name), position: { abbreviation: "G" }, ...extra });
const pl = (id: number, name: string, extra: object = {}) => ({ athlete: ath(id, name), position: { abbreviation: "M" }, ...extra });
const penEvent = (type: string, min: number, shooterId: number, teamId: string, extra: object = {}) => ({
  type: { type, text: type.replace(/---/g, " - ") },
  clock: sec(min),
  team: { id: teamId },
  participants: [{ athlete: ath(shooterId, "x") }],
  ...extra,
});

const base = (keyEvents: any[], rosterTweak?: (r: any) => void) => {
  const rosters: any = [
    { homeAway: "home", roster: [
      gk(101, "Home Keeper", { starter: true, stats: [{ name: "saves", value: 4 }] }),
      pl(102, "Home Shooter", { starter: true }),
      gk(103, "Home Keeper Sub", { starter: false, subbedIn: true }),
    ] },
    { homeAway: "away", roster: [
      gk(201, "Away Keeper", { starter: true, subbedOut: true, stats: [{ name: "saves", value: 2 }] }),
      pl(202, "Away Shooter", { starter: true }),
      gk(203, "Away Keeper Sub", { starter: false, subbedIn: true }),
    ] },
  ];
  rosterTweak?.(rosters);
  return {
    header: { competitions: [{ competitors: [
      { homeAway: "home", score: "0", team: { id: "10", displayName: "Home FC" } },
      { homeAway: "away", score: "0", team: { id: "20", displayName: "Away FC" } },
    ] }] },
    rosters,
    keyEvents,
  };
};
const named = (r: ReturnType<typeof parseEspnSummary>, n: string) => r.players.find((p) => p.nameOnPage.includes(n))!;

// 1) Gost izvodi penal, domaći golman brani (golman nije među učesnicima).
let r2 = parseEspnSummary(base([penEvent("penalty---saved", 30, 202, "20")]));
ok("penal: odbrane iz statistike se čitaju", named(r2, "Home Keeper").saves === 4);
ok("penal: domaći golman +1 odbranjen penal", named(r2, "Home Keeper").penaltiesSaved === 1, String(named(r2, "Home Keeper").penaltiesSaved));
ok("penal: izvođač +1 promašen", named(r2, "Away Shooter").penaltiesMissed === 1);
ok("penal: golman izvođača ne dobija ništa", (named(r2, "Away Keeper").penaltiesSaved ?? 0) === 0);
ok("penal: upozorenje sa imenom golmana", r2.warnings.some((w) => w.includes("Home Keeper") && w.includes("odbranjen")));

// 2) Domaći izvodi penal u 70. minutu, a gost golman je izmenjen u 60. — brani rezerva.
r2 = parseEspnSummary(base([sub(203, 201, 60), penEvent("penalty---saved", 70, 102, "10")]));
ok("penal posle izmene: brani rezerva", named(r2, "Away Keeper Sub").penaltiesSaved === 1 && (named(r2, "Away Keeper").penaltiesSaved ?? 0) === 0);

// 3) Isti događaj pre izmene: brani starter.
r2 = parseEspnSummary(base([sub(203, 201, 60), penEvent("penalty---saved", 40, 102, "10")]));
ok("penal pre izmene: brani starter", named(r2, "Away Keeper").penaltiesSaved === 1 && (named(r2, "Away Keeper Sub").penaltiesSaved ?? 0) === 0);

// 4) Golman je među učesnicima događaja.
r2 = parseEspnSummary(base([{ ...penEvent("penalty---saved", 30, 202, "20"), participants: [{ athlete: ath(202, "s") }, { athlete: ath(101, "k") }] }]));
ok("penal: golman iz učesnika događaja", named(r2, "Home Keeper").penaltiesSaved === 1);

// 5) Penal promašen mimo gola: samo izvođač −2, bez golmana.
r2 = parseEspnSummary(base([penEvent("penalty---missed", 55, 102, "10")]));
ok("promašen penal: izvođač", named(r2, "Home Shooter").penaltiesMissed === 1);
ok("promašen penal: niko ne dobija odbranjen", r2.players.every((p) => (p.penaltiesSaved ?? 0) === 0));

// 6) Gol iz penala (scoringPlay) NIJE promašaj i ne ide golmanu.
r2 = parseEspnSummary(base([{ ...penEvent("penalty---scored", 20, 202, "20"), scoringPlay: true }]));
ok("penal pogođen: bez kazne i bonusa", r2.players.every((p) => (p.penaltiesSaved ?? 0) === 0 && (p.penaltiesMissed ?? 0) === 0));
ok("penal pogođen: gol se računa u minutima golova", r2.goalMinutes?.length === 1);

// 7) Golman se ne može utvrditi (nema golmana u spisku) → upozorenje, ništa se ne pogađa.
r2 = parseEspnSummary(base([penEvent("penalty---saved", 30, 202, "20")], (rs) => { rs[0].roster = rs[0].roster.filter((x: any) => x.position.abbreviation !== "G"); }));
ok("nema golmana: upozorenje za ručni unos", r2.warnings.some((w) => w.includes("golman nije utvrđen")));
ok("nema golmana: nijedan golman nema penal", r2.players.every((p) => (p.penaltiesSaved ?? 0) === 0));

// 8) Statistika igrača sa penalima se čita, ali se ne duplira sa događajem.
r2 = parseEspnSummary(base([penEvent("penalty---saved", 30, 202, "20")], (rs) => { rs[0].roster[0].stats.push({ name: "penaltyKicksSaved", value: 1 }); }));
ok("statistika + događaj ne daju 2 odbranjena penala", named(r2, "Home Keeper").penaltiesSaved === 1, String(named(r2, "Home Keeper").penaltiesSaved));

// 9) Bez penala: ništa se ne dodaje.
r2 = parseEspnSummary(base([]));
ok("bez penala: nule", r2.players.every((p) => (p.penaltiesSaved ?? 0) === 0 && (p.penaltiesMissed ?? 0) === 0));

console.log(`${pass} prošlo, ${fail} palo`);
process.exit(fail ? 1 : 0);
