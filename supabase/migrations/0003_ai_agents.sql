-- Bravio panel: the AI section. Agents that answer a business's customers by phone, SMS and email, and
-- every conversation they had. Run once in the Supabase SQL editor, before deploying the code that uses
-- it. Safe to re-run. Touches nothing outside the fgc_ tables.

-- 1. Which sections a client sees. Everyone so far is a social media client.
alter table public.fgc_businesses add column if not exists has_social boolean not null default true;
alter table public.fgc_businesses add column if not exists has_ai     boolean not null default false;

-- 2. Agents. external_id is the agent's id at the provider (VAPI assistant id, ElevenLabs agent id) or a
--    name we choose for an n8n workflow: it is how the webhook finds the agent, and so the business.
create table if not exists public.fgc_ai_agents (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.fgc_businesses (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 200),
  channel     text not null check (channel in ('voice', 'sms', 'email')),
  external_id text not null unique check (length(external_id) between 1 and 200),
  purpose     text not null default '' check (length(purpose) <= 1000),
  -- Set by hand. Only a note for the panel: it doesn't stop the agent at the provider.
  paused_at   timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists fgc_ai_agents_business_idx on public.fgc_ai_agents (business_id);

-- 3. Conversations: one call, one SMS thread or one email thread. messages is
--    [{ "role": "agent" | "customer", "text": "...", "at": iso | null, "sec": number | null }].
--    outcome is free text on purpose: agents use their own words, and a new one must not lose the row.
create table if not exists public.fgc_ai_conversations (
  id               uuid primary key default gen_random_uuid(),
  agent_id         uuid not null references public.fgc_ai_agents (id) on delete cascade,
  business_id      uuid not null references public.fgc_businesses (id) on delete cascade,
  external_id      text not null check (length(external_id) between 1 and 200),
  channel          text not null check (channel in ('voice', 'sms', 'email')),
  direction        text check (direction in ('inbound', 'outbound')),
  started_at       timestamptz not null,
  duration_seconds integer check (duration_seconds >= 0),
  customer_name    text,
  customer_contact text,
  subject          text,
  summary          text,
  outcome          text check (length(outcome) <= 64),
  appointment_date date,
  appointment_time text check (appointment_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  -- Why a person has to step in, or null. handled_at: someone did.
  needs_reason     text check (needs_reason in ('transfer_failed', 'missed_booking', 'callback', 'asked')),
  handled_at       timestamptz,
  handled_by_name  text not null default '',
  messages         jsonb not null default '[]'::jsonb check (jsonb_typeof(messages) = 'array'),
  message_count    integer not null default 0,
  -- Never sent to the browser: /api/ai/recording/[id] checks the viewer first.
  recording_url    text,
  provider         text not null check (provider in ('vapi', 'elevenlabs', 'other')),
  created_at       timestamptz not null default now(),
  unique (agent_id, external_id)
);

create index if not exists fgc_ai_conversations_business_idx on public.fgc_ai_conversations (business_id, started_at desc);
create index if not exists fgc_ai_conversations_started_idx on public.fgc_ai_conversations (started_at desc);
create index if not exists fgc_ai_conversations_open_idx on public.fgc_ai_conversations (business_id) where needs_reason is not null and handled_at is null;

-- 4. Server only, like every fgc_ table: RLS on, no policies.
alter table public.fgc_ai_agents        enable row level security;
alter table public.fgc_ai_conversations enable row level security;
revoke all on public.fgc_ai_agents, public.fgc_ai_conversations from anon, authenticated;

-- Let the API see the new tables and columns right away.
notify pgrst, 'reload schema';
