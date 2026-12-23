-- Deleted profiles are kept for 30 days and can be restored.
alter table members add column if not exists deleted_at timestamptz;
alter table members add column if not exists was_published boolean;
