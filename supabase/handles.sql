-- Umbra: one handle for each account. Run this in the Supabase SQL Editor.
-- The primary key on "handle" is what stops a handle from being used twice.

create table if not exists public.handles (
  handle text primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint handles_format check (handle ~ '^[a-z0-9_]{3,24}$')
);

alter table public.handles enable row level security;

-- Anyone can read a handle, so the app can check if it is free.
drop policy if exists "handles read" on public.handles;
create policy "handles read" on public.handles for select using (true);

-- A signed-in user can claim one handle, and only for their own account.
drop policy if exists "handles insert own" on public.handles;
create policy "handles insert own" on public.handles for insert to authenticated
  with check (auth.uid() = user_id);

-- A user can change their own handle, but not take another user's row.
drop policy if exists "handles update own" on public.handles;
create policy "handles update own" on public.handles for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "handles delete own" on public.handles;
create policy "handles delete own" on public.handles for delete to authenticated
  using (auth.uid() = user_id);

grant select on public.handles to anon, authenticated;
grant insert, update, delete on public.handles to authenticated;
