-- Stage 1 of the admin rebuild. Adds only; the old admin keeps working.
-- Promoting the owner to main_admin belongs to the swap, not here.

alter table admin_users
  add column if not exists name text,
  add column if not exists email text,
  add column if not exists photo_url text,
  add column if not exists role_line text,
  add column if not exists notify_apps boolean not null default true,
  add column if not exists notify_messages boolean not null default true,
  add column if not exists notify_profiles boolean not null default true,
  add column if not exists notify_when text not null default 'now' check (notify_when in ('now', 'daily')),
  add column if not exists must_change_password boolean not null default false,
  add column if not exists session_version integer not null default 1,
  add column if not exists last_sign_in timestamptz,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists updated_by uuid;

create unique index if not exists admin_users_email_key on admin_users (lower(email));

-- The old admin treated a missing role as admin.
update admin_users set role = 'admin' where role is null;
alter table admin_users alter column role set not null;

-- Removing a person must not be blocked by the people they added.
alter table admin_users drop constraint if exists admin_users_created_by_fkey;
alter table admin_users add constraint admin_users_created_by_fkey foreign key (created_by) references admin_users (id) on delete set null;

alter table admin_users drop constraint if exists admin_users_role_check;
alter table admin_users add constraint admin_users_role_check check (role in ('main_admin', 'admin', 'editor'));
create unique index if not exists admin_users_one_main on admin_users (role) where role = 'main_admin';

create table account_tokens (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references admin_users (id) on delete cascade,
  kind text not null check (kind in ('invite', 'reset')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- user_id has no foreign key: history outlives the people in it.
create table history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  user_name text,
  section text not null,
  item_type text not null,
  item_id text not null,
  summary text not null,
  diff jsonb not null default '[]',
  undoable boolean not null default true,
  no_undo_reason text,
  undid uuid,
  undone_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index history_item on history (item_type, item_id, created_at);
create index history_recent on history (created_at desc);

alter table account_tokens enable row level security;
alter table history enable row level security;
