-- Vraća siluetu dresa (u boji kluba) klubovima kojima je ranije greškom upisana
-- adresa slike koje nema: Aris, Panathinaikos, PAOK, Atromitos.
-- Kad za neki od njih stigne slika, upiši adresu ponovo (videti
-- data-dresovi-ostali-klubovi.sql). Ponovno pokretanje je bezopasno.

UPDATE clubs
   SET jersey_photo_url = NULL
 WHERE name IN ('Aris Thessaloniki', 'Panathinaikos', 'PAOK', 'Atromitos');

-- Provera: samo klubovi sa pravom slikom (Volos, Panetolikos, OFI, Kifisia, i ranije AEK,
-- Asteras, Iraklis, Kalamata, Levadiakos, Olympiacos) imaju adresu.
SELECT name, jersey_photo_url FROM clubs ORDER BY name;
