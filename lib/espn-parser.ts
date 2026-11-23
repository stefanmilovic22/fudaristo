/**
 * Parser za ESPN-ov NEDOKUMENTOVAN ("skriveni") JSON API — alternativa
 * worldfootball.net toku, za slučaj da worldfootball vrati 403 ili da admin
 * radije koristi ESPN.
 *
 * ⚠️ VAŽNO: ovo je nezvaničan endpoint (site.api.espn.com) — ESPN ga ne
 * dokumentuje niti garantuje, može se promeniti ili ugasiti bez najave. Zato
 * je ovo DODATNA opcija pored worldfootball-a, ne zamena.
 *
 * PREDNOST u odnosu na worldfootball tekst: ESPN vraća STRUKTURIRANE podatke
 * po igraču (`rosters[].roster[].stats[]` — golovi, asistencije, kartoni,
 * autogolovi, odbrane...) i tipizovane događaje (`keyEvents[]` — gol/izmena)
 * sa TAČNIM minutom u sekundama (`clock.value`), ne tekst iz kog se minut
 * mora pogađati regex-om. Nema rizika od pogrešnog razdvajanja postava kao
 * kod nalepljenog worldfootball teksta (videti worldfootball-parser.ts) —
 * `rosters[]` već dolazi razdvojen po timu (`homeAway: "home"/"away"`).
 *
 * NEDOSTAJE: eksplicitno polje "minuti odigrani" po igraču. Računa se iz
 * `starter` + tačnog minuta izmene iz `keyEvents` (isti princip kao za
 * nalepljen tekst, samo sad nad pouzdanim, strukturiranim podacima).
 */

import type { ExtractedMatch, ExtractedPlayerStats } from "./worldfootball-parser";

type EspnAthlete = {
  id?: string | number;
  fullName?: string;
  displayName?: string;
  position?: { abbreviation?: string };
};
type EspnStat = { name?: string; value?: number };
type EspnRosterPlayer = {
  athlete?: EspnAthlete;
  position?: { abbreviation?: string };
  starter?: boolean;
  subbedIn?: boolean;
  subbedOut?: boolean;
  stats?: EspnStat[];
};
type EspnRosterSide = { homeAway?: "home" | "away"; team?: { id?: string }; roster?: EspnRosterPlayer[] };
type EspnKeyEvent = {
  type?: { type?: string; text?: string };
  text?: string;
  shortText?: string;
  scoringPlay?: boolean;
  clock?: { value?: number };
  team?: { id?: string };
  participants?: { athlete?: EspnAthlete }[];
};

function statValue(stats: EspnStat[] | undefined, name: string): number {
  return stats?.find((s) => s.name === name)?.value ?? 0;
}

/** Najveća vrednost među statistikama čije ime odgovara obrascu (ESPN nazivi nisu garantovani). */
function statMatching(stats: EspnStat[] | undefined, re: RegExp): number {
  let best = 0;
  for (const s of stats ?? []) if (s.name && re.test(s.name) && (s.value ?? 0) > best) best = s.value ?? 0;
  return best;
}

/**
 * Da li je događaj odbranjen ("saved") ili promašen ("missed") penal. Gol iz
 * penala (scoringPlay) se ovde NE računa — on ide kroz običan tok golova.
 * Gleda se tip događaja; tekst samo kad tip nedostaje.
 */
function classifyPenaltyEvent(ev: EspnKeyEvent): "saved" | "missed" | null {
  const typeStr = `${ev.type?.type ?? ""} ${ev.type?.text ?? ""}`.toLowerCase().trim();
  const hay = typeStr || `${ev.text ?? ""} ${ev.shortText ?? ""}`.toLowerCase();
  if (!/penalt/.test(hay)) return null;
  if (ev.scoringPlay) return null;
  if (/sav/.test(hay)) return "saved";
  if (/miss|wide|post|bar|over/.test(hay)) return "missed";
  return null;
}

const isKeeperPosition = (abbr: string | undefined) => /^(g|gk|goalkeeper)$/i.test(abbr ?? "");

export function parseEspnSummary(json: any): ExtractedMatch {
  const warnings: string[] = [];

  const competitors = json?.header?.competitions?.[0]?.competitors ?? [];
  const homeComp = competitors.find((c: any) => c.homeAway === "home");
  const awayComp = competitors.find((c: any) => c.homeAway === "away");
  const homeTeamName = homeComp?.team?.displayName ?? "Domaći";
  const awayTeamName = awayComp?.team?.displayName ?? "Gosti";
  const homeScore = homeComp?.score != null ? Number(homeComp.score) : null;
  const awayScore = awayComp?.score != null ? Number(awayComp.score) : null;
  const homeTeamId = homeComp?.team?.id != null ? String(homeComp.team.id) : null;

  if (!homeComp || !awayComp) {
    warnings.push("Nisam prepoznao oba tima iz ESPN odgovora — proveri da li je event ID tačan.");
  }

  const rosters: EspnRosterSide[] = json?.rosters ?? [];
  if (rosters.length === 0) {
    warnings.push("ESPN odgovor nema 'rosters' — postave nisu dostupne za ovaj meč (možda još nije odigran).");
  }

  // Izmene i golovi iz keyEvents — minut je TAČAN broj (clock.value, u
  // sekundama), ne tekst iz kog se pogađa. Za izmenu, participants[0] je
  // igrač koji ULAZI, participants[1] onaj koji IZLAZI (potvrđeno unakrsnom
  // proverom sa subbedIn/subbedOut poljima u rosters).
  const keyEvents: EspnKeyEvent[] = json?.keyEvents ?? [];
  const subOnMinuteByAthleteId = new Map<string, number>();
  const subOffMinuteByAthleteId = new Map<string, number>();
  const goalMinutes: { minute: number; forHome: boolean | null }[] = [];
  const penaltyEvents: {
    kind: "saved" | "missed";
    minute: number;
    participantIds: string[];
    teamId: string | null;
  }[] = [];

  for (const ev of keyEvents) {
    const minute = Math.round((ev.clock?.value ?? 0) / 60);
    const penaltyKind = classifyPenaltyEvent(ev);
    if (penaltyKind) {
      penaltyEvents.push({
        kind: penaltyKind,
        minute,
        participantIds: (ev.participants ?? [])
          .map((x) => (x.athlete?.id != null ? String(x.athlete.id) : null))
          .filter((x): x is string => x !== null),
        teamId: ev.team?.id != null ? String(ev.team.id) : null,
      });
      continue;
    }
    if (ev.type?.type === "substitution") {
      const [incoming, outgoing] = ev.participants ?? [];
      const inId = incoming?.athlete?.id != null ? String(incoming.athlete.id) : null;
      const outId = outgoing?.athlete?.id != null ? String(outgoing.athlete.id) : null;
      if (inId) subOnMinuteByAthleteId.set(inId, minute);
      if (outId) subOffMinuteByAthleteId.set(outId, minute);
    } else if (ev.scoringPlay) {
      // scoringPlay pokriva i autogolove — ESPN već pripisuje "team" timu
      // kome gol IDE u korist (isto kao naš own_goals na igraču iz stats[]).
      const forHome = ev.team?.id != null ? String(ev.team.id) === homeTeamId : null;
      goalMinutes.push({ minute, forHome });
    }
  }

  const players: ExtractedPlayerStats[] = [];
  // athleteId → red u spisku, strana i da li je golman — za dodelu penala golmanu/izvođaču.
  const byAthlete = new Map<string, { player: ExtractedPlayerStats; isHome: boolean; isKeeper: boolean }>();

  for (const side of rosters) {
    const isHome = side.homeAway === "home";
    for (const p of side.roster ?? []) {
      const athleteId = p.athlete?.id != null ? String(p.athlete.id) : null;
      const started = Boolean(p.starter);

      const displayName = p.athlete?.fullName ?? p.athlete?.displayName ?? "?";
      let minutesPlayed: number;
      let cameOnAt: number | null = null;
      if (started) {
        const offMinute = athleteId ? subOffMinuteByAthleteId.get(athleteId) : undefined;
        if (offMinute === undefined && p.subbedOut) {
          // ESPN kaže da je izašao, ali nema događaj sa minutom — 90 bi bilo
          // pogrešno za onoga ko je izašao u 60. minutu.
          warnings.push(`${displayName}: izašao je iz igre, ali ESPN ne daje minut izmene — upisano 90, proveri ručno.`);
        }
        // Izmena u nadoknadi vremena (npr. 93') ne sme da da više od 90 min.
        minutesPlayed = Math.min(90, offMinute ?? 90);
      } else if (p.subbedIn) {
        const onMinute = athleteId ? subOnMinuteByAthleteId.get(athleteId) : undefined;
        cameOnAt = onMinute ?? null;
        if (onMinute == null) {
          // Bez minuta ulaska ne zna se koliko je igrao; 1 daje bar poen za nastup,
          // a admin dobija upozorenje da upiše tačan broj.
          minutesPlayed = 1;
          warnings.push(`${displayName}: ušao je u igru, ali ESPN ne daje minut izmene — upisan 1 minut, proveri ručno.`);
        } else {
          // Ušao u nadoknadi (npr. 91'–94') ima 90 − minut ≤ 0, a nastup mora da se
          // broji (bar 1 minut) — inače izgubi poen za nastup.
          minutesPlayed = Math.max(1, 90 - onMinute);
        }
      } else {
        minutesPlayed = 0;
      }

      const entry: ExtractedPlayerStats = {
        worldfootballId: null,
        nameOnPage: displayName,
        minutesPlayed,
        goals: statValue(p.stats, "totalGoals"),
        assists: statValue(p.stats, "goalAssists"),
        yellowCards: statValue(p.stats, "yellowCards"),
        redCards: statValue(p.stats, "redCards"),
        ownGoals: statValue(p.stats, "ownGoals"),
        isHome,
        startedMatch: started,
        cameOnAt,
        // Odbrane i penali iz statistike igrača (golman). Događaji ispod mogu samo da povećaju.
        saves: statValue(p.stats, "saves"),
        penaltiesSaved: statMatching(p.stats, /penalt.*sav/i),
        penaltiesMissed: statMatching(p.stats, /penalt.*miss/i),
      };
      players.push(entry);
      if (athleteId) {
        byAthlete.set(athleteId, {
          player: entry,
          isHome,
          isKeeper: isKeeperPosition(p.position?.abbreviation ?? p.athlete?.position?.abbreviation),
        });
      }
    }
  }

  // --- Penali: odbranjen penal je +5 golmanu, a izvođaču −2 (i odbranjen i promašen).
  // Određivanje golmana: učesnik događaja koji je golman; inače golman protivničke
  // strane koji je u tom minutu bio u igri. Ako se ne može utvrditi, admin dobija
  // upozorenje umesto pogađanja.
  // Brojanje iz događaja ide odvojeno od statistike igrača, pa se uzima VEĆA vrednost
  // (ne zbir) — kad ESPN daje oba, isti penal se ne računa dvaput.
  const savedFromEvents = new Map<ExtractedPlayerStats, number>();
  const missedFromEvents = new Map<ExtractedPlayerStats, number>();
  const bump = (m: Map<ExtractedPlayerStats, number>, p: ExtractedPlayerStats) => m.set(p, (m.get(p) ?? 0) + 1);

  for (const ev of penaltyEvents) {
    const shooterId = ev.participantIds.find((id) => byAthlete.has(id) && !byAthlete.get(id)!.isKeeper) ?? null;
    const shooter = shooterId ? byAthlete.get(shooterId)! : null;
    const label = ev.kind === "saved" ? "odbranjen" : "promašen";
    const shooterName = shooter?.player.nameOnPage ?? "izvođač nije utvrđen";

    if (shooter) bump(missedFromEvents, shooter.player);

    if (ev.kind === "missed") {
      warnings.push(`Penal ${ev.minute}'. ${label}: ${shooterName} (−2) — proveri.`);
      continue;
    }

    let keeper = ev.participantIds.map((id) => byAthlete.get(id)).find((x) => x?.isKeeper) ?? null;
    if (!keeper) {
      // Strana izvođača: iz njegovog reda u spisku, a ako njega nema — iz tima događaja.
      const shooterIsHome =
        shooter?.isHome ?? (ev.teamId !== null && homeTeamId !== null ? ev.teamId === homeTeamId : null);
      if (shooterIsHome !== null) {
        const candidates = [...byAthlete.entries()]
          .filter(([, v]) => v.isKeeper && v.isHome !== shooterIsHome)
          .filter(([id, v]) => {
            const off = subOffMinuteByAthleteId.get(id);
            const on = subOnMinuteByAthleteId.get(id);
            const playingAt = v.player.startedMatch
              ? off === undefined || off > ev.minute
              : on !== undefined && on <= ev.minute && (off === undefined || off > ev.minute);
            return playingAt;
          })
          .map(([, v]) => v);
        keeper = candidates[0] ?? null;
      }
    }

    if (keeper) {
      bump(savedFromEvents, keeper.player);
      warnings.push(
        `Penal ${ev.minute}'. odbranjen: golman ${keeper.player.nameOnPage} (+5), izvođač ${shooterName} (−2) — proveri.`
      );
    } else {
      warnings.push(
        `Penal ${ev.minute}'. odbranjen (izvođač: ${shooterName}), ali golman nije utvrđen — upiši „odbranjen penal“ ručno u tabeli.`
      );
    }
  }

  for (const [player, n] of savedFromEvents) player.penaltiesSaved = Math.max(player.penaltiesSaved ?? 0, n);
  for (const [player, n] of missedFromEvents) player.penaltiesMissed = Math.max(player.penaltiesMissed ?? 0, n);

  if (players.length === 0 && rosters.length > 0) {
    warnings.push("Postave postoje u ESPN odgovoru, ali nijedan igrač nije pročitan — proveri format ručno.");
  }
  warnings.push(
    "Odbrane golmana i penali su pročitani iz ESPN-a (stats: saves, događaji o penalima) — proveri ih u tabeli ispod; ESPN ih ne daje uvek."
  );

  return {
    homeTeamName,
    awayTeamName,
    homeScore,
    awayScore,
    players,
    warnings,
    goalMinutes,
    confidence: {
      lineupsFound: rosters.length > 0,
      goalsFound: goalMinutes.length,
      cardsFound: 0,
      substitutionsFound: subOnMinuteByAthleteId.size,
    },
  };
}

/**
 * Prihvata ili goli ESPN event ID ("401896757"), ili pun link
 * (".../gameId/401896757/..." ili API URL sa "?event=401896757").
 */
export function extractEspnEventId(input: string): string | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/(?:event=|gameId\/)(\d+)/);
  return m ? m[1] : null;
}
