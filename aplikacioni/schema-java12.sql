-- Java 12: të dhëna fiktive për provat e pranimit të sigurt. Ekzekuto pas Javës 11.
-- Skema e tabelave nuk ndryshon: pranimi mbrohet në server (src/lib/kerkesat.ts).

-- Mbrojtja e fundit kundër vendeve negative (ekziston që nga schema.sql; shtohet nëse mungon).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'udhetimet_vende_check') THEN
    ALTER TABLE udhetimet ADD CONSTRAINT udhetimet_vende_check CHECK (vende >= 0);
  END IF;
END $$;

-- Udhëtarja e dytë fiktive për Rastin 3 (vetëm në databazën e laboratorit).
INSERT INTO profilet (github_id, emri, roli) VALUES ('1000000003', 'Lira (provë)', 'udhetar')
ON CONFLICT (github_id) DO NOTHING;

-- Udhëtim fiktiv me 1 vend për garën e vendit të fundit.
-- Para ekzekutimit zëvendëso SHENO_ID_TENDE me ID-në tënde GitHub nga paneli.
INSERT INTO udhetimet (id, nisja, destinacioni, ora, vendtakimi, vende, shofer_id)
SELECT '5', 'Ferizaj', 'AAB', '14:00', 'Te stacioni kryesor', 1, github_id
FROM profilet WHERE github_id = 'SHENO_ID_TENDE'
ON CONFLICT (id) DO NOTHING;

SELECT id, nisja, ora, vende, shofer_id FROM udhetimet ORDER BY id;
