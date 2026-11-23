-- ============================================================================
-- Fudaristo — ručna ispravka za 11. kolo: penali
--   * Taxiarchis Fountas je promašio penal              → penalties_missed = 1 (−2)
--   * golman Panathinaikosa je odbranio penal            → penalties_saved  = 1 (+5)
--
-- Pokreni u Supabase SQL editoru, KORAK PO KORAK (po jedan blok, ne sve odjednom).
-- Posle poslednjeg koraka u Admin panelu ponovo pokreni obračun poena za 11. kolo
-- (obračun je bezbedan za ponavljanje — prepisuje, ne duplira).
--
-- Ovo je jednokratna ispravka. Ubuduće ESPN uvoz sam puni odbranjene i promašene
-- penale (u pregledu se vide kolone „Pen+“ i „Pen−“).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- KORAK 1 — PROVERA (samo čita). Treba da vrati TAČNO po jedan red za Fountasa
-- i jedan red za golmana Panathinaikosa koji je igrao; ako vrati više/manje,
-- NE nastavljaj nego proveri imena i klubove.
-- ----------------------------------------------------------------------------
SELECT p.id, p.first_name, p.last_name, c.short_name AS klub, p.position,
       s.minutes_played, s.penalties_missed, s.penalties_saved, s.fixture_id
  FROM player_gameweek_stats s
  JOIN players   p ON p.id = s.player_id
  JOIN clubs     c ON c.id = p.club_id
  JOIN gameweeks g ON g.id = s.gameweek_id
 WHERE g.number = 11
   AND ( p.last_name ILIKE 'Fountas'
         OR (c.short_name = 'PAO' AND p.position = 'GK' AND s.minutes_played > 0) )
 ORDER BY klub, p.last_name;


-- ----------------------------------------------------------------------------
-- KORAK 2 — Fountas: promašen penal (−2). Vraća ažurirani red (treba 1 red).
-- ----------------------------------------------------------------------------
UPDATE player_gameweek_stats s
   SET penalties_missed = 1
  FROM players p, gameweeks g
 WHERE s.player_id = p.id
   AND s.gameweek_id = g.id
   AND g.number = 11
   AND p.last_name ILIKE 'Fountas'
RETURNING s.player_id, s.penalties_missed;


-- ----------------------------------------------------------------------------
-- KORAK 3 — golman Panathinaikosa: odbranjen penal (+5). Vraća ažurirani red
-- (treba 1 red). Ako je u 11. kolu igrao više od jednog golmana PAO, KORAK 1 će
-- ih pokazati — tada umesto ovog koraka upiši penal samo pravom golmanu preko
-- njegovog id-ja (WHERE s.player_id = '<id iz koraka 1>').
-- ----------------------------------------------------------------------------
UPDATE player_gameweek_stats s
   SET penalties_saved = 1
  FROM players p, clubs c, gameweeks g
 WHERE s.player_id = p.id
   AND p.club_id = c.id
   AND s.gameweek_id = g.id
   AND g.number = 11
   AND c.short_name = 'PAO'
   AND p.position = 'GK'
   AND s.minutes_played > 0
RETURNING s.player_id, s.penalties_saved;


-- ----------------------------------------------------------------------------
-- KORAK 4 — provera posle (treba: Fountas penalties_missed = 1, golman PAO
-- penalties_saved = 1).
-- ----------------------------------------------------------------------------
SELECT p.first_name, p.last_name, c.short_name AS klub, s.penalties_missed, s.penalties_saved
  FROM player_gameweek_stats s
  JOIN players p ON p.id = s.player_id
  JOIN clubs   c ON c.id = p.club_id
  JOIN gameweeks g ON g.id = s.gameweek_id
 WHERE g.number = 11
   AND (s.penalties_missed > 0 OR s.penalties_saved > 0);
