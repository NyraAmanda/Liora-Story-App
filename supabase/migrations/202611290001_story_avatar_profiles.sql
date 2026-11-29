-- Profiles are accessed only by the avatar-profiles Edge Function after it
-- validates the existing StoryApp session. The browser never supplies ownership.
create table if not exists public.story_avatar_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_email text not null check (owner_email = lower(btrim(owner_email))),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 4000),
  personality text not null default '' check (char_length(personality) <= 2000),
  base_style text not null default '' check (char_length(base_style) <= 10000),
  colors text not null default '' check (char_length(colors) <= 600),
  image_style text not null default '' check (char_length(image_style) <= 200),
  font text not null default '' check (char_length(font) <= 1000),
  preview text not null default '' check (octet_length(preview) <= 150000),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz
);
create index if not exists story_avatar_profiles_owner_idx
  on public.story_avatar_profiles (owner_email, updated_at desc) where deleted_at is null;
alter table public.story_avatar_profiles enable row level security;
revoke all on public.story_avatar_profiles from public, anon, authenticated;
grant select, insert, update on public.story_avatar_profiles to service_role;
-- Intentionally no browser-accessible RLS policies. No public image bucket.
create or replace function public.story_avatar_profiles_timestamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;
revoke all on function public.story_avatar_profiles_timestamp() from public, anon, authenticated;
create or replace trigger story_avatar_profiles_timestamp before update on public.story_avatar_profiles
for each row execute function public.story_avatar_profiles_timestamp();
