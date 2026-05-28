-- ============================================================
-- Landmarks App — Initial Schema
-- Run this in Supabase SQL Editor (Dashboard > SQL Editor)
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. Private schema for security-definer functions
-- ────────────────────────────────────────────────────────────
create schema if not exists private;

-- ────────────────────────────────────────────────────────────
-- 2. Tables
-- ────────────────────────────────────────────────────────────

-- profiles: public social profile linked to auth.users
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text unique,
  bio         text,
  avatar_url  text,
  created_at  timestamptz default now() not null,
  updated_at  timestamptz default now() not null
);

-- posts: national park photo posts
create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  image_url   text not null,
  caption     text,
  park_name   text not null,
  latitude    double precision,
  longitude   double precision,
  created_at  timestamptz default now() not null,
  updated_at  timestamptz default now() not null
);

-- comments: threaded comments on posts
create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  parent_id   uuid references public.comments (id) on delete cascade,
  content     text not null,
  created_at  timestamptz default now() not null
);

-- likes: one like per user per post
create table public.likes (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz default now() not null,
  unique (post_id, user_id)
);

-- ────────────────────────────────────────────────────────────
-- 3. Indexes
-- ────────────────────────────────────────────────────────────
create index idx_posts_user_id     on public.posts (user_id);
create index idx_posts_created_at  on public.posts (created_at desc);
create index idx_comments_post_id  on public.comments (post_id);
create index idx_comments_parent   on public.comments (parent_id);
create index idx_likes_post_id     on public.likes (post_id);
create index idx_likes_user_id     on public.likes (user_id);

-- ────────────────────────────────────────────────────────────
-- 4. Trigger functions (private schema — not exposed via API)
-- ────────────────────────────────────────────────────────────

-- Auto-create a profile row when a new user signs up
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

-- Auto-update updated_at on row modification
create or replace function private.handle_updated_at()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ────────────────────────────────────────────────────────────
-- 5. Triggers
-- ────────────────────────────────────────────────────────────

-- Create profile on signup
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Auto-update updated_at columns
create trigger on_profiles_updated
  before update on public.profiles
  for each row execute function private.handle_updated_at();

create trigger on_posts_updated
  before update on public.posts
  for each row execute function private.handle_updated_at();

-- ────────────────────────────────────────────────────────────
-- 6. Enable RLS on all public tables
-- ────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.posts    enable row level security;
alter table public.comments enable row level security;
alter table public.likes    enable row level security;

-- ────────────────────────────────────────────────────────────
-- 7. RLS Policies — profiles
-- ────────────────────────────────────────────────────────────

-- Anyone can view profiles
create policy "Profiles are visible to everyone"
  on public.profiles for select
  to anon, authenticated
  using (true);

-- Owner can update their own profile
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ────────────────────────────────────────────────────────────
-- 8. RLS Policies — posts
-- ────────────────────────────────────────────────────────────

-- Anyone can view posts
create policy "Posts are visible to everyone"
  on public.posts for select
  to anon, authenticated
  using (true);

-- Authenticated users can create their own posts
create policy "Users can create their own posts"
  on public.posts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Owner can update their own posts
create policy "Users can update their own posts"
  on public.posts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Owner can delete their own posts
create policy "Users can delete their own posts"
  on public.posts for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ────────────────────────────────────────────────────────────
-- 9. RLS Policies — comments
-- ────────────────────────────────────────────────────────────

-- Anyone can view comments
create policy "Comments are visible to everyone"
  on public.comments for select
  to anon, authenticated
  using (true);

-- Authenticated users can create comments
create policy "Users can create comments"
  on public.comments for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Owner can update their own comments
create policy "Users can update their own comments"
  on public.comments for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Owner can delete their own comments
create policy "Users can delete their own comments"
  on public.comments for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ────────────────────────────────────────────────────────────
-- 10. RLS Policies — likes
-- ────────────────────────────────────────────────────────────

-- Anyone can view likes
create policy "Likes are visible to everyone"
  on public.likes for select
  to anon, authenticated
  using (true);

-- Authenticated users can like posts
create policy "Users can like posts"
  on public.likes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Users can remove their own like
create policy "Users can remove their own like"
  on public.likes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ────────────────────────────────────────────────────────────
-- 11. Storage buckets
-- ────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', true),
  ('post-images', 'post-images', true);

-- Storage policies — avatars
create policy "Anyone can view avatars"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

create policy "Users can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users can update their own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users can delete their own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- Storage policies — post-images
create policy "Anyone can view post images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'post-images');

create policy "Users can upload post images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'post-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users can update their own post images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'post-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users can delete their own post images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'post-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
