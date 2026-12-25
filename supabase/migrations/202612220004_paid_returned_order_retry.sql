begin;
set local lock_timeout='2s';
set local statement_timeout='30s';
create or replace function public.novora_credit_reserve_snapshot(p_order uuid,p_member uuid,p_attempt uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_snapshot jsonb; v_state text; v_order uuid;
begin
 if p_attempt is null then return null; end if;
 select s.payload into v_snapshot from public.novora_credit_order o
 join public.novora_credit_grant g on g.order_id=o.id
 join public.novora_credit_draft_snapshot s on s.member_id=o.member_id and s.draft_id=o.draft_id and s.revision=o.revision
 where o.id=p_order and o.member_id=p_member and o.environment='production' and o.member_id='64e3cf16-7cf6-4701-bf35-44ce1942399d'::uuid for update of o;
 if not found then return null; end if;
 select order_id,state into v_order,v_state from public.novora_credit_attempt where id=p_attempt;
 if found then
  if v_order=p_order and v_state='reserved' then return v_snapshot; end if;
  return null;
 end if;
 if not exists(select 1 from public.novora_credit_attempt where order_id=p_order) and p_attempt is distinct from p_order then return null; end if;
 if exists(select 1 from public.novora_credit_attempt where order_id=p_order and state in ('reserved','used')) then return null; end if;
 insert into public.novora_credit_attempt(id,order_id) values(p_attempt,p_order) on conflict do nothing;
 if not found then return null; end if;
 return v_snapshot;
end $$;

create function public.novora_credit_resume_owned_order(p_member uuid,p_order uuid,p_reference text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_attempt uuid; v_state text; v_brief uuid; v_reference text; v_receipt jsonb;
begin
 if p_member is distinct from '64e3cf16-7cf6-4701-bf35-44ce1942399d'::uuid then return null; end if;
 perform 1 from public.novora_credit_order o join public.novora_credit_grant g on g.order_id=o.id
 where o.id=p_order and o.member_id=p_member and o.environment='production' for update of o;
 if not found then return null; end if;
 select id,state,brief_id into v_attempt,v_state,v_brief from public.novora_credit_attempt
 where order_id=p_order and state in ('reserved','used') limit 1;
 if found then
  if v_brief is null then return null; end if;
  select public_reference into v_reference from public.concept_briefs where id=v_brief;
  return jsonb_build_object('state',v_state,'conceptBriefId',v_brief,'publicReference',v_reference,'created',false);
 end if;
 if exists(select 1 from public.novora_credit_attempt where order_id=p_order) then
  v_attempt:=gen_random_uuid();
 else v_attempt:=p_order;
 end if;
 v_receipt:=public.novora_credit_persist_brief(p_order,p_member,v_attempt,p_reference);
 if v_receipt is null then return null; end if;
 return v_receipt||jsonb_build_object('state','reserved');
end $$;
revoke all on function public.novora_credit_resume_owned_order(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.novora_credit_resume_owned_order(uuid,uuid,text) to service_role;
commit;
