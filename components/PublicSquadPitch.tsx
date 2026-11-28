"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pitch, Bench } from "@/components/Pitch";
import { Jersey } from "@/components/Jersey";
import { CountUp } from "@/components/CountUp";
import { PlayerPointsBreakdownPopover, type BreakdownGroup } from "@/components/PlayerPointsBreakdownPopover";
import { type Position } from "@/lib/fantasy-rules";

export type PublicEntry = {
  id: string;
  position: Position;
  firstName: string;
  lastName: string;
  clubName: string;
  short: string;
  color: string;
  /** Prava fotografija dresa kluba (clubs.jersey_photo_url) — null bez fotografije. */
  jerseyPhotoUrl: string | null;
  isCaptain: boolean;
  isViceCaptain: boolean;
  autoSubbedIn: boolean;
  /** Sirovi (nemnoženi) poeni igrača za ovo kolo — isto što stoji u player_gameweek_stats. */
  points: number;
  /** 2 za kapitena, 3 uz Triple Captain, inače 1 — videti resolveCaptainMultiplier. */
  multiplier: number;
  breakdown: BreakdownGroup[];
};

/**
 * Interaktivni teren + klupa za javni pregled tuđeg tima.
 *
 * Klijentska komponenta samo zbog stanja "koji je prozorčić otvoren" — klik
 * na igrača otvara raspis poena (koji, po čemu, videti
 * PlayerPointsBreakdownPopover). Klupa NIJE zatamnjena (nema `dimmed` — ranije
 * je svaki igrač na klupi imao `muted`, pa je delovala kao onemogućena), i
 * ima oznaku pozicije + golman prvi (isti raspored kao "Moj klub").
 */
export function PublicSquadPitch({
  rows,
  benchGk,
  bench,
  autoSubLabel,
}: {
  rows: PublicEntry[][];
  benchGk: PublicEntry | null;
  bench: PublicEntry[];
  autoSubLabel: string;
}) {
  const tPos = useTranslations("positions");
  const [openId, setOpenId] = useState<string | null>(null);

  // Igrač kola: najviše poena među onima na terenu (sa kapitenskim množiocem); remi → prvi.
  let bestId: string | null = null;
  let bestPoints = 0;
  for (const line of rows) {
    for (const e of line) {
      const pts = e.points * e.multiplier;
      if (pts > bestPoints) {
        bestPoints = pts;
        bestId = e.id;
      }
    }
  }

  return (
    <>
      <Pitch compact>
        <div className="flex flex-col justify-between h-full gap-3 xs:gap-4 sm:gap-6 lg:gap-2 py-1 sm:py-2">
          {rows.map((line, i) => (
            <div
              key={i}
              className="pitch-enter flex justify-center gap-2 sm:gap-4 flex-wrap"
              style={{ "--row": i } as React.CSSProperties}
            >
              {line.map((e, col) => (
                <EntrySlot
                  key={e.id}
                  entry={e}
                  countDelay={450 + i * 110 + col * 45}
                  isBest={e.id === bestId}
                  open={openId === e.id}
                  onToggle={() => setOpenId((cur) => (cur === e.id ? null : e.id))}
                  autoSubLabel={autoSubLabel}
                />
              ))}
            </div>
          ))}
        </div>
      </Pitch>

      <Bench
        dense
        goalkeeper={
          benchGk ? (
            <EntrySlot
              entry={benchGk}
              countDelay={1050}
              open={openId === benchGk.id}
              onToggle={() => setOpenId((cur) => (cur === benchGk.id ? null : benchGk.id))}
              autoSubLabel={autoSubLabel}
              positionLabel={tPos("shortGK")}
            />
          ) : undefined
        }
      >
        {bench.map((e, i) => (
          <EntrySlot
            key={e.id}
            entry={e}
            countDelay={1110 + i * 60}
            open={openId === e.id}
            onToggle={() => setOpenId((cur) => (cur === e.id ? null : e.id))}
            autoSubLabel={autoSubLabel}
            positionLabel={`${i + 1} · ${tPos(`short${e.position}`)}`}
          />
        ))}
      </Bench>
    </>
  );
}

function EntrySlot({
  entry,
  open,
  onToggle,
  autoSubLabel,
  positionLabel,
  countDelay = 0,
  isBest = false,
}: {
  entry: PublicEntry;
  /** Kad počinje odbrojavanje poena (posle ulaska dresa). */
  countDelay?: number;
  /** Igrač kola — posle odbrojavanja dobija zvezdicu i sjaj. */
  isBest?: boolean;
  open: boolean;
  onToggle: () => void;
  autoSubLabel: string;
  positionLabel?: string;
}) {
  const t = useTranslations("playerInfo");
  const anchorRef = useRef<HTMLDivElement>(null);
  // Prikazani broj MORA da odražava kapitensku traku — inače bi ukupan zbir
  // tima (koji množilac uračunava) delovao kao da se "sam od sebe" povećao,
  // dok bi pojedinačni igrač i dalje pokazivao sirovih 9 umesto 27.
  const displayPoints = entry.points * entry.multiplier;
  const multiplierLabel =
    entry.multiplier === 3 ? t("tripleX3") : entry.multiplier === 2 ? t("captainX2") : null;

  return (
    <div ref={anchorRef} className={`relative ${entry.autoSubbedIn ? "auto-sub-in" : ""}`}>
      {entry.autoSubbedIn && (
        <span
          aria-hidden
          className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 text-pitch-400 text-xs leading-none animate-sub-arrow drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
          style={{ animationDelay: `${countDelay + 700}ms` }}
        >
          ▲
        </span>
      )}
      <div
        className={isBest ? "animate-star-glow" : undefined}
        style={isBest ? { animationDelay: `${countDelay + 850}ms`, animationFillMode: "both" } : undefined}
      >
      <Jersey
        color={entry.color}
        photoUrl={entry.jerseyPhotoUrl}
        name={entry.lastName || entry.firstName}
        detail={`${displayPoints}`}
        detailNode={<CountUp value={displayPoints} delay={countDelay} />}
        initials={entry.short}
        isCaptain={entry.isCaptain}
        isViceCaptain={entry.isViceCaptain}
        flag={entry.autoSubbedIn ? autoSubLabel : null}
        positionLabel={positionLabel}
        isGoalkeeper={entry.position === "GK"}
        onClick={onToggle}
      />
      </div>
      {isBest && (
        <span
          aria-hidden
          title="⭐"
          className="absolute -top-2 -right-1 z-10 text-base leading-none animate-star-pop drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
          style={{ animationDelay: `${countDelay + 850}ms` }}
        >
          ⭐
        </span>
      )}
      {open && (
        <PlayerPointsBreakdownPopover
          anchorRef={anchorRef}
          player={{
            first_name: entry.firstName,
            last_name: entry.lastName,
            club_name: entry.clubName,
            club_color: entry.color,
            position: entry.position,
          }}
          groups={entry.breakdown}
          total={entry.points}
          multiplier={entry.multiplier}
          multiplierLabel={multiplierLabel}
          onClose={onToggle}
        />
      )}
    </div>
  );
}
