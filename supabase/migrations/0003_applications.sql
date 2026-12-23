-- Applications can be "Reviewing", and carry several signed notes.
alter table join_submissions add column if not exists notes jsonb not null default '[]';
alter table join_submissions drop constraint if exists join_submissions_status_check;
alter table join_submissions add constraint join_submissions_status_check check (status in ('pending', 'reviewing', 'approved', 'rejected'));
