-- One current announcement, editable only through the admin-authorized function.
create table if not exists public.story_app_news (
 id smallint primary key default 1 check (id = 1),
 title text not null check (char_length(title) between 1 and 160),
 body text not null check (char_length(body) between 1 and 6000),
 link_url text not null default '' check (char_length(link_url) <= 2048),
 link_label text not null default '' check (char_length(link_label) <= 80),
 published boolean not null default true,
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.story_app_news enable row level security;
revoke all on public.story_app_news from public, anon, authenticated;
grant select, insert, update on public.story_app_news to service_role;
create or replace function public.story_app_news_timestamp()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = clock_timestamp(); return new; end;
$$;
revoke all on function public.story_app_news_timestamp() from public, anon, authenticated;
create or replace trigger story_app_news_timestamp before update on public.story_app_news
for each row execute function public.story_app_news_timestamp();
