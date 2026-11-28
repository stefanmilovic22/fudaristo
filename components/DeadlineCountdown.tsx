"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * Odbrojavanje do roka za predaju sastava, na početnoj strani.
 *
 * Server već filtrira na deadline_at > now (lib/gameweek.ts), pa je ovde
 * uvek pozitivan broj u trenutku prvog renderovanja — ali otkucava dalje na
 * klijentu, pa posle nekog vremena na otvorenoj kartici može doći do nule.
 * `remaining <= 0` tad prosto sakriva komponentu umesto da pokaže "-1d".
 */
export function DeadlineCountdown({
  deadlineAt,
  gameweekNumber,
}: {
  deadlineAt: string;
  gameweekNumber: number;
}) {
  const t = useTranslations("home");
  const target = new Date(deadlineAt).getTime();
  // Početno null: server i prvi render u pregledaču moraju dati ISTI HTML —
  // Date.now() se razlikuje između njih (greška pri hidrataciji, sekunde se
  // ne poklapaju). Prava vrednost se postavlja odmah po učitavanju.
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    setRemaining(target - Date.now());
    const id = setInterval(() => setRemaining(target - Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);

  if (remaining !== null && remaining <= 0) return null;

  const totalSeconds = remaining === null ? 0 : Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  // Poslednji sat: topla boja i obruč koji kuca; poslednjih 10 minuta: crveno i brže.
  // Samo kad je vreme poznato (ne pri prvom crtanju) i samo na ukrasu — brojevi su isti.
  const urgent = remaining !== null && remaining < 60 * 60 * 1000;
  const critical = remaining !== null && remaining < 10 * 60 * 1000;

  const units: { value: number | string; label: string }[] = [
    { value: remaining === null ? "–" : days, label: t("countdown.days") },
    { value: remaining === null ? "–" : hours, label: t("countdown.hours") },
    { value: remaining === null ? "–" : minutes, label: t("countdown.minutes") },
    { value: remaining === null ? "–" : seconds, label: t("countdown.seconds") },
  ];

  return (
    <div
      className={`bg-navy-800 border rounded-lg px-4 py-3 sm:px-5 sm:py-4 inline-flex flex-col gap-2 transition-colors ${
        critical
          ? "border-danger-400/80 animate-deadline-pulse-hot"
          : urgent
            ? "border-gold-400/80 animate-deadline-pulse"
            : "border-navy-600"
      }`}
    >
      <p className="text-slate-400 text-xs sm:text-sm">
        {t("deadlineLabel", { number: gameweekNumber })}
      </p>
      {urgent && (
        <p className={`text-xs sm:text-sm font-semibold ${critical ? "text-danger-400" : "text-gold-300"}`}>
          {t("countdown.hurry")}
        </p>
      )}
      <div className="flex items-baseline gap-3 sm:gap-4">
        {units.map((u) => (
          <div key={u.label} className="flex items-baseline gap-1">
            <span
              // Sekunda se u poslednjem satu „otkuca“: nov key = nova animacija svake sekunde.
              key={urgent && u.label === t("countdown.seconds") ? String(u.value) : undefined}
              className={`font-display text-2xl sm:text-3xl font-bold tabular-nums inline-block ${
                critical ? "text-danger-400" : "text-gold-300"
              } ${urgent && u.label === t("countdown.seconds") ? "animate-tick" : ""}`}
            >
              {u.value}
            </span>
            <span className="text-slate-400 text-xs">{u.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
