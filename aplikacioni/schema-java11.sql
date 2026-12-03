-- Java 11: njoftimet personale. Ekzekuto në databazën e Javës 4–10.
-- Një njoftim për çdo përgjigje të një kërkese; marrësi është udhëtari i asaj kërkese.
CREATE TABLE IF NOT EXISTS njoftimet (
  id SERIAL PRIMARY KEY,
  marresi_id TEXT NOT NULL REFERENCES profilet(github_id) ON DELETE CASCADE,
  kerkesa_id INTEGER NOT NULL REFERENCES kerkesat(id) ON DELETE CASCADE,
  lloji TEXT NOT NULL CHECK (lloji IN ('pranuar')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Bosh (NULL) deri sa marrësi e hap dhe serveri e konfirmon leximin.
  read_at TIMESTAMPTZ,
  -- E njëjta përgjigje e së njëjtës kërkesë nuk krijon njoftim të dytë.
  UNIQUE (kerkesa_id, lloji)
);

CREATE INDEX IF NOT EXISTS njoftimet_marresi ON njoftimet (marresi_id, created_at DESC);

SELECT id, marresi_id, kerkesa_id, lloji, created_at, read_at FROM njoftimet ORDER BY id;
