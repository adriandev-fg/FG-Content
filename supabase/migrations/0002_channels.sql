-- Bravio panel: follower counts of each business's social profiles (the Profiles tab).
-- Run once in the Supabase SQL editor. Safe to re-run. Touches nothing outside the two new fgc_ tables.
-- "Channel" in code and tables, because fgc_profiles already means the app's users.

-- 1. The profiles we follow. followers is the latest known count (counted_on), kept here so a list
--    doesn't have to read the history. views and likes are for later: the app only counts followers now.
create table if not exists public.fgc_channels (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.fgc_businesses (id) on delete cascade,
  network     text not null check (network in ('youtube', 'tiktok', 'instagram', 'facebook')),
  handle      text not null check (length(handle) between 1 and 200),
  url         text not null check (length(url) <= 1000),
  followers   bigint check (followers >= 0),
  views       bigint check (views >= 0),
  likes       bigint check (likes >= 0),
  counted_on  date,
  -- The last automatic check, and why it failed (null when it worked).
  checked_at  timestamptz,
  last_error  text check (length(last_error) <= 100),
  created_at  timestamptz not null default now(),
  unique (business_id, network, handle)
);

-- 2. One row per profile and day: the history behind the charts.
create table if not exists public.fgc_channel_stats (
  channel_id uuid not null references public.fgc_channels (id) on delete cascade,
  day        date not null,
  followers  bigint check (followers >= 0),
  views      bigint check (views >= 0),
  likes      bigint check (likes >= 0),
  source     text not null default 'auto' check (source in ('auto', 'manual')),
  primary key (channel_id, day)
);

create index if not exists fgc_channel_stats_day_idx on public.fgc_channel_stats (day);

-- 3. Server only, like every fgc_ table: RLS on, no policies.
alter table public.fgc_channels      enable row level security;
alter table public.fgc_channel_stats enable row level security;
revoke all on public.fgc_channels, public.fgc_channel_stats from anon, authenticated;
