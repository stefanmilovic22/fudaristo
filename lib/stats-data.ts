import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { playerFullName, playerShirtName, type Position } from "@/lib/fantasy-rules";
import { selectTeamOfTheWeek } from "@/lib/team-of-the-week";
import type { TeamOfWeekData } from "@/components/TeamOfWeekBoard";
import type { StatsData } from "@/app/[locale]/statistike/stats-board";

/** Najviše toliko igrača na listama strelaca i asistenata. */
const TOP_LIST_LIMIT = 50;

/**
 * Sve liste su javne i iste za sve — računaju se jednom u 60s (i odmah nakon
 * admin unosa, tag "public-data"), ne pri svakoj poseti.
 */
export const loadStats = unstable_cache(
  async (): Promise<{ data: StatsData; lastGameweek: number | null }> => {
  const supabase = createPublicClient();

    const [byPosition, scorers, assists, clubs, finalized] = await Promise.all([
      supabase
        .from("v_top_fantasy_by_position")
        .select("id, first_name, last_name, position, club_name, total_points, rank_in_position")
        .gt("total_points", 0)
        .lte("rank_in_position", 5)
        .order("position", { ascending: true })
        .order("total_points", { ascending: false }),
      // Do 50 igrača sa bar jednim golom / asistencijom (migracija 014 diže LIMIT
      // pogleda sa 5 na 50; bez nje se dobija samo prvih 5, što i dalje radi).
      supabase
        .from("v_top_scorers")
        .select("id, first_name, last_name, club_name, total_goals")
        .gt("total_goals", 0)
        .order("total_goals", { ascending: false })
        .order("last_name", { ascending: true })
        .limit(TOP_LIST_LIMIT),
      supabase
        .from("v_top_assists")
        .select("id, first_name, last_name, club_name, total_assists")
        .gt("total_assists", 0)
        .order("total_assists", { ascending: false })
        .order("last_name", { ascending: true })
        .limit(TOP_LIST_LIMIT),
      supabase
        .from("v_club_fantasy_standings")
        .select("id, name, total_club_fantasy_points")
        .order("total_club_fantasy_points", { ascending: false }),
      supabase
        .from("gameweeks")
        .select("id, number")
        .eq("status", "finalized")
        .order("number", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const firstError = byPosition.error ?? scorers.error ?? assists.error ?? clubs.error;
    if (firstError) {
      console.error("[/statistike]", {
        byPosition: byPosition.error,
        scorers: scorers.error,
        assists: assists.error,
        clubs: clubs.error,
      });
      // Greška se baca da ne bi bila keširana; stranica je hvata i prikazuje.
      throw Object.assign(new Error(firstError.message), { pg: firstError });
    }

    // --- Tim kola --------------------------------------------------------------
    let teamOfWeek: TeamOfWeekData | null = null;
    if (finalized.data) {
      const { data: gwStatRows } = await supabase
        .from("player_gameweek_stats")
        .select(
          "player_id, fantasy_points, players(first_name, last_name, position, clubs(name, short_name, primary_color, jersey_photo_url))"
        )
        .eq("gameweek_id", finalized.data.id);

      // Duplo kolo (klub odigra dva meča) — sabira se, isto kao svuda drugde
      // (scoring engine, javni pregled tima).
      const pointsByPlayer = new Map<string, number>();
      const metaByPlayer = new Map<
        string,
        {
          name: string;
          fullName: string;
          clubName: string;
          clubShort: string;
          clubColor: string;
          jerseyPhotoUrl: string | null;
          position: Position;
        }
      >();
      for (const r of (gwStatRows ?? []) as any[]) {
        pointsByPlayer.set(r.player_id, (pointsByPlayer.get(r.player_id) ?? 0) + (r.fantasy_points ?? 0));
        if (!metaByPlayer.has(r.player_id) && r.players) {
          metaByPlayer.set(r.player_id, {
            name: playerShirtName(r.players),
            fullName: playerFullName(r.players),
            clubName: r.players.clubs?.name ?? "?",
            clubShort: r.players.clubs?.short_name ?? "?",
            clubColor: r.players.clubs?.primary_color ?? "#8494AC",
            jerseyPhotoUrl: r.players.clubs?.jersey_photo_url ?? null,
            position: r.players.position as Position,
          });
        }
      }

      const candidates = [...pointsByPlayer.entries()].map(([playerId, points]) => ({
        playerId,
        position: metaByPlayer.get(playerId)!.position,
        points,
      }));

      if (candidates.length >= 11) {
        const selectedIds = selectTeamOfTheWeek(candidates);
        teamOfWeek = {
          gameweekNumber: finalized.data.number,
          players: [...selectedIds].map((id) => {
            const meta = metaByPlayer.get(id)!;
            return {
              id,
              name: meta.name,
              fullName: meta.fullName,
              clubName: meta.clubName,
              clubShort: meta.clubShort,
              clubColor: meta.clubColor,
              jerseyPhotoUrl: meta.jerseyPhotoUrl,
              position: meta.position,
              points: pointsByPlayer.get(id) ?? 0,
            };
          }),
        };
      }
    }

    // --- Best XI (cela sezona) ---------------------------------------------------
    // Najbolji sastav po UKUPNIM fantasy poenima igrača (players.total_points,
    // keš koji obračun poena osvežava posle svakog kola), pa se sam menja kako
    // poeni rastu. Isti izbor kao "Tim kola" (selectTeamOfTheWeek): minimum po
    // poziciji, pa najbolji preostali, u granicama formacije.
    let bestXI: TeamOfWeekData | null = null;
    const { data: seasonRows } = await supabase
      .from("players")
      .select("id, first_name, last_name, position, total_points, clubs(name, short_name, primary_color, jersey_photo_url)")
      .eq("is_active", true)
      .gt("total_points", 0);
    const seasonPlayers = (seasonRows ?? []) as any[];
    if (seasonPlayers.length >= 11) {
      const picked = selectTeamOfTheWeek(
        seasonPlayers.map((p) => ({ playerId: p.id, position: p.position as Position, points: p.total_points ?? 0 }))
      );
      // Nepotpun sastav (npr. nema nijednog golmana sa poenima) se ne prikazuje.
      if (picked.size === 11) {
        const byId = new Map(seasonPlayers.map((p) => [p.id as string, p]));
        bestXI = {
          gameweekNumber: finalized.data?.number ?? 0,
          players: [...picked].map((id) => {
            const p = byId.get(id)!;
            return {
              id,
              name: playerShirtName(p),
              fullName: playerFullName(p),
              clubName: p.clubs?.name ?? "?",
              clubShort: p.clubs?.short_name ?? "?",
              clubColor: p.clubs?.primary_color ?? "#8494AC",
              jerseyPhotoUrl: p.clubs?.jersey_photo_url ?? null,
              position: p.position as Position,
              points: p.total_points ?? 0,
            };
          }),
        };
      }
    }

    // --- Ocene (SofaScore) ------------------------------------------------------
    // v_player_avg_rating (migracija 010) — najviše jedan red po igraču, bez
    // rizika od Supabase-ove tihe granice od 1000 redova. Minimum 3 ocenjena
    // nastupa da jedan izuzetno dobar/loš meč ne izbaci nekog na vrh liste.
    const { data: ratingRows } = await supabase
      .from("v_player_avg_rating")
      .select("player_id, avg_rating, rated_appearances")
      .gte("rated_appearances", 3)
      .order("avg_rating", { ascending: false })
      .limit(TOP_LIST_LIMIT);

    const ratingPlayerIds = (ratingRows ?? []).map((r: any) => r.player_id);
    const { data: ratingPlayers } =
      ratingPlayerIds.length > 0
        ? await supabase.from("players").select("id, first_name, last_name, clubs(name)").in("id", ratingPlayerIds)
        : { data: [] };
    const ratingPlayerById = new Map((ratingPlayers ?? []).map((p: any) => [p.id, p]));

    const ratings = (ratingRows ?? [])
      .map((r: any) => {
        const p = ratingPlayerById.get(r.player_id);
        if (!p) return null;
        return {
          id: r.player_id,
          name: playerFullName(p),
          clubName: p.clubs?.name ?? null,
          value: Number(r.avg_rating),
        };
      })
      .filter((x: any): x is NonNullable<typeof x> => x !== null)
      .slice(0, TOP_LIST_LIMIT);

    const data: StatsData = {
      byPosition: (byPosition.data ?? []).map((r: any) => ({
        id: r.id,
        name: playerFullName(r),
        position: r.position,
        clubName: r.club_name,
        value: r.total_points,
        rank: Number(r.rank_in_position),
      })),
      // Ko ima 0 golova / asistencija nije na listi. Redni brojevi su 1, 2, 3...
      // kao na SofaScore-u (bez zajedničkih mesta); pri jednakom broju redosled
      // je po prezimenu, pa je stabilan između osvežavanja.
      scorers: (scorers.data ?? [])
        .filter((r: any) => Number(r.total_goals) > 0)
        .slice(0, TOP_LIST_LIMIT)
        .map((r: any) => ({
          id: r.id,
          name: playerFullName(r),
          clubName: r.club_name,
          value: Number(r.total_goals),
        })),
      assists: (assists.data ?? [])
        .filter((r: any) => Number(r.total_assists) > 0)
        .slice(0, TOP_LIST_LIMIT)
        .map((r: any) => ({
          id: r.id,
          name: playerFullName(r),
          clubName: r.club_name,
          value: Number(r.total_assists),
        })),
      clubs: (clubs.data ?? [])
        .filter((r: any) => Number(r.total_club_fantasy_points) > 0)
        .map((r: any) => ({
          id: r.id,
          name: r.name,
          clubName: null,
          value: Number(r.total_club_fantasy_points),
        })),
      ratings,
      teamOfWeek,
      bestXI,
    };

    return { data, lastGameweek: finalized.data?.number ?? null };
  },
  ["stats-page-v2"],
  { revalidate: 60, tags: ["public-data"] }
);
