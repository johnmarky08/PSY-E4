-- 0012 -- intentionally empty.
-- This migration used to rename the author of the temporary sample module
-- ("Introduction to Conditioning"). That placeholder is gone: seed.sql now holds
-- the 10 PSY E4 default modules. The file stays so databases that already
-- recorded migration 0012 (Supabase CLI history) keep matching this folder.
select 1;
