/**
 * Statusi igrača koji ne igra ili možda ne igra (povređen, suspendovan, neizvestan,
 * nedostupan): boje oznake u listama i ikonica na dresu na terenu.
 *
 * ZAŠTO JEDNO MESTO: boje su ranije bile raštrkane po četiri fajla, a „neizvestan“
 * je koristio `gold`, koji je u ovoj temi PLAVA — pa je „možda igra“ izgledalo kao
 * običan podatak, a ne kao upozorenje. Sada je neizvestan žut/narandžast, a
 * povređen/suspendovan/nedostupan crven.
 */

export type ProblemStatus = "injured" | "suspended" | "doubtful" | "unavailable";

const PROBLEM: ProblemStatus[] = ["injured", "suspended", "doubtful", "unavailable"];

export function isProblemStatus(s: string | null | undefined): s is ProblemStatus {
  return PROBLEM.includes(s as ProblemStatus);
}

/** Klase za malu oznaku u tekstu (lista igrača, povređeni, stranica igrača, izbor transfera). */
export const STATUS_LABEL_STYLE: Record<string, string> = {
  injured: "bg-danger-400/15 text-danger-400",
  suspended: "bg-danger-400/15 text-danger-400",
  unavailable: "bg-danger-400/15 text-danger-400",
  // Žuto-narandžasto: „možda igra“ je upozorenje, ne vest (zlatna u ovoj temi je plava).
  doubtful: "bg-amber-400/20 text-amber-300",
};

/**
 * Ikonica na dresu umesto crvene tačke. Svaki status ima SVOJ oblik, ne samo
 * boju, pa se razlikuju i bez razlikovanja boja:
 *  - povređen: crveni krst (medicinski) na belom,
 *  - suspendovan: crveni karton,
 *  - neizvestan: upitnik na narandžastom,
 *  - nedostupan: precrtan krug na sivom.
 */
export function StatusBadge({
  status,
  title,
  className = "",
}: {
  status: ProblemStatus;
  /** Prevedeno ime statusa — prikazuje se kao tooltip i čita čitačima ekrana. */
  title: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={title}
      className={`w-[18px] h-[18px] sm:w-5 sm:h-5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] ${className}`}
    >
      <title>{title}</title>
      {status === "injured" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#FFFFFF" stroke="#0B1326" strokeWidth="1.6" />
          <path d="M12 6.2v11.6M6.2 12h11.6" stroke="#E2574C" strokeWidth="4.2" strokeLinecap="round" />
        </>
      )}
      {status === "suspended" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#FFFFFF" stroke="#0B1326" strokeWidth="1.6" />
          <rect x="7.6" y="4.6" width="8.8" height="14.8" rx="1.6" fill="#E2574C" transform="rotate(8 12 12)" />
        </>
      )}
      {status === "doubtful" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#FBBF24" stroke="#0B1326" strokeWidth="1.6" />
          <text x="12" y="17.2" textAnchor="middle" fontSize="15" fontWeight="800" fill="#1B1300" fontFamily="Arial, sans-serif">
            ?
          </text>
        </>
      )}
      {status === "unavailable" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#93ADCC" stroke="#0B1326" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="5.6" fill="none" stroke="#0B1326" strokeWidth="2.2" />
          <path d="M8 16 16 8" stroke="#0B1326" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
