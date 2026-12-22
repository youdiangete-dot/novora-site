begin;
alter table public.novora_member_daily_sketch add column is_test boolean not null default false;
create unique index novora_member_daily_sketch_one_regular_active
 on public.novora_member_daily_sketch(member_id,business_day) where not is_test and state in ('reserved','delivered');
create unique index novora_member_daily_sketch_one_test_processing
 on public.novora_member_daily_sketch(member_id) where is_test and state='reserved';
drop index public.novora_member_daily_sketch_one_active;
create function public.novora_reserve_owner_test_sketch(p_member_id uuid,p_attempt_id uuid)
returns boolean language sql volatile security definer set search_path=''
as $$
 with reservation as (
 insert into public.novora_member_daily_sketch(attempt_id,member_id,business_day,is_test)
 select p_attempt_id,u.id,(pg_catalog.now() at time zone 'Asia/Taipei')::date,true
 from auth.users u where u.id=p_member_id and u.email_confirmed_at is not null and lower(trim(u.email))='youdiangete@gmail.com'
 on conflict do nothing returning attempt_id
 ) select exists(select 1 from reservation)
$$;
revoke all on function public.novora_reserve_owner_test_sketch(uuid,uuid) from public,anon,authenticated;
grant execute on function public.novora_reserve_owner_test_sketch(uuid,uuid) to service_role;
commit;