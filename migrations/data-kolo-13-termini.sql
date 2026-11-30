-- 13. kolo: ispravka termina + Olympiacos – AEK Athens odložen (Olympiacos je
-- iskoristio "Joker Right").
-- Vremena su srpska (zimi UTC+1, zato "+01" ispod). U bazi se čuva UTC; sajt sam
-- prikazuje vreme u zoni posetioca.
-- Pokreni jednom u Supabase SQL editoru. Ponovno pokretanje je bezopasno.

-- 1) Termini. Meč se traži po kolu + domaćinu + gostu.
UPDATE fixtures f
   SET kickoff_at = v.kickoff_txt::timestamptz
  FROM (VALUES
    (13, 'Kalamata',          'Levadiakos',       '2026-12-06 14:00+01'),
    (13, 'Asteras Tripolis',  'AE Kifisia',       '2026-12-06 15:00+01'),
    (13, 'Panathinaikos',     'Aris Thessaloniki','2026-12-06 16:30+01'),
    (13, 'OFI Crete',         'Iraklis',          '2026-12-06 17:00+01'),
    (13, 'PAOK',              'Volos NFC',        '2026-12-06 18:30+01'),
    (13, 'Panetolikos',       'Atromitos',        '2026-12-07 18:00+01')
  ) AS v(kolo, domacin, gost, kickoff_txt)
  JOIN gameweeks g ON g.number = v.kolo
  JOIN clubs h ON h.name = v.domacin
  JOIN clubs a ON a.name = v.gost
 WHERE f.gameweek_id = g.id
   AND f.home_club_id = h.id
   AND f.away_club_id = a.id;

-- 2) Olympiacos – AEK Athens: odložen. Novi termin još nije potvrđen (pominje se
--    23.12. ili 6.1.); kad bude poznat, aplikacija ga sama premesta u odgovarajuće
--    kolo, ili ga postavi u adminu.
UPDATE fixtures f
   SET status = 'postponed'
  FROM gameweeks g, clubs h, clubs a
 WHERE g.number = 13 AND f.gameweek_id = g.id
   AND h.id = f.home_club_id AND h.name = 'Olympiacos'
   AND a.id = f.away_club_id AND a.name = 'AEK Athens'
   AND f.status = 'scheduled';

-- 3) Rok za predaju sastava = sat vremena pre PRVOG ODIGRANOG meča kola (odloženi
--    se ne računa). Do sada je rok bio vezan za Olympiacos – AEK (5.12. uveče);
--    sada je prvi meč Kalamata – Levadiakos 6.12. u 14:00 (srpsko), pa rok treba da
--    se pomeri. Ako si rok ranije podešavao ručno na neku drugu vrednost, preskoči.
UPDATE gameweeks g
   SET starts_at   = x.prvi,
       deadline_at = x.prvi - interval '1 hour',
       ends_at     = x.poslednji + interval '2 hours'
  FROM (SELECT gameweek_id, min(kickoff_at) AS prvi, max(kickoff_at) AS poslednji
          FROM fixtures
         WHERE status <> 'postponed'
         GROUP BY gameweek_id) x
 WHERE x.gameweek_id = g.id AND g.number = 13;

-- 4) Provera: 7 redova; Olympiacos – AEK sa statusom postponed, ostali sa
--    svojim terminima.
SELECT g.number AS kolo, f.kickoff_at, h.name AS domacin, a.name AS gost, f.status,
       g.deadline_at AS rok_kola
  FROM fixtures f
  JOIN gameweeks g ON g.id = f.gameweek_id
  JOIN clubs h ON h.id = f.home_club_id
  JOIN clubs a ON a.id = f.away_club_id
 WHERE g.number = 13
 ORDER BY f.kickoff_at, h.name;
