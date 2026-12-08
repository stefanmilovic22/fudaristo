/**
 * Dodaje otisak sadržaja (?v=…) na adresu slike dresa ili grba.
 *
 * Otisci se računaju pri izgradnji (next.config.ts → NEXT_PUBLIC_ASSET_VERSIONS)
 * i isti su na serveru i u pregledaču, pa nema razlike pri hidrataciji. Adresa
 * koja nije u spisku (spoljna slika, nepoznat fajl) vraća se neizmenjena.
 *
 * Zašto: /jerseys i /crests se u pregledaču čuvaju 7 dana. Kad se slika zameni
 * pod istim imenom, stara ostaje u kešu; sa otiskom izmenjena slika dobija novu
 * adresu, a neizmenjene se i dalje ne preuzimaju ponovo.
 */
const VERSIONS: Record<string, string> = (() => {
  try {
    return JSON.parse(process.env.NEXT_PUBLIC_ASSET_VERSIONS ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
})();

export function assetUrl<T extends string | null | undefined>(url: T): T {
  if (!url) return url;
  const bare = url.split("?")[0];
  const version = VERSIONS[bare];
  return (version ? `${bare}?v=${version}` : url) as T;
}

/**
 * Fotografija dresa za igrača. Golman ima poseban dres: ako pored kluba postoji
 * fajl istog imena sa nastavkom „-gk“ (npr. /jerseys/aek.png → /jerseys/aek-gk.png),
 * koristi se on. Spisak postojećih fajlova je isti otisak iz izgradnje kao gore,
 * pa nema dodatnog upita ni kolone u bazi. Klub bez golmanskog dresa ostaje na
 * običnom (uz isprekidan zlatni okvir koji označava golmana).
 */
export function jerseyPhotoFor(
  url: string | null | undefined,
  isGoalkeeper: boolean | undefined
): { src: string | null; ownGk: boolean } {
  if (!url) return { src: null, ownGk: false };
  const bare = url.split("?")[0];
  // Adresa u bazi može da pokazuje na sliku koje (još) nema u /public/jerseys —
  // tada se ne prikazuje prazna slika nego vektorska silueta dresa u boji kluba.
  // Provera važi samo kad je spisak fajlova poznat (izgradnja ga uvek ima).
  if (Object.keys(VERSIONS).length > 0 && bare.startsWith("/jerseys/") && !VERSIONS[bare]) {
    return { src: null, ownGk: false };
  }
  if (isGoalkeeper) {
    const gk = bare.replace(/\.(png|jpe?g|webp|svg)$/i, "-gk.$1");
    if (gk !== bare && VERSIONS[gk]) return { src: assetUrl(gk), ownGk: true };
  }
  return { src: assetUrl(url), ownGk: false };
}
