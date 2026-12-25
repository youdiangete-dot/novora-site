-- Additive-only migration for NOVORA Interactive Studio v2.
-- Reuses existing auth.users, novora_member_daily_sketch, and private bucket novora-ai-sketches.
-- Does NOT modify or drop any existing table, policy, or row.
begin;

create table if not exists public.novora_studio_sketches (
  sketch_id text primary key,
  root_sketch_id text not null,
  member_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid not null unique,
  storage_path text not null,
  title text not null,
  locale text not null check (locale in ('en', 'zh-TW')),
  brief_json jsonb not null default '{}'::jsonb,
  detail_notes_json jsonb,
  used_free_today boolean not null default false,
  is_free_refinement boolean not null default false,
  free_refinements_total integer not null default 3 check (free_refinements_total >= 0),
  free_refinements_used integer not null default 0 check (free_refinements_used >= 0),
  parent_asset_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists novora_studio_sketches_member_idx
  on public.novora_studio_sketches(member_id, created_at desc);
create index if not exists novora_studio_sketches_asset_idx
  on public.novora_studio_sketches(member_id, asset_id);
alter table public.novora_studio_sketches enable row level security;
revoke all on public.novora_studio_sketches from public, anon, authenticated;
grant select, insert, update on public.novora_studio_sketches to service_role;

create table if not exists public.novora_studio_inquiries (
  inquiry_id text primary key,
  member_id uuid references auth.users(id) on delete set null,
  sketch_id text,
  asset_id uuid,
  title text not null,
  brief_summary text,
  client_name text,
  client_email text not null,
  message text not null,
  locale text not null check (locale in ('en', 'zh-TW')),
  studio_email text not null,
  email_status text not null check (email_status in ('sent', 'local_recorded')),
  resend_message_id text,
  created_at timestamptz not null default now()
);
create index if not exists novora_studio_inquiries_member_idx
  on public.novora_studio_inquiries(member_id, created_at desc);
alter table public.novora_studio_inquiries enable row level security;
revoke all on public.novora_studio_inquiries from public, anon, authenticated;
grant select, insert, update on public.novora_studio_inquiries to service_role;

create table if not exists public.novora_studio_shares (
  share_id text primary key,
  owner_member_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid not null,
  storage_path text not null,
  title text not null,
  story_note text,
  locale text not null check (locale in ('en', 'zh-TW')),
  show_pricing boolean not null default false check (show_pricing = false),
  created_at timestamptz not null default now()
);
create index if not exists novora_studio_shares_owner_idx
  on public.novora_studio_shares(owner_member_id, created_at desc);
alter table public.novora_studio_shares enable row level security;
revoke all on public.novora_studio_shares from public, anon, authenticated;
grant select, insert, update on public.novora_studio_shares to service_role;

create table if not exists public.novora_studio_share_votes (
  id uuid primary key default gen_random_uuid(),
  share_id text not null references public.novora_studio_shares(share_id) on delete cascade,
  voter_name text not null,
  verdict text not null check (verdict in ('love', 'tweak', 'question')),
  comment text,
  created_at timestamptz not null default now()
);
create index if not exists novora_studio_share_votes_share_idx
  on public.novora_studio_share_votes(share_id, created_at desc);
alter table public.novora_studio_share_votes enable row level security;
revoke all on public.novora_studio_share_votes from public, anon, authenticated;
grant select, insert on public.novora_studio_share_votes to service_role;

commit;
