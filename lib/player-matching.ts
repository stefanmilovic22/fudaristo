/**
 * Uparivanje igrača iz izveštaja (ESPN, worldfootball, nalepljen tekst) sa
 * igračima iz naše baze.
 *
 * ZAŠTO POSEBNA FUNKCIJA: ranije se za svakog našeg igrača tražio PRVI igrač sa
 * stranice čije ime sadrži njegovo prezime — preko oba tima i bez provere da li
 * je već dodeljen. Posledica: igrač kluba A sa prezimenom „Silva“ je preuzimao
 * statistiku „Xande Silva“ iz kluba B (pojavio se kao igrač pogrešnog kluba), a
 * isti igrač sa stranice je mogao da ode na dva naša igrača odjednom.
 *
 * Pravila:
 *  1. Igrač sa stranice ide SAMO u klub sa iste strane meča (domaćin/gost) —
 *     kad je strana poznata.
 *  2. Jedan igrač sa stranice ide najviše jednom našem igraču i obrnuto.
 *  3. Bolje uparivanje pobeđuje: ime i prezime > prezime + početno slovo imena >
 *     samo prezime; ime koje se vidno razlikuje (Jota Silva ≠ Xande Silva) se
 *     kažnjava, ali ne zabranjuje (u bazi može biti nadimak).
 */

export type DbPlayerForMatch = {
  id: string;
  first_name: string;
  last_name: string;
  club_id: string;
};

export type PagePlayerForMatch = {
  nameOnPage: string;
  /** true = domaćin, false = gost, null = strana nepoznata (tada ne važi pravilo 1). */
  isHome: boolean | null;
};

/** Mala slova, bez dijakritika, samo slova/brojevi razdvojeni jednim razmakom. */
export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** 0 = nije isti igrač; što je veće, to je uparivanje sigurnije. */
export function scoreNameMatch(db: { first_name: string; last_name: string }, pageName: string): number {
  const last = normalizeName(db.last_name);
  const first = normalizeName(db.first_name);
  const page = normalizeName(pageName);
  if (!page) return 0;

  const full = normalizeName(`${db.first_name} ${db.last_name}`);
  if (full && page === full) return 100;

  // U bazi je ponekad samo jedno ime (npr. „Pizzi“): tada je to i „prezime“.
  const key = last || first;
  if (!key) return 0;

  const suffix = page === key || page.endsWith(" " + key);
  const word = (" " + page + " ").includes(" " + key + " ");
  let score = suffix ? 60 : word ? 40 : 0;
  if (score === 0) return 0;

  if (last && first) {
    const pageTokens = page.split(" ");
    const keyLen = key.split(" ").length;
    // Gde se prezime nalazi u imenu sa stranice (prvo pojavljivanje kao cela reč/reči).
    let keyAt = -1;
    for (let i = 0; i + keyLen <= pageTokens.length; i++) {
      if (pageTokens.slice(i, i + keyLen).join(" ") === key) {
        keyAt = i;
        break;
      }
    }
    // Deo imena na stranici koji NIJE prezime.
    const givenTokens = pageTokens.filter((_, i) => keyAt < 0 || i < keyAt || i >= keyAt + keyLen);
    if (givenTokens.length > 0) {
      const firstTokens = first.split(" ");
      if (givenTokens.some((t) => firstTokens.includes(t))) score += 30;
      else if (givenTokens.some((t) => t.length === 1 && firstTokens.some((f) => f.startsWith(t)))) score += 20;
      else if (
        givenTokens.some((t) => t.length > 1 && firstTokens.some((f) => f.length > 1 && (f.startsWith(t) || t.startsWith(f))))
      )
        score += 15;
      else score -= 25; // drugo ime (npr. Jota Silva umesto Xande Silva)
    }
  }
  return score;
}

/**
 * Vraća mapu: id našeg igrača → igrač sa stranice. Naš igrač bez para nije u mapi.
 */
export function matchPagePlayers<P extends PagePlayerForMatch>(
  dbPlayers: DbPlayerForMatch[],
  pagePlayers: P[],
  homeClubId: string,
  minScore = 35
): Map<string, P> {
  const pairs: { dbId: string; pageIdx: number; score: number }[] = [];
  for (const db of dbPlayers) {
    const dbIsHome = db.club_id === homeClubId;
    pagePlayers.forEach((page, pageIdx) => {
      if (page.isHome !== null && page.isHome !== undefined && page.isHome !== dbIsHome) return;
      const score = scoreNameMatch(db, page.nameOnPage);
      if (score >= minScore) pairs.push({ dbId: db.id, pageIdx, score });
    });
  }
  // Najsigurniji parovi prvi; remisi se razrešavaju stabilno (po redosledu).
  pairs.sort((a, b) => b.score - a.score);

  const result = new Map<string, P>();
  const usedPage = new Set<number>();
  for (const pair of pairs) {
    if (result.has(pair.dbId) || usedPage.has(pair.pageIdx)) continue;
    result.set(pair.dbId, pagePlayers[pair.pageIdx]);
    usedPage.add(pair.pageIdx);
  }
  return result;
}
