-- Igrači kojima je istekao datum povratka (status_until u prošlosti) ostali su
-- označeni kao povređeni/suspendovani. Ovo ih vraća na „dostupan".
-- Isto radi i dnevni cron (app/api/cron/pull-results), pa je ovo samo za odmah.
-- Pokreni jednom u Supabase SQL editoru. Ponovno pokretanje je bezopasno.

-- 1) Pregled: koga ovo menja (treba da su među njima Doiranlis, de Luis,
--    Kaloskamis i Bartolo).
SELECT p.first_name, p.last_name, c.name AS klub, p.status, p.status_note, p.status_until
  FROM players p JOIN clubs c ON c.id = p.club_id
 WHERE p.status IN ('injured', 'suspended', 'doubtful')
   AND p.status_until IS NOT NULL
   AND p.status_until < now()
 ORDER BY c.name, p.last_name;

-- 2) Izmena.
UPDATE players
   SET status = 'available', status_note = NULL, status_until = NULL
 WHERE status IN ('injured', 'suspended', 'doubtful')
   AND status_until IS NOT NULL
   AND status_until < now();

-- 3) Provera: ne sme da ostane nijedan red.
SELECT count(*) AS preostalo
  FROM players
 WHERE status IN ('injured', 'suspended', 'doubtful')
   AND status_until IS NOT NULL
   AND status_until < now();
