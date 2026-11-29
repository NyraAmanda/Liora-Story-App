-- The transaction lock enforces the cap even when two devices create a profile
-- at the same time. Removed profiles do not consume a slot.
create or replace function public.story_avatar_profiles_limit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.deleted_at is null then
    perform pg_advisory_xact_lock(hashtextextended('story-avatar-profiles:' || new.owner_email, 0));
    if (select count(*) from public.story_avatar_profiles
        where owner_email = new.owner_email and deleted_at is null and id <> new.id) >= 3 then
      raise exception using errcode = 'P0001', message = 'STORY_AVATAR_PROFILE_LIMIT';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.story_avatar_profiles_limit() from public, anon, authenticated;
create or replace trigger story_avatar_profiles_limit
before insert or update of owner_email, deleted_at on public.story_avatar_profiles
for each row execute function public.story_avatar_profiles_limit();
