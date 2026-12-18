-- Dresovi klubova koji VEĆ imaju sliku u public/jerseys. Pokreni TEK POSLE deploy-a
-- slika. Klub bez slike NE sme da ima adresu u bazi — sajt tada prikazuje
-- vektorsku siluetu dresa u boji kluba (klub bez slike).
-- Golmanski dres ne traži ništa u bazi: dovoljan je fajl /jerseys/<klub>-gk.png
-- pored običnog (npr. volos.png + volos-gk.png).
-- Za svaki sledeći klub dodaj red ispod kad stignu njegove slike.
-- Ponovno pokretanje je bezopasno.

UPDATE clubs c
   SET jersey_photo_url = v.url
  FROM (VALUES
    ('Volos NFC',   '/jerseys/volos.png'),
    ('Volos',       '/jerseys/volos.png'),
    ('Panetolikos', '/jerseys/panetolikos.png'),
    ('OFI Crete',   '/jerseys/ofi.png'),
    ('OFI',         '/jerseys/ofi.png'),
    ('AE Kifisia',  '/jerseys/kifisia.png'),
    ('Kifisia',     '/jerseys/kifisia.png'),
    ('PAOK',        '/jerseys/paok.png'),
    ('Panathinaikos', '/jerseys/panathinaikos.png'),
    ('Aris Thessaloniki', '/jerseys/aris.png'),
    ('Aris',        '/jerseys/aris.png'),
    ('Atromitos',   '/jerseys/atromitos.png')
  ) AS v(naziv, url)
 WHERE c.name = v.naziv;

-- Provera.
SELECT name, jersey_photo_url FROM clubs ORDER BY name;
