"use client";

import { useEffect, useState } from "react";

/**
 * Broj koji se „odbroji“ od nule do prave vrednosti (poeni na stranici tima).
 *
 * - Server i ona koja ne pokreću skripte vide KONAČNU vrednost; odbrojavanje je samo
 *   ukras posle učitavanja, pa podatak nikad ne zavisi od animacije.
 * - Ko je u sistemu isključio animacije, odmah vidi konačan broj.
 * - `delay` čeka da dres stigne na teren (videti .pitch-enter u globals.css).
 * - Po završetku `onDone` javlja (za zvezdicu igrača kola), a `pulse` daje kratak
 *   „kuc“ ukupnom zbiru.
 * - `tabular-nums` drži širinu brojeva stalnom, pa se red ne trese tokom brojanja.
 */
export function CountUp({
  value,
  delay = 0,
  duration = 800,
  pulse = false,
  className = "",
}: {
  value: number;
  /** ms pre početka. */
  delay?: number;
  duration?: number;
  /** Na kraju blago „kucne“ (za ukupne zbirove). */
  pulse?: boolean;
  className?: string;
}) {
  const [shown, setShown] = useState(value);
  const [done, setDone] = useState(false);

  // Efekat MORA biti ponovljiv: React u razvojnom režimu (StrictMode) pokrene efekat,
  // odmah ga očisti i pokrene ponovo. Ranija verzija je pamtila „već krenulo“ u ref-u,
  // pa bi drugo pokretanje preskočila, a čišćenje je već ugasilo prvo — broj bi
  // ostajao na nuli. Sada svako pokretanje kreće iznova, a čišćenje sve gasi.
  useEffect(() => {
    const reduce =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || value === 0) return;

    setDone(false);
    setShown(0);
    let raf = 0;
    const timer = window.setTimeout(() => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3); // brzo na početku, usporava pred kraj
        setShown(Math.round(value * eased));
        if (p < 1) raf = requestAnimationFrame(tick);
        else {
          setShown(value);
          setDone(true);
        }
      };
      raf = requestAnimationFrame(tick);
    }, delay);

    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
    // Odbrojava se samo jednom po pojavljivanju; promena vrednosti kasnije se prikazuje odmah (ispod).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vrednost se promenila posle prvog crtanja (npr. drugo kolo bez ponovnog učitavanja) — bez odbrojavanja.
  useEffect(() => {
    if (done) setShown(value);
  }, [value, done]);

  return (
    <span className={`tabular-nums inline-block ${pulse && done ? "animate-count-pulse" : ""} ${className}`}>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
