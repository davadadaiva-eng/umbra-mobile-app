-- Umbra: one setup file for users.
-- Run this in Supabase Dashboard -> SQL Editor -> New query -> Run.
-- It is safe to run more than once.

-- 1. Profiles table (if it does not exist yet)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  handle text,
  created_at timestamptz not null default now(),
  updated_at timestamptz default now()
);

-- 2. Columns the app uses
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists handle text;
alter table public.profiles add column if not exists updated_at timestamptz default now();
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles add column if not exists status text not null default 'ok';
alter table public.profiles add column if not exists strikes int not null default 0;
alter table public.profiles add column if not exists warnings int not null default 0;
alter table public.profiles add column if not exists ban_until timestamptz;
alter table public.profiles add column if not exists limited_until timestamptz;
create unique index if not exists profiles_handle_unique on public.profiles (lower(handle)) where handle is not null and handle <> '';

-- 3. Valid roles and statuses
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user','moderator','admin'));
alter table public.profiles drop constraint if exists profiles_status_check;
alter table public.profiles add constraint profiles_status_check check (status in ('ok','warned','limited','struck','banned_temp','banned'));

-- 4. Handles table: one handle per user
create table if not exists public.handles (
  handle text primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint handles_format check (handle ~ '^[a-z0-9_]{3,24}$')
);

-- 5. Access rights
grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant select on public.handles to anon, authenticated;
grant insert, update, delete on public.handles to authenticated;

-- 6. Security rules (Row Level Security)
alter table public.profiles enable row level security;
alter table public.handles enable row level security;

-- Profiles: read all names, write only your own row, never change your own role
drop policy if exists "profiles read own" on public.profiles;
drop policy if exists "profiles read all" on public.profiles;
create policy "profiles read all" on public.profiles for select using (true);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles admin read" on public.profiles;
create policy "profiles admin read" on public.profiles for select using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','moderator'))
);

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','moderator'))
);

-- Handles: anyone can check if a handle is free, only the owner can change it
drop policy if exists "handles read" on public.handles;
create policy "handles read" on public.handles for select using (true);

drop policy if exists "handles insert own" on public.handles;
create policy "handles insert own" on public.handles for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "handles update own" on public.handles;
create policy "handles update own" on public.handles for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "handles delete own" on public.handles;
create policy "handles delete own" on public.handles for delete to authenticated
  using (auth.uid() = user_id);

-- 7. Check: must list profiles and handles policies
select tablename, policyname, cmd from pg_policies where tablename in ('profiles','handles') order by tablename, policyname;

-- HOW TO MAKE YOURSELF ADMIN (replace the email):
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
