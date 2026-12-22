begin;
create table public.novora_owner_visual_review_once (
 output_id uuid primary key references public.ai_sketch_outputs(id),
 owner_id uuid not null references auth.users(id),
 state text not null check(state in ('reserved','completed','failed')),
 reserved_at timestamptz not null default now(),
 completed_at timestamptz,
 cost_micros integer check(cost_micros between 0 and 50000),
 passed boolean,
 observed_detached text check(observed_detached in ('yes','no','uncertain')),
 observed_unfolded text check(observed_unfolded in ('yes','no','uncertain'))
);
alter table public.novora_owner_visual_review_once enable row level security;
revoke all on public.novora_owner_visual_review_once from public,anon,authenticated,service_role;
grant select,insert on public.novora_owner_visual_review_once to service_role;
grant update(state,completed_at,cost_micros,passed,observed_detached,observed_unfolded) on public.novora_owner_visual_review_once to service_role;
commit;