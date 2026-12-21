-- Umbra: the profiles table and its security rules.
-- Run this one time in the Supabase SQL Editor (Dashboard → SQL Editor).
--
-- Why: the app saves your display name in two places. The account
-- metadata always works. The public profiles table needs this file,
-- because Supabase blocks writes to it by default (Row Level Security).
-- After you run this file, the name also lands in the profiles table.

-- 1. The columns the app writes.
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists updated_at timestamptz default now();

-- 2. Table access for signed-in users. Without a GRANT, Postgres says
--    "permission denied for table profiles" (the app saw a 401).
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;

-- 3. Row Level Security: a user reads and writes only their own row.
--    Every signed-in user may also read names, so a post can show an
--    owner name.
alter table public.profiles enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 4. Check it worked. This must list the three policies above.
select policyname, cmd from pg_policies where tablename = 'profiles';

-- The app stops writing to this table for one day after a refused write,
-- so the browser console stays clean. Clear that pause in the app:
-- Settings → Account → Edit → Save, or run this in the browser console:
--   localStorage.removeItem("umbra.mobile.profilesBlocked");
