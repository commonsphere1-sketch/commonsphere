-- What is happening in each country and US state, and between them, from
-- official feeds, refreshed every hour by the refresh-data Edge Function
-- (job "events"): disasters (GDACS), significant earthquakes (USGS), US
-- travel advisories (State Department), US health notices for travellers
-- (CDC), UK travel advice updates (FCDO), and US presidential documents
-- (Federal Register).
--
-- Only what the publisher says: its title, a line of its own words where it
-- gives one, its level, when, and the link to it. places holds "c:<ISO2>" for
-- a country and "s:<postal code>" for a state, as news_items does; an event
-- naming more than one place is about their relations. Public read, no
-- client writes.
create table public.place_events (
  -- "<source>:<its own id>", so a refresh updates rather than duplicates.
  id text primary key check (char_length(id) between 1 and 200),
  kind text not null check (char_length(kind) between 1 and 60),
  title text not null check (char_length(title) between 1 and 400),
  summary text check (char_length(summary) <= 600),
  level text check (char_length(level) <= 40),
  happened_at timestamptz not null,
  places text[] not null check (cardinality(places) between 1 and 30),
  source text not null check (source in ('gdacs', 'usgs', 'state-dept', 'cdc', 'fcdo', 'federal-register')),
  source_url text not null check (source_url ~ '^https://' and char_length(source_url) <= 600),
  fetched_at timestamptz not null default now()
);
comment on table public.place_events is
  'Events from official feeds (disasters, earthquakes, travel advisories, health notices, presidential documents), tagged with the countries and US states they concern. Refreshed by the refresh-data Edge Function.';
create index place_events_places_idx on public.place_events using gin (places);
create index place_events_happened_idx on public.place_events (happened_at desc);

alter table public.place_events enable row level security;
revoke all on public.place_events from anon, authenticated;
grant select on public.place_events to anon, authenticated;
create policy "Events are public"
  on public.place_events for select to anon, authenticated using (true);

-- The events job is logged like the others.
alter table public.data_refresh_runs drop constraint data_refresh_runs_job_check;
alter table public.data_refresh_runs add constraint data_refresh_runs_job_check
  check (job in ('wb', 'bls', 'governors', 'elections', 'bea', 'news', 'events'));

-- Every hour, at 41 minutes past: the feeds change by the hour at most, and
-- the other jobs run on the quarter hours.
select cron.schedule(
  'refresh-events',
  '41 * * * *',
  $$select private.invoke_data_refresh(array['events'])$$
);
