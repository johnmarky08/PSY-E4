-- 0012 -- intentionally empty.
-- This migration used to rename the author of the temporary sample module
-- ("Introduction to Conditioning"). That placeholder is gone: seed.sql now holds
-- the 10 PSY E4 default modules. The file stays so databases that already
-- recorded migration 0012 (Supabase CLI history) keep matching this folder.
-- A no-op that returns no rows (a bare `select 1` made the SQL Editor show "?column? 1").
do $$ begin null; end $$;
