-- The live database's structure as read on 2026-12-23, for building test copies.
-- Never run this on the live project. Left out: keepalive_log and its function,
-- and Supabase's own rls_auto_enable trigger.

create function public.set_blog_posts_updated_at() returns trigger language plpgsql as $f$ begin new.updated_at = now(); return new; end; $f$;
create function public.set_members_updated_at() returns trigger language plpgsql as $f$ begin new.updated_at = now(); return new; end; $f$;

create table public.admin_sessions (id uuid default gen_random_uuid() primary key, admin_id uuid not null, token text not null unique, expires_at timestamptz not null, created_at timestamptz default now());
create table public.admin_users (id uuid default gen_random_uuid() primary key, username text not null unique, password_hash text not null, role text default 'admin' not null constraint admin_users_role_check check (role in ('admin','editor')), created_at timestamptz default now(), created_by uuid);
create table public.blog_posts (id uuid default gen_random_uuid() primary key, slug text not null unique, title text not null, excerpt text, content_html text default '' not null, cover_image_url text, category text default 'general' not null, tags text[] default '{}' not null, status text default 'draft' not null check (status in ('draft','published')), featured boolean default false not null, read_minutes integer, author_id uuid, author_name text, author_avatar_url text, published_at timestamptz, created_at timestamptz default now() not null, updated_at timestamptz default now() not null);
create table public.join_submissions (id uuid default gen_random_uuid() primary key, full_name text not null, email text not null, phone text not null, status_type text not null check (status_type in ('student','alumni','non-student')), program text, why_join text not null, heard_about text not null check (heard_about in ('word-of-mouth','poster','social-media','friend-referral','other')), skills jsonb default '[]' not null, experience text not null check (experience in ('beginner','some-experience','experienced')), portfolio text, consent boolean default false not null, status text default 'pending' not null check (status in ('pending','approved','rejected')), admin_notes text, reviewed_by text, reviewed_at timestamptz, created_at timestamptz default now() not null, student_program text, student_year text);
create table public.join_submission_emails (id uuid default gen_random_uuid() primary key, submission_id uuid not null references public.join_submissions (id) on delete cascade, sent_by text not null, to_email text not null, subject text not null, body text not null, status text default 'sent' not null check (status in ('sent','failed')), error_message text, created_at timestamptz default now() not null);
create table public.member_submissions (id uuid default gen_random_uuid() primary key, created_at timestamptz default timezone('utc', now()), name text not null, nickname text, initials text not null, category text not null check (category in ('faculty','alumni','student')), program text, role text not null, expertise text[] not null, bio text not null, email text not null, portfolio text not null, socials jsonb default '{}', photo_url text, status text default 'pending' not null check (status in ('pending','approved','rejected')), admin_notes text, reviewed_by text, reviewed_at timestamptz, edit_log jsonb default '[]', trashed_by text, trashed_at timestamptz);
create table public.members (id uuid default gen_random_uuid() primary key, submission_id uuid references public.member_submissions (id) on delete set null, slug text not null unique, name text not null, nickname text, initials text, category text not null check (category in ('faculty','alumni','student')), program text, role text not null, expertise jsonb default '[]' not null, bio text, email text, portfolio text, socials jsonb default '{}' not null, photo_url text, published boolean default true not null, published_by text, published_at timestamptz default now() not null, unpublished_by text, unpublished_at timestamptz, created_at timestamptz default now() not null, updated_at timestamptz default now() not null);

alter table public.admin_sessions add constraint admin_sessions_admin_id_fkey foreign key (admin_id) references public.admin_users (id) on delete cascade;
alter table public.admin_users add constraint admin_users_created_by_fkey foreign key (created_by) references public.admin_users (id);
alter table public.blog_posts add constraint blog_posts_author_id_fkey foreign key (author_id) references public.admin_users (id) on delete set null;

create trigger members_set_updated_at before update on public.members for each row execute function public.set_members_updated_at();
create trigger trg_blog_posts_updated_at before update on public.blog_posts for each row execute function public.set_blog_posts_updated_at();

alter table public.admin_sessions enable row level security;
alter table public.admin_users enable row level security;
alter table public.blog_posts enable row level security;
alter table public.join_submission_emails enable row level security;
alter table public.join_submissions enable row level security;
alter table public.member_submissions enable row level security;
alter table public.members enable row level security;

-- Policies, with the duplicates the live project has left out.
create policy "Admin can read" on public.member_submissions for select to authenticated using (true);
create policy "Admin can update" on public.member_submissions for update to authenticated using (true);
create policy "Admin can delete" on public.member_submissions for delete to authenticated using (true);
create policy "Allow public email duplicate check" on public.member_submissions for select to anon using (true);
create policy "Allow public inserts" on public.member_submissions for insert to anon with check (true);
create policy "Public can read published members" on public.members for select using (published = true);
create policy "Public can read published posts" on public.blog_posts for select to anon using (status = 'published');

insert into storage.buckets (id, name, public) values ('blog-images', 'blog-images', true), ('member-photos', 'member-photos', true) on conflict do nothing;
create policy "Anyone can upload photo" on storage.objects for insert to anon with check (bucket_id = 'member-photos');
create policy "Anyone can view photos" on storage.objects for select to anon using (bucket_id = 'member-photos');
create policy "Admin can delete photos" on storage.objects for delete to authenticated using (bucket_id = 'member-photos');
create policy "Public can view blog images" on storage.objects for select using (bucket_id = 'blog-images');
