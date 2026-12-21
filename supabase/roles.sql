-- Roles and moderation status for Umbra users.
-- Run this once in the Supabase SQL editor.

alter table public.profiles
  add column if not exists role text not null default 'user',
  add column if not exists status text not null default 'ok',
  add column if not exists strikes int not null default 0,
  add column if not exists warnings int not null default 0,
  add column if not exists ban_until timestamptz,
  add column if not exists limited_until timestamptz;

-- Only known roles and statuses.
alter table public.profiles
  drop constraint if exists profiles_role_check,
  add constraint profiles_role_check check (role in ('user','moderator','admin'));

alter table public.profiles
  drop constraint if exists profiles_status_check,
  add constraint profiles_status_check check (status in ('ok','warned','limited','struck','banned_temp','banned'));

-- Everyone can read their own profile row (already true in most setups).
-- Admins and moderators can read and update any profile.
drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles admin read" on public.profiles;
create policy "profiles admin read" on public.profiles
  for select using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','moderator'))
  );

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','moderator'))
  );

grant select, update on public.profiles to authenticated;