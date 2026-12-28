-- NOVORA Studio-Approved On-Site CAD Orders & Payment Attempts (Batch 1)
-- Supports full 6-stage pipeline with NewebPay retry attempts, atomic settlement,
-- anomaly logging, and email-verified order claiming.

begin;

create table if not exists public.novora_cad_orders (
  order_id uuid primary key default gen_random_uuid(),
  order_ref text not null unique,
  inquiry_id text unique,
  cad_receipt text not null,
  member_id uuid references auth.users(id) on delete set null,
  client_email text not null,
  client_name text,
  sketch_id text,
  asset_id uuid,
  title text not null,
  locale text not null check (locale in ('en', 'zh-TW')),
  currency text not null check (currency in ('TWD', 'USD')),
  cad_amount_minor integer not null check (cad_amount_minor >= 100 and cad_amount_minor <= 5000000),
  cad_spec jsonb not null,
  handoff_text text not null,
  status text not null default 'submitted' check (
    status in (
      'submitted',
      'needs_revision',
      'approved_awaiting_payment',
      'cad_paid_in_progress',
      'cad_preview_ready',
      'production_in_progress',
      'completed',
      'cancelled',
      'refunded'
    )
  ),
  studio_note text,
  stage2_stone_dims text,
  stage2_metal_weight_g text,
  stage2_total_quote_minor integer check (stage2_total_quote_minor is null or stage2_total_quote_minor >= 0),
  client_cad_confirmed_at timestamptz,
  provider text,
  paid_provider_ref text,
  provider_transaction_id text,
  approved_at timestamptz,
  paid_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists novora_cad_orders_member_idx
  on public.novora_cad_orders(member_id, created_at desc);

create index if not exists novora_cad_orders_email_idx
  on public.novora_cad_orders(lower(client_email), created_at desc);

create index if not exists novora_cad_orders_status_idx
  on public.novora_cad_orders(status, created_at desc);

create unique index if not exists novora_cad_orders_owner_receipt_uidx
  on public.novora_cad_orders(coalesce(member_id::text, lower(client_email)), cad_receipt)
  where status <> 'cancelled';

alter table public.novora_cad_orders enable row level security;
revoke all on public.novora_cad_orders from public, anon, authenticated;
grant select, insert, update on public.novora_cad_orders to service_role;

create table if not exists public.novora_cad_payment_attempts (
  attempt_id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.novora_cad_orders(order_id) on delete cascade,
  provider text not null check (provider in ('newebpay', 'stripe')),
  provider_ref text not null unique,
  currency text not null check (currency in ('TWD', 'USD')),
  amount_minor integer not null check (amount_minor > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'superseded', 'failed', 'anomaly')),
  provider_transaction_id text,
  anomaly_note text,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create index if not exists novora_cad_payment_attempts_order_idx
  on public.novora_cad_payment_attempts(order_id, created_at desc);

alter table public.novora_cad_payment_attempts enable row level security;
revoke all on public.novora_cad_payment_attempts from public, anon, authenticated;
grant select, insert, update on public.novora_cad_payment_attempts to service_role;

-- Atomic server-side settlement RPC for CAD order payments.
-- Always records anomalous late/duplicate/mismatched settlements rather than dropping payment proof.
create or replace function public.novora_cad_settle_payment(
  p_provider_ref text,
  p_provider text,
  p_transaction_id text,
  p_amount_minor integer,
  p_currency text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt public.novora_cad_payment_attempts%rowtype;
  v_order public.novora_cad_orders%rowtype;
begin
  select * into v_attempt
  from public.novora_cad_payment_attempts
  where provider_ref = p_provider_ref
  for update;

  if not found then
    return 'rejected';
  end if;

  if v_attempt.provider <> p_provider or v_attempt.currency <> p_currency then
    return 'rejected';
  end if;

  select * into v_order
  from public.novora_cad_orders
  where order_id = v_attempt.order_id
  for update;

  if not found then
    return 'rejected';
  end if;

  if v_attempt.status = 'paid' then
    if v_attempt.provider_transaction_id = p_transaction_id then
      return 'duplicate';
    end if;
    return 'conflict';
  end if;

  if p_amount_minor <> v_attempt.amount_minor then
    update public.novora_cad_payment_attempts
    set status = 'anomaly',
        provider_transaction_id = coalesce(provider_transaction_id, p_transaction_id),
        anomaly_note = 'amount_mismatch_vs_attempt',
        settled_at = now()
    where attempt_id = v_attempt.attempt_id;
    return 'rejected';
  end if;

  if v_order.status in ('cad_paid_in_progress', 'cad_preview_ready', 'production_in_progress', 'completed', 'refunded') then
    if v_order.provider_transaction_id = p_transaction_id then
      return 'duplicate';
    end if;
    update public.novora_cad_payment_attempts
    set status = 'anomaly',
        provider_transaction_id = p_transaction_id,
        anomaly_note = 'duplicate_payment_after_paid',
        settled_at = now()
    where attempt_id = v_attempt.attempt_id;
    return 'conflict';
  end if;

  if v_order.status <> 'approved_awaiting_payment' or v_order.cad_amount_minor <> v_attempt.amount_minor then
    update public.novora_cad_payment_attempts
    set status = 'anomaly',
        provider_transaction_id = p_transaction_id,
        anomaly_note = 'paid_after_status_or_amount_change',
        settled_at = now()
    where attempt_id = v_attempt.attempt_id;
    return 'conflict';
  end if;

  update public.novora_cad_payment_attempts
  set status = 'paid',
      provider_transaction_id = p_transaction_id,
      settled_at = now()
  where attempt_id = v_attempt.attempt_id;

  update public.novora_cad_payment_attempts
  set status = 'superseded',
      settled_at = now()
  where order_id = v_order.order_id
    and attempt_id <> v_attempt.attempt_id
    and status = 'pending';

  update public.novora_cad_orders
  set status = 'cad_paid_in_progress',
      provider = p_provider,
      paid_provider_ref = p_provider_ref,
      provider_transaction_id = p_transaction_id,
      paid_at = now(),
      updated_at = now()
  where order_id = v_order.order_id;

  return 'paid';
end;
$$;

revoke all on function public.novora_cad_settle_payment(text, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.novora_cad_settle_payment(text, text, text, integer, text) to service_role;

commit;
