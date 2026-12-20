import { getTranslations } from "next-intl/server";
import { ClubBadge } from "@/components/ClubBadge";
import { assetUrl } from "@/lib/asset-url";

/**
 * Reklamni baner za goste: lepeza pravih dresova + red grbova. Namerno nema
 * logo — logo je već u navigaciji iznad.
 *
 * Dresovi su obični <img> iz /public/jerseys (isti fajlovi koji se koriste na
 * terenu), sa otiskom sadržaja preko assetUrl().
 */
const FAN: { club: string; rotate: number; lift: number; z: number; w: string }[] = [
  { club: "aek", rotate: -14, lift: 26, z: 1, w: "w-[24%]" },
  { club: "olympiacos", rotate: -6, lift: 8, z: 2, w: "w-[27%]" },
  { club: "paok", rotate: 2, lift: 0, z: 3, w: "w-[28%]" },
  { club: "panathinaikos", rotate: 9, lift: 8, z: 2, w: "w-[27%]" },
  { club: "aris", rotate: 15, lift: 26, z: 1, w: "w-[24%]" },
];

// Telefon: 14 grbova oko lepeze dresova (gore 5, sa svake strane 2, dole 5).
// Od md naviše: svi u jednom redu preko cele širine banera.
const CRESTS_TOP = ["AEK", "OLY", "PAO", "PAOK", "ARI"];
const CRESTS_LEFT = ["VOL", "OFI"];
const CRESTS_RIGHT = ["IRA", "AST"];
const CRESTS_BOTTOM = ["ATR", "KIF", "LEV", "KAL", "PNT"];
const ALL_CRESTS = [...CRESTS_TOP, ...CRESTS_LEFT, ...CRESTS_RIGHT, ...CRESTS_BOTTOM];

function Crests({
  list,
  className,
  stagger = false,
  size = 40,
}: {
  list: string[];
  className: string;
  stagger?: boolean;
  size?: number;
}) {
  return (
    <div className={className} aria-hidden>
      {list.map((s, i) => (
        <ClubBadge
          key={s}
          short={s}
          color="#93ADCC"
          size={size}
          className={`bg-white shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${stagger && i % 2 === 1 ? "translate-y-2" : ""}`}
        />
      ))}
    </div>
  );
}

export async function HomeBanner() {
  const t = await getTranslations("home");
  return (
    <section
      aria-label={t("bannerTitle1")}
      className="relative overflow-hidden rounded-2xl border border-navy-700 bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-32 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(90,180,255,0.30),transparent_65%)]"
      />
      <div className="relative grid items-center gap-6 p-5 sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:gap-8 lg:p-10">
        <div className="flex flex-col items-start gap-3 sm:gap-4">
          <span className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
            {t("bannerEyebrow")}
          </span>
          <p className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase leading-[0.98] tracking-tight">
            {t("bannerTitle1")}
            <br />
            <span className="text-gold-400">{t("bannerTitle2")}</span>
          </p>
          <p className="max-w-md text-sm sm:text-base leading-relaxed text-slate-300">{t("bannerBody")}</p>
        </div>

        <div className="flex flex-col gap-3 sm:gap-4">
          <Crests list={CRESTS_TOP} className="md:hidden flex items-start justify-center gap-3 sm:gap-5" stagger />
          <div className="flex items-center justify-center gap-3 sm:gap-6">
            <Crests list={CRESTS_LEFT} className="md:hidden flex flex-col gap-4 sm:gap-6" />
            <div className="flex max-w-[460px] flex-1 items-end justify-center">
              {FAN.map((f, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- statički dres iz /public
                <img
                  key={f.club}
                  src={assetUrl(`/jerseys/${f.club}.png`)}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  decoding="async"
                  className={`${f.w} h-auto ${i > 0 ? "-ml-[6%]" : ""} drop-shadow-[0_14px_16px_rgba(0,0,0,0.55)]`}
                  style={{ transform: `translateY(${f.lift / 4}%) rotate(${f.rotate}deg)`, zIndex: f.z }}
                />
              ))}
            </div>
            <Crests list={CRESTS_RIGHT} className="md:hidden flex flex-col gap-4 sm:gap-6" />
          </div>
          <Crests list={CRESTS_BOTTOM} className="md:hidden flex items-start justify-center gap-3 sm:gap-5" stagger />
        </div>

        <Crests
          list={ALL_CRESTS}
          size={36}
          className="hidden md:flex items-center justify-center gap-1.5 lg:gap-3 lg:col-span-2"
        />
      </div>
    </section>
  );
}
