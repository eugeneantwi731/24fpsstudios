-- Asking someone to change the profile they sent.
alter table member_submissions add column if not exists edit_token text;
alter table member_submissions add column if not exists asked_at timestamptz;
alter table member_submissions add column if not exists prev jsonb;
