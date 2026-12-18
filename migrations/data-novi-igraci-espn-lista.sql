-- ============================================================================
-- Fudaristo — novi igrači koje ESPN izveštaji pominju, a nisu u bazi
--
-- Šablon: u listi ispod POPUNI za svakog igrača klub, poziciju, tržišnu vrednost
-- (u €) i državljanstvo (dvoslovni kod). Red u kome je bilo šta prazno (NULL) se
-- PRESKAČE sa upozorenjem, pa možeš da pokreneš čim popuniš prvih nekoliko, a ostale
-- dopuniš kasnije. Igrač koji već postoji (isto ime) se uvek preskače.
--
-- Imena klubova moraju biti ista kao u bazi (SELECT name FROM clubs ORDER BY name).
-- Pozicije: GK, DEF, MID, FWD. Državljanstvo: npr. 'GR', 'MA', 'NG', 'PT', 'ES', 'AL'.
--
-- Fantasy cena se računa istom formulom kao za sve (GDD sekcija 17):
--     cena = floor + (ceiling − floor) × percentil³
-- u odnosu na POSTOJEĆU raspodelu te pozicije; nijedan postojeći igrač se ne dira.
--
-- Pokreni u Supabase SQL editoru. Bezbedno za ponavljanje.
-- ============================================================================

-- KORAK 0 — Iason Nempis (ESPN) je u našoj bazi upisan kao „Iason Nebis” (Panathinaikos).
--           Ne dodaje se kao nov igrač — ispravlja se prezime, da uvoz uparuje tačno:
UPDATE players p
   SET last_name = 'Nempis'
  FROM clubs c
 WHERE c.id = p.club_id AND c.name = 'Panathinaikos'
   AND p.first_name = 'Iason' AND p.last_name = 'Nebis';

--           Hatim Es-Saoubi: briše se crtica, prezime postaje „Essaoubi” (kao na izveštajima):
UPDATE players
   SET last_name = 'Essaoubi'
 WHERE first_name = 'Hatim' AND last_name = 'Es-Saoubi';
--   Provera (treba po 1 red: Iason Nempis i Hatim Essaoubi):
--   SELECT p.first_name, p.last_name, c.name FROM players p JOIN clubs c ON c.id = p.club_id
--    WHERE (p.first_name, p.last_name) IN (('Iason','Nempis'), ('Hatim','Essaoubi'));
--   (stara provera samo za Iasona:)
--   SELECT p.first_name, p.last_name, c.name FROM players p JOIN clubs c ON c.id = p.club_id
--    WHERE p.first_name = 'Iason' AND c.name = 'Panathinaikos';


-- KORAK 1 — provera klubova (svi iz liste moraju da postoje: AEK Athens, OFI Crete,
--           Asteras Tripolis, Panathinaikos, Levadiakos, Atromitos):
--   SELECT name FROM clubs ORDER BY name;
--
-- Da li su neki od ovih možda već upisani drugačijim prezimenom (kao Nebis)?
-- Ovaj upit za svakog novog igrača prikazuje igrače ISTOG KLUBA sa ISTIM imenom.
-- Ako se pojavi neko ko je očigledno taj igrač, NE dodavati ga — ispravi prezime
-- (UPDATE kao u koraku 0) i izbaci ga iz liste ispod:
SELECT n.ime || ' ' || n.prezime AS novi_igrac, n.klub,
       COALESCE(string_agg(p.first_name || ' ' || p.last_name || ' (' || p.position || ')', ' | '),
                '— nema istoimenog u klubu —') AS postojeci_istog_imena_u_klubu
  FROM (VALUES ('Argyris','Argyriou','AEK Athens'), ('Georgios','Kozyrakis','OFI Crete'), ('Gerald','Okoye','Asteras Tripolis'), ('Petros','Tsagdis','Atromitos')) AS n(ime, prezime, klub)
  LEFT JOIN clubs c ON c.name = n.klub
  LEFT JOIN players p ON p.club_id = c.id
        AND translate(lower(p.first_name), 'áàâäãåéèêëíìîïñóòôöõúùûüýÿçšžčćđ', 'aaaaaaeeeeiiiinooooouuuuyycszccd')
          = translate(lower(n.ime), 'áàâäãåéèêëíìîïñóòôöõúùûüýÿçšžčćđ', 'aaaaaaeeeeiiiinooooouuuuyycszccd')
 GROUP BY n.ime, n.prezime, n.klub
 ORDER BY n.klub, n.prezime;

-- Gde su već slični igrači? (Posle upisa ne bi trebalo da bude dupliranja.)
--   Iz provere: „Ivi López” (Iraklis), „Konstantinos Chrysopoulos” (Asteras),
--   „Athanasios Papathanasiou-Gerofokas” (Volos), „Theocharis Tsingaras” (Atromitos;
--   ESPN ga piše „Tsiggaras”), „Panagiotis Symelidis” (Levadiakos; ESPN piše „Simelidis”), „Christos Sielis” (OFI; ESPN piše „Shelis”), „Hatim Essaoubi” (u bazi je bio „Es-Saoubi” — ispravlja se u koraku 0) i „Iñigo Piña” (upisan ručno)
--   VEĆ POSTOJE — njih NE dodavati (uvoz ih uparuje po približnom prezimenu /
--   nadimku; na izveštaju „Iñigo” je nadimak za Iñigo Piña).


-- KORAK 2 — upis
BEGIN;

DO $$
DECLARE
    v_bounds JSONB := '{
        "GK":  {"floor": 4.0, "ceiling": 5.5},
        "DEF": {"floor": 4.0, "ceiling": 7.0},
        "MID": {"floor": 4.5, "ceiling": 13.5},
        "FWD": {"floor": 4.5, "ceiling": 14.0}
    }'::JSONB;
    v_club UUID; v_below INT; v_total INT; v_pct NUMERIC; v_floor NUMERIC; v_ceil NUMERIC;
    v_price NUMERIC(4,1); v_added INT := 0; v_skipped INT := 0;
    r RECORD;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            --  ime,            prezime,        klub,               pozicija, tržišna vrednost €, država
            ('Argyris',        'Argyriou',     'AEK Athens'::text, 'FWD'::text,  375000::int, 'GR'::text),
            ('Georgios',       'Kozyrakis',    'OFI Crete',        'DEF',  125000, 'GR'),
            ('Gerald',         'Okoye',        'Asteras Tripolis', 'DEF',  NULL,   'GH'),   -- vrednost N/A → računa se kao 0 (najniža cena)
            ('Petros',         'Tsagdis',      'Atromitos',        'DEF',  100000, 'GR'),
            -- još bez podataka (preskaču se dok se ne popune):
            ('Bernardo',       'Martins',      NULL,               NULL,   NULL,   NULL)
        ) AS t(first_name, last_name, club_name, position, market_value, nationality)
    LOOP
        IF r.club_name IS NULL OR r.position IS NULL OR r.nationality IS NULL THEN
            v_skipped := v_skipped + 1;
            RAISE NOTICE 'Preskočen (nepopunjeni podaci): % %', r.first_name, r.last_name;
            CONTINUE;
        END IF;

        SELECT id INTO v_club FROM clubs WHERE name = r.club_name;
        IF v_club IS NULL THEN
            RAISE EXCEPTION 'Klub "%" ne postoji — proveri tačno ime.', r.club_name;
        END IF;

        IF EXISTS (SELECT 1 FROM players WHERE first_name = r.first_name AND last_name = r.last_name) THEN
            v_skipped := v_skipped + 1;
            RAISE NOTICE 'Preskočen (već postoji): % %', r.first_name, r.last_name;
            CONTINUE;
        END IF;

        SELECT count(*) FILTER (WHERE COALESCE(market_value_eur, 0) < COALESCE(r.market_value, 0)), count(*)
          INTO v_below, v_total
          FROM players WHERE position = r.position::player_position;
        v_pct := CASE WHEN v_total = 0 THEN 1 ELSE v_below::NUMERIC / v_total END;
        v_floor := (v_bounds -> r.position ->> 'floor')::NUMERIC;
        v_ceil  := (v_bounds -> r.position ->> 'ceiling')::NUMERIC;
        v_price := round(v_floor + (v_ceil - v_floor) * power(v_pct, 3), 1);

        INSERT INTO players (club_id, first_name, last_name, position, price, market_value_eur, nationality)
        VALUES (v_club, r.first_name, r.last_name, r.position::player_position, v_price, r.market_value, r.nationality);

        v_added := v_added + 1;
        RAISE NOTICE '% % (%) → % · cena %M', r.first_name, r.last_name, r.position, r.club_name, v_price;
    END LOOP;
    RAISE NOTICE 'Dodato %, preskočeno %.', v_added, v_skipped;
END $$;

COMMIT;


-- KORAK 3 — provera: ko je sada u bazi od ovih imena
SELECT p.first_name || ' ' || p.last_name AS igrac, p.position, c.name AS klub,
       p.price || 'M' AS fantasy_cena, p.market_value_eur, p.nationality
  FROM players p JOIN clubs c ON c.id = p.club_id
 WHERE (p.first_name, p.last_name) IN
       (('Argyris','Argyriou'), ('Bernardo','Martins'), ('Georgios','Kozyrakis'), ('Gerald','Okoye'), ('Iason','Nempis'), ('Petros','Tsagdis'),
        ('Theocharis','Tsingaras'))
 ORDER BY c.name, p.position;
