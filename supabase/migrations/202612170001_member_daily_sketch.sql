begin;
create table public.novora_member_daily_sketch (
 attempt_id uuid primary key,
 member_id uuid not null references auth.users(id) on delete cascade,
 business_day date not null,
 brief_id uuid unique references public.concept_briefs(id) on delete restrict,
 state text not null default 'reserved' check (state in ('reserved','delivered','returned')),
 created_at timestamptz not null default now()
);
create unique index novora_member_daily_sketch_one_active
 on public.novora_member_daily_sketch(member_id, business_day) where state in ('reserved','delivered');
alter table public.novora_member_daily_sketch enable row level security;
revoke all on public.novora_member_daily_sketch from public, anon, authenticated;
grant select, insert, update on public.novora_member_daily_sketch to service_role;

create function public.novora_reserve_member_daily_sketch(p_member_id uuid, p_attempt_id uuid)
returns boolean language sql volatile security invoker set search_path = ''
as $$
 with reservation as (
  insert into public.novora_member_daily_sketch(attempt_id, member_id, business_day)
  values (p_attempt_id, p_member_id, (pg_catalog.now() at time zone 'Asia/Taipei')::date)
  on conflict do nothing returning attempt_id
 ) select exists(select 1 from reservation)
$$;
revoke all on function public.novora_reserve_member_daily_sketch(uuid, uuid) from public, anon, authenticated;
grant execute on function public.novora_reserve_member_daily_sketch(uuid, uuid) to service_role;
commit;
