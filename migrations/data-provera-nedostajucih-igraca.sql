-- ============================================================================
-- Provera: 14 igrača koje uvoz nije našao u bazi — da li već postoje sa drugačijim
-- zapisom imena/prezimena, ili ih zaista treba dodati.
-- Samo čita (SELECT), ništa ne menja. Pokreni u Supabase SQL editoru.
-- ============================================================================

-- Svaki red: ime sa izveštaja + ključ pretrage (deo prezimena/imena, bez dijakritika
-- u poređenju). Ključ je namerno kratak da uhvati drugačiju transkripciju
-- (Tsiggaras/Tsigaras, Chrisopoulos/Chrysopoulos, Shelis/Chelis...).
WITH trazeni(ime_na_izvestaju, kljuc) AS (
  VALUES
    ('Iñigo',                          'nigo'),
    ('Ivi',                            'ivi'),
    ('Panagiotis Simelidis',           'simel'),
    ('Konstantinos Chrisopoulos',      'sopoul'),
    ('Gerald Okoye',                   'okoye'),
    ('Theocharis Tsiggaras',           'tsig'),
    ('Petros Tsagdis',                 'tsag'),
    ('Argyris Argyriou',               'argyri'),
    ('Hatim Essaoubi',                 'essaou'),
    ('Athanasios Papathanasiou Gerofokoas', 'gerofok'),
    ('Iason Nempis',                   'nemp'),
    ('Bernardo Martins',               'bernardo'),
    ('Christos Shelis',                'shel'),
    ('Georgios Kozyrakis',             'kozyr')
)
SELECT t.ime_na_izvestaju,
       COALESCE(
         (SELECT string_agg(p.first_name || ' ' || p.last_name || ' (' || c.name || ', ' || p.position || ')', ' | ' ORDER BY c.name)
            FROM players p JOIN clubs c ON c.id = p.club_id
           WHERE translate(lower(p.last_name), 'áàâäãåéèêëíìîïñóòôöõúùûüýÿçšžčćđ', 'aaaaaaeeeeiiiinooooouuuuyycszccd') ILIKE '%' || t.kljuc || '%'
              OR translate(lower(p.first_name), 'áàâäãåéèêëíìîïñóòôöõúùûüýÿçšžčćđ', 'aaaaaaeeeeiiiinooooouuuuyycszccd') ILIKE '%' || t.kljuc || '%'),
         '— nema sličnog igrača u bazi —') AS slicni_u_bazi
  FROM trazeni t
 ORDER BY t.ime_na_izvestaju;
