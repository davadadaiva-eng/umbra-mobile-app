-- Umbra community: posts, comments, likes, saved posts.
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe to run more than once.

-- Posts
create table if not exists public.posts (
  id text primary key,
  author_id uuid references auth.users (id) on delete set null,
  author text not null default 'Umbra user',
  text text not null default '',
  type text not null default 'update',
  link text not null default '',
  tags text[] not null default '{}',
  audience text not null default 'everyone',
  image text not null default '',
  video text not null default '',
  boosted boolean not null default false,
  boost jsonb,
  pinned boolean not null default false,
  views int not null default 0,
  at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.posts add column if not exists author_id uuid references auth.users (id) on delete set null;
alter table public.posts add column if not exists author text not null default 'Umbra user';
alter table public.posts add column if not exists text text not null default '';
alter table public.posts add column if not exists type text not null default 'update';
alter table public.posts add column if not exists link text not null default '';
alter table public.posts add column if not exists tags text[] not null default '{}';
alter table public.posts add column if not exists audience text not null default 'everyone';
alter table public.posts add column if not exists image text not null default '';
alter table public.posts add column if not exists video text not null default '';
alter table public.posts add column if not exists boosted boolean not null default false;
alter table public.posts add column if not exists boost jsonb;
alter table public.posts add column if not exists pinned boolean not null default false;
alter table public.posts add column if not exists views int not null default 0;
alter table public.posts add column if not exists at timestamptz not null default now();

-- Comments
create table if not exists public.comments (
  id text primary key,
  post_id text not null references public.posts (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  author text not null default 'Umbra user',
  body text not null default '',
  parent_id text,
  at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.comments add column if not exists author_id uuid references auth.users (id) on delete set null;
alter table public.comments add column if not exists author text not null default 'Umbra user';
alter table public.comments add column if not exists body text not null default '';
alter table public.comments add column if not exists parent_id text;
alter table public.comments add column if not exists at timestamptz not null default now();

-- Likes (one row per user per post)
create table if not exists public.post_likes (
  post_id text not null references public.posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- Saved posts (one row per user per post)
create table if not exists public.saved_posts (
  post_id text not null references public.posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- Indexes
create index if not exists posts_at_idx on public.posts (at desc);
create index if not exists comments_post_idx on public.comments (post_id, at);
create index if not exists post_likes_post_idx on public.post_likes (post_id);
create index if not exists saved_posts_user_idx on public.saved_posts (user_id);

-- Access rights
grant usage on schema public to anon, authenticated;
grant select on public.posts, public.comments, public.post_likes, public.saved_posts to anon, authenticated;
grant insert, update, delete on public.posts, public.comments, public.post_likes, public.saved_posts to authenticated;

-- RLS
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.saved_posts enable row level security;

-- Posts: anyone can read; only owner can write/delete
drop policy if exists "posts read all" on public.posts;
create policy "posts read all" on public.posts for select using (true);
drop policy if exists "posts insert own" on public.posts;
create policy "posts insert own" on public.posts for insert to authenticated with check (auth.uid() = author_id or author_id is null);
drop policy if exists "posts update own" on public.posts;
create policy "posts update own" on public.posts for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
drop policy if exists "posts delete own" on public.posts;
create policy "posts delete own" on public.posts for delete to authenticated using (auth.uid() = author_id);

-- Comments: anyone can read; only owner can write/delete
drop policy if exists "comments read all" on public.comments;
create policy "comments read all" on public.comments for select using (true);
drop policy if exists "comments insert own" on public.comments;
create policy "comments insert own" on public.comments for insert to authenticated with check (auth.uid() = author_id or author_id is null);
drop policy if exists "comments delete own" on public.comments;
create policy "comments delete own" on public.comments for delete to authenticated using (auth.uid() = author_id);

-- Likes: anyone can read counts; users manage their own likes
drop policy if exists "likes read all" on public.post_likes;
create policy "likes read all" on public.post_likes for select using (true);
drop policy if exists "likes insert own" on public.post_likes;
create policy "likes insert own" on public.post_likes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "likes delete own" on public.post_likes;
create policy "likes delete own" on public.post_likes for delete to authenticated using (auth.uid() = user_id);

-- Saved posts: only owner can see/manage their saved posts
drop policy if exists "saved read own" on public.saved_posts;
create policy "saved read own" on public.saved_posts for select to authenticated using (auth.uid() = user_id);
drop policy if exists "saved insert own" on public.saved_posts;
create policy "saved insert own" on public.saved_posts for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "saved delete own" on public.saved_posts;
create policy "saved delete own" on public.saved_posts for delete to authenticated using (auth.uid() = user_id);
