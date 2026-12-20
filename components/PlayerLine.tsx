import { playerFullName, type Position } from "@/lib/fantasy-rules";
import { JerseyIcon } from "@/components/JerseyIcon";
import { Flag } from "@/components/Flag";
import { STATUS_LABEL_STYLE } from "@/components/StatusBadge";

export type PlayerLineData = {
  first_name: string;
  last_name: string;
  position: Position;
  price: number;
  status: string;
  total_points: number;
  avg_rating: number | null;
  /** Promena cene u poslednjoj izmeni (+0.1 / −0.1); izostavljeno ako je nije bilo. */
  priceDelta?: number;
  /** Dvoslovna oznaka države (players.nationality) i njen naziv za title/alt; zastavica se crta samo kad postoji. */
  nationality?: string | null;
  nationalityName?: string;
};

/** Širina kolone sa dresom (dres + 2 px) kao CSS promenljive: telefon / od `sm` naviše. */
function jerseyVars(size: number, mobile?: number): React.CSSProperties {
  return {
    "--jd": `${size + 2}px`,
    "--jm": `${(mobile ?? size) + 2}px`,
  } as React.CSSProperties;
}

/**
 * Sadržaj jednog reda igrača: [pozicija] ime [status] · cena · poeni · ocena.
 * Bez logike i bez prevoda (oznake dolaze spolja), pa radi i u serverskim i u
 * klijentskim komponentama.
 */
export function PlayerLine({
  player,
  posLabel,
  statusLabel,
  jersey,
  hideJerseyOnNarrow,
  jerseySize = 28,
  jerseySizeMobile,
}: {
  player: PlayerLineData;
  /** Širina dresa u px (podrazumevano 28); veći dres npr. na stranici kluba. */
  jerseySize?: number;
  /** Širina dresa na telefonu (ispod `sm`); izostavljeno = ista kao jerseySize. */
  jerseySizeMobile?: number;
  /** Na ekranu užem od 400 px dres se ne crta — daje mesto imenu (npr. kad je red već pod klubom). */
  hideJerseyOnNarrow?: boolean;
  /** Dres kluba pored imena (boja i, ako postoji, fotografija). */
  jersey?: { color: string; photoUrl?: string | null };
  /** Skraćenica pozicije; izostavljeno kad su igrači već grupisani po poziciji. */
  posLabel?: string;
  /** Prevedena oznaka statusa; null kad je igrač dostupan. */
  statusLabel: string | null;
}) {
  return (
    <span className="flex items-center gap-2 sm:gap-3 w-full min-w-0">
      {posLabel && (
        <span className="shrink-0 w-9 text-center text-[10px] font-bold tracking-wide text-navy-950 bg-slate-300 rounded-full px-1 py-0.5">
          {posLabel}
        </span>
      )}
      {jersey && (
        <span
          className={`shrink-0 place-items-center w-[var(--jm)] sm:w-[var(--jd)] ${hideJerseyOnNarrow ? "hidden xs:grid" : "grid"}`}
          style={jerseyVars(jerseySize, jerseySizeMobile)}
        >
          {jerseySizeMobile !== undefined && jerseySizeMobile !== jerseySize ? (
            <>
              <span className="sm:hidden">
                <JerseyIcon
                  color={jersey.color}
                  photoUrl={jersey.photoUrl}
                  isGoalkeeper={player.position === "GK"}
                  size={jerseySizeMobile}
                />
              </span>
              <span className="hidden sm:block">
                <JerseyIcon
                  color={jersey.color}
                  photoUrl={jersey.photoUrl}
                  isGoalkeeper={player.position === "GK"}
                  size={jerseySize}
                />
              </span>
            </>
          ) : (
            <JerseyIcon
              color={jersey.color}
              photoUrl={jersey.photoUrl}
              isGoalkeeper={player.position === "GK"}
              size={jerseySize}
            />
          )}
        </span>
      )}
      <span className="flex-1 min-w-0 flex flex-col items-start sm:flex-row sm:items-center sm:gap-2">
        <span className="max-w-full min-w-0 flex items-center gap-1.5 font-semibold">
          {player.nationality && <Flag code={player.nationality} name={player.nationalityName} height={12} />}
          <span className="truncate">{playerFullName(player)}</span>
        </span>
        {statusLabel && (
          <span
            className={`shrink-0 text-[10px] font-bold rounded-full px-1.5 py-0.5 ${
              STATUS_LABEL_STYLE[player.status] ?? "bg-navy-700 text-slate-300"
            }`}
          >
            {statusLabel}
          </span>
        )}
      </span>
      <span className="shrink-0 w-14 text-right tabular-nums text-slate-300 text-sm">
        {player.priceDelta ? (
          <span
            className={`mr-0.5 text-[10px] inline-block ${player.priceDelta > 0 ? "text-pitch-400 animate-arrow-up" : "text-danger-400 animate-arrow-down"}`}
            title={`${player.priceDelta > 0 ? "+" : ""}${player.priceDelta.toFixed(1)}`}
            aria-label={`${player.priceDelta > 0 ? "+" : ""}${player.priceDelta.toFixed(1)}`}
          >
            {player.priceDelta > 0 ? "▲" : "▼"}
          </span>
        ) : null}
        {Number(player.price).toFixed(1)}M
      </span>
      <span className="shrink-0 w-9 text-right tabular-nums font-bold text-gold-300 text-sm">
        {player.total_points}
      </span>
      <span className="shrink-0 w-9 text-right tabular-nums text-slate-400 text-sm hidden xs:inline-block">
        {player.avg_rating != null ? player.avg_rating.toFixed(1) : "–"}
      </span>
    </span>
  );
}

/** Zaglavlje kolona koje odgovara PlayerLine-u (cena / poeni / ocena). */
export function PlayerLineHeader({
  price,
  points,
  rating,
  hasPos,
  hasJersey,
  hideJerseyOnNarrow,
  jerseySize = 28,
  jerseySizeMobile,
}: {
  price: string;
  points: string;
  rating: string;
  hasPos?: boolean;
  hasJersey?: boolean;
  hideJerseyOnNarrow?: boolean;
  jerseySize?: number;
  jerseySizeMobile?: number;
}) {
  return (
    <div className="flex items-center gap-2 sm:gap-3 px-4 sm:px-5 pt-3 text-[10px] uppercase tracking-wide text-slate-500">
      {hasPos && <span className="shrink-0 w-9" />}
      {hasJersey && (
        <span
          className={`shrink-0 w-[var(--jm)] sm:w-[var(--jd)] ${hideJerseyOnNarrow ? "hidden xs:block" : ""}`}
          style={jerseyVars(jerseySize, jerseySizeMobile)}
        />
      )}
      <span className="flex-1" />
      <span className="shrink-0 w-14 text-right">{price}</span>
      <span className="shrink-0 w-9 text-right">{points}</span>
      <span className="shrink-0 w-9 text-right hidden xs:inline-block">{rating}</span>
    </div>
  );
}
