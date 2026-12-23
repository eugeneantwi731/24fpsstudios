-- Sections saved as whole lists. Only the server (service role) can read or write.
create table if not exists admin_store (
  key text primary key,
  data jsonb not null,
  version int not null default 1,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table admin_store enable row level security;
