-- Submissions were readable with the site's public key, and readable, editable
-- and deletable by any signed-up account. The admin uses the service role and
-- the form asks /api/member-check, so none of this access is needed.
-- Run AFTER the code that adds /api/member-check is live.
drop policy if exists "Allow public email duplicate check" on public.member_submissions;
drop policy if exists "Anon can check duplicate email" on public.member_submissions;
drop policy if exists "Admin can read" on public.member_submissions;
drop policy if exists "Admin can update" on public.member_submissions;
drop policy if exists "Admin can delete" on public.member_submissions;
drop policy if exists "Admin can delete photos" on storage.objects;

-- The test database used its own name for the open read.
drop policy if exists anon_read_submissions on public.member_submissions;
