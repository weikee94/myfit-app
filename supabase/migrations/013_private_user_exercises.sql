-- User-created exercises are private. Before this, `is_public` defaulted to true and the insert / update
-- policies only checked ownership, so any signed-in user could publish an exercise to everyone.
-- Built-in exercises (created_by IS NULL) stay public; they are written by migrations, which bypass RLS.
-- Safe to run more than once.

ALTER TABLE exercises ALTER COLUMN is_public SET DEFAULT false;

-- Take back anything a user has already published. To see those rows first:
--   SELECT id, name, created_by FROM exercises WHERE created_by IS NOT NULL AND is_public;
UPDATE exercises SET is_public = false WHERE created_by IS NOT NULL AND is_public;

DROP POLICY IF EXISTS "exercises: insert own" ON exercises;
CREATE POLICY "exercises: insert own" ON exercises
  FOR INSERT WITH CHECK (auth.uid() = created_by AND is_public = false);

DROP POLICY IF EXISTS "exercises: modify own" ON exercises;
CREATE POLICY "exercises: modify own" ON exercises
  FOR UPDATE
  USING      (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by AND is_public = false);
