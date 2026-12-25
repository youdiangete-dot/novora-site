-- NOVORA Interactive Studio v2 — Stage 2 Additive Migration
-- Scope:
--   1. Upgrade legacy novora_credit_attempt to allow multi-unit grants (drop single-active-per-order unique index)
--      + atomic RPC public.novora_studio_reserve_legacy_credit.
--   2. Create repeatable multi-unit studio pack tables (novora_studio_pack_orders, novora_studio_pack_usages)
--      + atomic payment settlement, unit reservation, and idempotent unit settlement/refund RPCs.
--   3. Create persistent async sketch job queue table (novora_studio_sketch_jobs) with idempotency protection.
--
-- Non-destructive: preserves ALL existing customer rows, orders, grants, and legacy NewebPay tables.
-- Run inside Supabase SQL Editor (Dashboard -> SQL Editor -> Run).

begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

-- ---------------------------------------------------------------------------
-- 1. Legacy multi-unit credit consumption support (non-destructive)
-- ---------------------------------------------------------------------------
drop index if exists public.novora_credit_attempt_active_order;

create or replace function public.novora_studio_reserve_legacy_credit(
  p_member uuid,
  p_environment text,
  p_attempt_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rec record;
  v_active integer;
begin
  if p_member is null or p_attempt_id is null or p_environment not in ('production', 'sandbox') then
    return null;
  end if;

  for v_rec in
    select o.id as order_id, g.units as units
    from public.novora_credit_order o
    join public.novora_credit_grant g on g.order_id = o.id
    where o.member_id = p_member
      and o.environment = p_environment
      and g.units > 0
    order by o.created_at asc
    for update of o skip locked
  loop
    select count(*)::integer
    into v_active
    from public.novora_credit_attempt a
    where a.order_id = v_rec.order_id
      and a.state in ('reserved', 'used');

    if v_active < v_rec.units then
      insert into public.novora_credit_attempt (id, order_id, brief_id, state)
      values (p_attempt_id, v_rec.order_id, null, 'reserved')
      on conflict (id) do nothing;
      if found then
        return v_rec.order_id;
      end if;
    end if;
  end loop;

  return null;
end;
$$;

revoke all on function public.novora_studio_reserve_legacy_credit(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.novora_studio_reserve_legacy_credit(uuid, text, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Repeatable multi-unit Studio Pack orders & usage ledger
-- ---------------------------------------------------------------------------
create table if not exists public.novora_studio_pack_orders (
  order_id uuid primary key default gen_random_uuid(),
  member_id uuid not null,
  provider text not null check (provider in ('newebpay', 'stripe', 'paypal', 'manual_test')),
  environment text not null check (environment in ('production', 'sandbox')),
  sku text not null,
  currency text not null check (currency in ('TWD', 'USD')),
  amount_minor integer not null check (amount_minor > 0),
  units_granted integer not null check (units_granted > 0),
  units_used integer not null default 0 check (units_used >= 0 and units_used <= units_granted),
  units_reserved integer not null default 0 check (units_reserved >= 0 and units_used + units_reserved <= units_granted),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded')),
  merchant_order_ref text unique,
  provider_transaction_id text,
  locale text not null default 'zh-TW' check (locale in ('en', 'zh-TW')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create unique index if not exists novora_studio_pack_orders_tx_uidx
  on public.novora_studio_pack_orders (provider, environment, provider_transaction_id)
  where provider_transaction_id is not null;

create index if not exists novora_studio_pack_orders_member_idx
  on public.novora_studio_pack_orders (member_id, environment, status, created_at asc);

alter table public.novora_studio_pack_orders enable row level security;
revoke all on public.novora_studio_pack_orders from public, anon, authenticated;
grant select, insert, update on public.novora_studio_pack_orders to service_role;

create table if not exists public.novora_studio_pack_usages (
  usage_id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.novora_studio_pack_orders(order_id) on delete restrict,
  member_id uuid not null,
  job_id text,
  state text not null default 'reserved' check (state in ('reserved', 'used', 'returned')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create index if not exists novora_studio_pack_usages_order_idx
  on public.novora_studio_pack_usages (order_id, state);

alter table public.novora_studio_pack_usages enable row level security;
revoke all on public.novora_studio_pack_usages from public, anon, authenticated;
grant select, insert, update on public.novora_studio_pack_usages to service_role;

create or replace function public.novora_studio_pack_settle_payment(
  p_merchant_ref text,
  p_provider text,
  p_environment text,
  p_transaction_id text,
  p_amount_minor integer,
  p_currency text
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order public.novora_studio_pack_orders%rowtype;
  v_other_order uuid;
begin
  if p_merchant_ref is null or p_transaction_id is null or p_amount_minor is null then
    return 'rejected';
  end if;

  select *
  into v_order
  from public.novora_studio_pack_orders
  where merchant_order_ref = p_merchant_ref
  for update;

  if not found then
    return 'rejected';
  end if;

  if v_order.provider is distinct from p_provider
     or v_order.environment is distinct from p_environment
     or v_order.amount_minor is distinct from p_amount_minor
     or v_order.currency is distinct from p_currency then
    return 'rejected';
  end if;

  if v_order.status = 'paid' then
    if v_order.provider_transaction_id = p_transaction_id then
      return 'duplicate';
    end if;
    return 'conflict';
  end if;

  if v_order.status <> 'pending' then
    return 'conflict';
  end if;

  select order_id
  into v_other_order
  from public.novora_studio_pack_orders
  where provider = p_provider
    and environment = p_environment
    and provider_transaction_id = p_transaction_id
    and order_id <> v_order.order_id
  limit 1;

  if found then
    return 'conflict';
  end if;

  update public.novora_studio_pack_orders
  set status = 'paid',
      provider_transaction_id = p_transaction_id,
      paid_at = now()
  where order_id = v_order.order_id;

  return 'credited';
end;
$$;

revoke all on function public.novora_studio_pack_settle_payment(text, text, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.novora_studio_pack_settle_payment(text, text, text, text, integer, text) to service_role;

create or replace function public.novora_studio_pack_reserve_unit(
  p_member uuid,
  p_environment text,
  p_usage_id uuid,
  p_job_id text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order_id uuid;
begin
  if p_member is null or p_usage_id is null or p_environment not in ('production', 'sandbox') then
    return null;
  end if;

  select order_id
  into v_order_id
  from public.novora_studio_pack_orders
  where member_id = p_member
    and environment = p_environment
    and status = 'paid'
    and (units_used + units_reserved) < units_granted
  order by created_at asc
  limit 1
  for update skip locked;

  if not found then
    return null;
  end if;

  insert into public.novora_studio_pack_usages (usage_id, order_id, member_id, job_id, state)
  values (p_usage_id, v_order_id, p_member, p_job_id, 'reserved')
  on conflict (usage_id) do nothing;

  if not found then
    return null;
  end if;

  update public.novora_studio_pack_orders
  set units_reserved = units_reserved + 1
  where order_id = v_order_id;

  return v_order_id;
end;
$$;

revoke all on function public.novora_studio_pack_reserve_unit(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.novora_studio_pack_reserve_unit(uuid, text, uuid, text) to service_role;

create or replace function public.novora_studio_pack_settle_unit(
  p_usage_id uuid,
  p_next_state text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order_id uuid;
begin
  if p_usage_id is null or p_next_state not in ('used', 'returned') then
    return false;
  end if;

  select order_id
  into v_order_id
  from public.novora_studio_pack_usages
  where usage_id = p_usage_id
    and state = 'reserved'
  for update;

  if not found then
    return false;
  end if;

  perform 1
  from public.novora_studio_pack_orders
  where order_id = v_order_id
  for update;

  update public.novora_studio_pack_usages
  set state = p_next_state,
      settled_at = now()
  where usage_id = p_usage_id;

  if p_next_state = 'used' then
    update public.novora_studio_pack_orders
    set units_reserved = greatest(0, units_reserved - 1),
        units_used = units_used + 1
    where order_id = v_order_id;
  else
    update public.novora_studio_pack_orders
    set units_reserved = greatest(0, units_reserved - 1)
    where order_id = v_order_id;
  end if;

  return true;
end;
$$;

revoke all on function public.novora_studio_pack_settle_unit(uuid, text) from public, anon, authenticated;
grant execute on function public.novora_studio_pack_settle_unit(uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Persistent Async Sketch Job Queue
-- ---------------------------------------------------------------------------
create table if not exists public.novora_studio_sketch_jobs (
  job_id text primary key,
  member_id uuid not null,
  idempotency_key text not null,
  locale text not null check (locale in ('en', 'zh-TW')),
  status text not null check (status in ('queued', 'generating', 'qa', 'stamping', 'completed', 'failed')),
  stage_index integer not null default 0,
  reservation_kind text not null check (reservation_kind in ('free_refinement', 'daily_free', 'paid_credit', 'studio_pack')),
  reservation_json jsonb not null,
  request_payload_json jsonb not null,
  temp_ref_storage_path text,
  result_sketch_id text,
  result_asset_id uuid,
  result_payload_json jsonb,
  error_code text,
  error_message text,
  refunded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create unique index if not exists novora_studio_sketch_jobs_idem_uidx
  on public.novora_studio_sketch_jobs (member_id, idempotency_key)
  where status in ('queued', 'generating', 'qa', 'stamping', 'completed');

create index if not exists novora_studio_sketch_jobs_member_idx
  on public.novora_studio_sketch_jobs (member_id, created_at desc);

alter table public.novora_studio_sketch_jobs enable row level security;
revoke all on public.novora_studio_sketch_jobs from public, anon, authenticated;
grant select, insert, update, delete on public.novora_studio_sketch_jobs to service_role;

commit;

-- Verification query (safe read-only):
select
  to_regclass('public.novora_studio_pack_orders') as pack_orders,
  to_regclass('public.novora_studio_pack_usages') as pack_usages,
  to_regclass('public.novora_studio_sketch_jobs') as sketch_jobs,
  to_regprocedure('public.novora_studio_reserve_legacy_credit(uuid,text,uuid)') as reserve_legacy_fn,
  to_regprocedure('public.novora_studio_pack_settle_payment(text,text,text,text,integer,text)') as settle_payment_fn,
  to_regprocedure('public.novora_studio_pack_reserve_unit(uuid,text,uuid,text)') as reserve_unit_fn,
  to_regprocedure('public.novora_studio_pack_settle_unit(uuid,text)') as settle_unit_fn;
