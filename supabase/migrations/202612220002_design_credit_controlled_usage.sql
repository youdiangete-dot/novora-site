-- Formal controlled candidate; not applied.
begin;
set local lock_timeout='2s';
set local statement_timeout='30s';
create table public.novora_credit_attempt (
 id uuid primary key,
 order_id uuid not null references public.novora_credit_grant(order_id) on delete restrict,
 brief_id uuid unique references public.concept_briefs(id) on delete restrict,
 state text not null default 'reserved' check(state in ('reserved','used','returned')),
 created_at timestamptz not null default now()
);
create unique index novora_credit_attempt_active_order on public.novora_credit_attempt(order_id) where state in ('reserved','used');
alter table public.novora_credit_attempt enable row level security;
revoke all on public.novora_credit_attempt from public,anon,authenticated,service_role;
grant select,insert on public.novora_credit_attempt to service_role;
grant update(brief_id,state) on public.novora_credit_attempt to service_role;
alter table public.novora_credit_order add column usage_lock boolean not null default false check(not usage_lock);
grant update(usage_lock) on public.novora_credit_order to service_role;
-- A shared unique claim is the concurrency barrier for both independent
-- entitlement paths. A brief may never be charged twice, even concurrently.
create table public.novora_sketch_entitlement_claim (
 brief_id uuid primary key references public.concept_briefs(id) on delete restrict,
 entitlement_kind text not null check(entitlement_kind in ('free','paid')),
 attempt_id uuid not null,
 unique(entitlement_kind,attempt_id)
);
alter table public.novora_sketch_entitlement_claim enable row level security;
revoke all on public.novora_sketch_entitlement_claim from public,anon,authenticated,service_role;
grant select,insert on public.novora_sketch_entitlement_claim to service_role;
-- Preserve existing free bindings; do not change their reservation states.
insert into public.novora_sketch_entitlement_claim(brief_id,entitlement_kind,attempt_id)
select brief_id,'free',attempt_id from public.novora_member_daily_sketch where brief_id is not null;
create function public.novora_claim_sketch_entitlement()
returns trigger language plpgsql security invoker set search_path='' as $$
declare v_kind text; v_attempt uuid;
begin
 if new.brief_id is null then
  if tg_op='UPDATE' and old.brief_id is not null then raise exception 'brief binding is immutable' using errcode='23514'; end if;
  return new;
 end if;
 if tg_op='UPDATE' and old.brief_id is not null and old.brief_id is distinct from new.brief_id then
  raise exception 'brief binding is immutable' using errcode='23514';
 end if;
 if tg_table_name='novora_member_daily_sketch' then v_kind:='free';v_attempt:=new.attempt_id;
 elsif tg_table_name='novora_credit_attempt' then v_kind:='paid';v_attempt:=new.id;
 else raise exception 'unsupported entitlement source'; end if;
 insert into public.novora_sketch_entitlement_claim(brief_id,entitlement_kind,attempt_id)
 values(new.brief_id,v_kind,v_attempt) on conflict do nothing;
 if not exists(select 1 from public.novora_sketch_entitlement_claim
  where brief_id=new.brief_id and entitlement_kind=v_kind and attempt_id=v_attempt) then
  raise exception 'brief already has an entitlement' using errcode='23505';
 end if;
 return new;
end $$;
revoke all on function public.novora_claim_sketch_entitlement() from public,anon,authenticated;
grant execute on function public.novora_claim_sketch_entitlement() to service_role;
create trigger novora_claim_free_sketch before insert or update of brief_id on public.novora_member_daily_sketch
for each row execute function public.novora_claim_sketch_entitlement();
create trigger novora_claim_paid_sketch before insert or update of brief_id on public.novora_credit_attempt
for each row execute function public.novora_claim_sketch_entitlement();

-- Restore the exact immutable paid snapshot through the authenticated server
-- adapter. No arbitrary submitted payload may be substituted.
create function public.novora_credit_reserve_snapshot(p_order uuid,p_member uuid,p_attempt uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_snapshot jsonb; v_state text; v_order uuid;
begin
 if p_attempt is distinct from p_order then return null; end if;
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
 insert into public.novora_credit_attempt(id,order_id) values(p_attempt,p_order) on conflict do nothing;
 if not found then return null; end if;
 return v_snapshot;
end $$;
-- The paid brief must contain exactly the snapshot used at checkout. Server adds
-- no client-supplied credit markers to the persisted customer payload.
create function public.novora_credit_bind_brief(p_member uuid,p_attempt uuid,p_brief uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_existing uuid;
begin
 select a.brief_id into v_existing from public.novora_credit_attempt a
 join public.novora_credit_order o on o.id=a.order_id
 join public.novora_credit_draft_snapshot s on s.member_id=o.member_id and s.draft_id=o.draft_id and s.revision=o.revision
 join public.concept_briefs b on b.id=p_brief and b.brief_payload=s.payload
 where a.id=p_attempt and o.member_id=p_member and o.environment='production' and o.member_id='64e3cf16-7cf6-4701-bf35-44ce1942399d'::uuid and a.state='reserved'
 for update of a;
 if not found then return false; end if;
 if v_existing is not null then return v_existing=p_brief; end if;
 -- Never permit both free and paid entitlements to own the same brief.
 if exists(select 1 from public.novora_member_daily_sketch where brief_id=p_brief) then return false; end if;
 begin
  update public.novora_credit_attempt set brief_id=p_brief where id=p_attempt;
 exception when unique_violation then return false;
 end;
 return true;
end $$;
-- The same durable paid attempt is always restored, including after an HTTP
-- timeout. Brief + contact + entitlement binding are committed together.
-- For this candidate restrict to no-reference snapshots until binary reference
-- assets can themselves be preserved and checksum-verified.
create function public.novora_credit_persist_brief(p_order uuid,p_member uuid,p_attempt uuid,p_reference text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare payload jsonb; b jsonb; c jsonb; v_brief uuid; v_ref text; v_email text; v_name text; v_at timestamptz:=now();
begin
 if p_reference is null or p_reference !~ '^NOVORA-CB-[0-9]{8}-[A-Z0-9]{4}$' then return null; end if;
 -- Validate reference/contact availability before reserving; the immutable
 -- snapshot is checked again by reserve under its order lock.
 select s.payload into payload from public.novora_credit_order o
 join public.novora_credit_grant g on g.order_id=o.id
 join public.novora_credit_draft_snapshot s on s.member_id=o.member_id and s.draft_id=o.draft_id and s.revision=o.revision
 where o.id=p_order and o.member_id=p_member and o.environment='production' and o.member_id='64e3cf16-7cf6-4701-bf35-44ce1942399d'::uuid;
 if not found then return null; end if;
 b:=coalesce(payload->'brief','{}'::jsonb)||coalesce(payload->'conceptBrief','{}'::jsonb);
 c:=coalesce(payload->'contact','{}'::jsonb);
 -- If any reference indicator exists, hold the credit instead of silently
 -- dropping the customer's files. Explicit zero is the only admitted count.
 if coalesce(b->>'referenceImageCount','0') <> '0'
  or coalesce(b->'referenceImageNames','[]'::jsonb) <> '[]'::jsonb
  or coalesce(b->'referenceManifest','[]'::jsonb) <> '[]'::jsonb
  or coalesce(payload->>'referenceImageCount','0') <> '0'
  or coalesce(payload->'referenceImageNames','[]'::jsonb) <> '[]'::jsonb
  or coalesce(payload->'referenceManifest','[]'::jsonb) <> '[]'::jsonb then return null; end if;
 v_email:=nullif(btrim(coalesce(payload->>'customerEmail',c->>'customerEmail')),'');
 v_name:=nullif(btrim(coalesce(payload->>'customerName',c->>'customerName')),'');
 if v_email is null or v_name is null then return null; end if;
 if public.novora_credit_reserve_snapshot(p_order,p_member,p_attempt) is distinct from payload then return null; end if;
 select brief_id into v_brief from public.novora_credit_attempt where id=p_attempt for update;
 if not found then return null; end if;
 if v_brief is not null then
  select public_reference into v_ref from public.concept_briefs where id=v_brief;
  return jsonb_build_object('conceptBriefId',v_brief,'publicReference',v_ref,'created',false);
 end if;
 insert into public.concept_briefs(public_reference,source,status,piece_type,branch,structure,sub_structure,design_objective,ai_sketch_instruction,brief_payload,summary_items,api_submission)
 values(p_reference,'api','new',
 coalesce(payload->>'pieceType',b->>'pieceType'),coalesce(payload->>'branch',b->>'branch'),
 coalesce(payload->>'structure',b->>'structure'),coalesce(payload->>'subStructure',b->>'subStructure'),
 coalesce(payload->>'designObjective',b->>'designObjective',b->>'emotionalStory',b->>'customSymbol'),
 coalesce(payload->>'aiSketchInstruction',b->>'aiSketchInstruction'),payload,
 coalesce(payload->'summaryItems',b->'summaryItems','[]'::jsonb),
 jsonb_build_object('submitted_at',v_at,'public_reference',p_reference,'payload',payload))
 returning id into v_brief;
 insert into public.concept_brief_contacts(concept_brief_id,customer_name,customer_email,phone_whatsapp,country_region,contact_note)
 values(v_brief,v_name,v_email,coalesce(payload->>'phoneOrWhatsApp',payload->>'customerPhone',c->>'customerPhone'),
 coalesce(payload->>'countryOrRegion',payload->>'customerCountry',c->>'customerCountry'),coalesce(payload->>'contactNote',c->>'contactNote'));
 if not public.novora_credit_bind_brief(p_member,p_attempt,v_brief) then raise exception 'paid binding failed' using errcode='23514'; end if;
 return jsonb_build_object('conceptBriefId',v_brief,'publicReference',p_reference,'created',true);
end $$;
revoke all on function public.novora_credit_persist_brief(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.novora_credit_persist_brief(uuid,uuid,uuid,text) to service_role;
-- Settlement is only after durable success with linked ready output, or a
-- definitive terminal rejection. Missing/running/ambiguous jobs do not refund.
create function public.novora_credit_settle_brief(p_brief uuid,p_action text)
returns text language plpgsql security invoker set search_path='' as $$
declare a_id uuid; a_state text; j_id uuid; j_status text; j_failure text;
begin
 if p_action is null or p_action not in ('consume','return') then return 'rejected'; end if;
 select a.id,a.state into a_id,a_state from public.novora_credit_attempt a join public.novora_credit_order o on o.id=a.order_id
 where a.brief_id=p_brief and o.environment='production' and o.member_id='64e3cf16-7cf6-4701-bf35-44ce1942399d'::uuid for update of a;
 if not found then return 'rejected'; end if;
 if a_state = (case when p_action='consume' then 'used' else 'returned' end) then return a_state; end if;
 if a_state <> 'reserved' then return 'conflict'; end if;
 select j.id,j.status,j.failure_category into j_id,j_status,j_failure from public.ai_sketch_jobs j
 where j.concept_brief_id=p_brief and j.generation_purpose='first_preview' and j.attempt_number=1;
 if not found or (select count(*) from public.ai_sketch_jobs j where j.concept_brief_id=p_brief and j.generation_purpose='first_preview' and j.attempt_number=1)<>1 then return 'unresolved'; end if;
 if p_action='consume' then
  if j_status<>'succeeded' or not exists(select 1 from public.ai_sketch_outputs outp where outp.job_id=j_id and outp.concept_brief_id=p_brief
    and outp.readiness_status='first_preview_ready' and outp.is_current_customer_preview
    and outp.readiness_revoked_at is null and outp.first_preview_ready_at is not null
    and outp.asset_validation_status='passed' and outp.automatic_gate_status='passed'
    and outp.content_sha256 ~ '^[0-9a-f]{64}$' and outp.object_path is not null) then return 'unresolved'; end if;
  update public.novora_credit_attempt set state='used' where id=a_id;
  return 'used';
 else
  if j_status<>'failed' or j_failure is null or j_failure not in ('unsafe_output','privacy_failure','configuration_missing','invalid_structured_input','precondition_failed','invalid_request','moderation_blocked','invalid_provider_response','invalid_base64','invalid_image_format','invalid_image_dimensions','image_too_large','budget_blocked') then return 'unresolved'; end if;
  if exists(select 1 from public.ai_sketch_outputs outp where outp.job_id=j_id and outp.first_preview_ready_at is not null) then return 'unresolved'; end if;
  update public.novora_credit_attempt set state='returned' where id=a_id;
  return 'returned';
 end if;
end $$;
revoke all on function public.novora_credit_reserve_snapshot(uuid,uuid,uuid),public.novora_credit_bind_brief(uuid,uuid,uuid),public.novora_credit_settle_brief(uuid,text) from public,anon,authenticated;
grant execute on function public.novora_credit_reserve_snapshot(uuid,uuid,uuid),public.novora_credit_bind_brief(uuid,uuid,uuid),public.novora_credit_settle_brief(uuid,text) to service_role;
commit;
