-- ============================================================================
-- Fudaristo — novi igrač: Norbert Gyömbér → Levadiakos, DEF, €500k, Slovačka
--
-- Fantasy cena se NE upisuje ručno: računa se istom formulom kao za sve igrače
-- (GDD sekcija 17), u odnosu na POSTOJEĆU raspodelu odbrambenih igrača:
--     cena = 4.0 + (7.0 − 4.0) × percentil³        (DEF: donja 4.0, gornja 7.0)
-- Igrač sa tržišnom vrednošću od 500.000 € je pri dnu liste, pa dobija cenu
-- blizu donje granice. Nijedan postojeći igrač se ne dira.
--
-- Bezbedno je pokrenuti više puta: ako igrač već postoji, ništa se ne upisuje.
-- Pokreni korak po korak (jedan blok, pa sledeći).
-- ============================================================================


-- KORAK 1 — provera: klub postoji, igrač još ne (treba 1 red za klub, 0 za igrača)
SELECT id, name FROM clubs WHERE name = 'Levadiakos';

SELECT id, first_name, last_name, club_id
  FROM players
 WHERE last_name ILIKE '%gyomb%' OR last_name ILIKE '%gyömb%';


-- KORAK 2 — upis (vraća upisan red sa izračunatom cenom)
INSERT INTO players (club_id, first_name, last_name, position, price, market_value_eur, nationality)
SELECT c.id,
       'Norbert',
       'Gyömbér',
       'DEF'::player_position,
       round(
         4.0 + (7.0 - 4.0) * power(
           COALESCE(
             (SELECT count(*) FILTER (WHERE COALESCE(p.market_value_eur, 0) < 500000)::numeric
                     / NULLIF(count(*), 0)
                FROM players p
               WHERE p.position = 'DEF'),
             1),
           3),
         1),
       500000,
       'SK'
  FROM clubs c
 WHERE c.name = 'Levadiakos'
   AND NOT EXISTS (
         SELECT 1 FROM players x
          WHERE x.first_name = 'Norbert' AND x.last_name = 'Gyömbér')
RETURNING id, first_name, last_name, position, price, market_value_eur, nationality;


-- KORAK 3 — provera posle (klub, pozicija, cena, država)
SELECT p.first_name, p.last_name, c.name AS klub, p.position, p.price, p.market_value_eur, p.nationality
  FROM players p
  JOIN clubs c ON c.id = p.club_id
 WHERE p.last_name = 'Gyömbér';
