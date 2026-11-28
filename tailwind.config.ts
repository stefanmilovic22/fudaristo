import type { Config } from "tailwindcss";

// Design tokeni preuzeti direktno iz fudaristo-mockup.html — jedan izvor
// istine za boje kroz ceo projekat.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    screens: {
      // Prelomna tačka za uske telefone (iPhone SE je 375px). Dresovi na terenu
      // moraju da stanu u jedan red i na njoj, pa im treba korak ispod sm.
      xs: "400px",
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
    },
    extend: {
      colors: {
        navy: {
          950: "#0D1326",
          // 900 se koristio na 14 mesta (polja za unos, pretraga igrača, admin
          // unos statistike) a NIJE postojao u paleti — Tailwind takvu klasu
          // tiho izbaci, pa su ta polja ostajala bez pozadine: bela kutija sa
          // belim tekstom. Vrednost je između 950 i 800.
          900: "#111933",
          800: "#151E39",
          700: "#1F2E50",
          600: "#2C4468",
        },
        pitch: {
          // Trava je posvetljena da odgovara stvarnom terenu Agia Sofia Arene:
          // ranije je 700 (#175C36) bila skoro tamnozelena i teren je delovao
          // kao noćni snimak. Nove vrednosti su u opsegu koji daje osvetljen
          // travnjak pod reflektorima, a i dalje ostavljaju dovoljno kontrasta
          // za bele linije i za dresove u svetlim bojama klubova.
          700: "#2E8B52",
          600: "#37A160",
          500: "#43B771",
          400: "#57C983",
        },
        gold: {
          400: "#5AB4FF",
          300: "#8CCBFF",
        },
        chalk: {
          50: "#F4F6F8",
        },
        slate: {
          300: "#B7C3D6",
          400: "#93ADCC",
          // Svetlije nego pre (#64718A, kontrast 3.4:1): sitan tekst na navy pozadini
          // mora da ima bar 4.5:1 (WCAG AA) — ovo daje ~5:1 na navy-800.
          500: "#8392AB",
          600: "#4A5F82",
        },
        danger: {
          400: "#E2574C",
        },
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } },
        "pop-in": { "0%": { opacity: "0", transform: "scale(0.88)" }, "70%": { transform: "scale(1.04)" }, "100%": { opacity: "1", transform: "none" } },
        // Novi igrač posle transfera: uleti sa zlatnim sjajem.
        "jersey-in": {
          "0%": { opacity: "0", transform: "scale(0.5) translateY(-12px)", filter: "drop-shadow(0 0 0 rgba(240,200,104,0))" },
          "55%": { opacity: "1", transform: "scale(1.08)", filter: "drop-shadow(0 0 12px rgba(240,200,104,0.95))" },
          "100%": { opacity: "1", transform: "none", filter: "drop-shadow(0 0 0 rgba(240,200,104,0))" },
        },
        // Stari igrač posle transfera: smanji se i nestane.
        "jersey-out": {
          "0%": { opacity: "1", transform: "none" },
          "100%": { opacity: "0", transform: "scale(0.55) translateY(12px)" },
        },
        // Ukupan zbir blago „kucne“ kad se odbrojavanje završi.
        "count-pulse": {
          "0%": { transform: "scale(1)" },
          "40%": { transform: "scale(1.18)" },
          "100%": { transform: "scale(1)" },
        },
        // Igrač kola: zvezdica iskoči i dres zasija.
        "star-pop": {
          "0%": { opacity: "0", transform: "scale(0) rotate(-40deg)" },
          "60%": { opacity: "1", transform: "scale(1.3) rotate(8deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(0)" },
        },
        // Kapitenska traka: iskoči kad se postavi kapiten.
        "armband-pop": {
          "0%": { opacity: "0", transform: "scale(0) rotate(-25deg)" },
          "60%": { opacity: "1", transform: "scale(1.35) rotate(6deg)" },
          "100%": { opacity: "1", transform: "scale(1) rotate(0)" },
        },
        // Strelica auto-zamene „kuca“ nekoliko puta.
        "sub-arrow": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "30%": { opacity: "1", transform: "translateY(0)" },
          "60%": { transform: "translateY(-3px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        // Odbrojavanje roka (poslednji sat): obruč koji se širi, i „otkucaj“ sekunde.
        "deadline-pulse": {
          "0%": { boxShadow: "0 0 0 0 rgba(240,200,104,0.55)" },
          "70%": { boxShadow: "0 0 0 10px rgba(240,200,104,0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(240,200,104,0)" },
        },
        "deadline-pulse-hot": {
          "0%": { boxShadow: "0 0 0 0 rgba(226,87,76,0.65)" },
          "70%": { boxShadow: "0 0 0 12px rgba(226,87,76,0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(226,87,76,0)" },
        },
        tick: {
          "0%": { transform: "scale(1.22)" },
          "100%": { transform: "scale(1)" },
        },
        // Strelice cena: tri kratka pomeranja u smeru promene.
        "arrow-up": { "0%, 100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-3px)" } },
        "arrow-down": { "0%, 100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(3px)" } },
        // Red na stranici promena cena kratko zasija u boji promene.
        "row-flash-up": { from: { backgroundColor: "rgba(52,200,110,0.22)" }, to: { backgroundColor: "rgba(52,200,110,0)" } },
        "row-flash-down": { from: { backgroundColor: "rgba(226,87,76,0.2)" }, to: { backgroundColor: "rgba(226,87,76,0)" } },
        "star-glow": {
          "0%": { filter: "drop-shadow(0 0 0 rgba(240,200,104,0))" },
          "50%": { filter: "drop-shadow(0 0 10px rgba(240,200,104,0.9))" },
          "100%": { filter: "drop-shadow(0 0 4px rgba(240,200,104,0.45))" },
        },
      },
      animation: {
        "fade-in": "fade-in 180ms ease-out both",
        "pop-in": "pop-in 260ms ease-out both",
        "jersey-in": "jersey-in 700ms cubic-bezier(0.2, 0.8, 0.2, 1) 120ms backwards",
        "jersey-out": "jersey-out 380ms ease-in forwards",
        "count-pulse": "count-pulse 450ms ease-out",
        "star-pop": "star-pop 500ms ease-out backwards",
        "star-glow": "star-glow 1200ms ease-out forwards",
        "armband-pop": "armband-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) 200ms backwards",
        "sub-arrow": "sub-arrow 900ms ease-out 3 backwards",
        "deadline-pulse": "deadline-pulse 2s ease-out infinite",
        "deadline-pulse-hot": "deadline-pulse-hot 1s ease-out infinite",
        tick: "tick 220ms ease-out",
        "arrow-up": "arrow-up 700ms ease-in-out 450ms 3",
        "arrow-down": "arrow-down 700ms ease-in-out 450ms 3",
        "row-flash-up": "row-flash-up 1400ms ease-out backwards",
        "row-flash-down": "row-flash-down 1400ms ease-out backwards",
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
