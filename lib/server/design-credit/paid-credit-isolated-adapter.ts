// Explicit scope separation: controlled formal owner only or isolated preview.
// Each independent switch remains default-off.
import { paidCreditSubmit,type Receipt,type Attempt } from './paid-credit-submit';
import { NextRequest,NextResponse } from 'next/server';
import { createSupabaseAdminClientOrNull } from '../supabase';
import { membershipEnvironmentBound,membershipEmailAllowed,MEMBER_SESSION,verifyMemberToken } from '../membership-session';
import { validateConceptBriefSubmission } from '../concept-brief-validation';
import { validateReferenceSubmission } from '../reference-submission';
import { attachFirstPreviewCustomerSessionCookie } from '../ai-sketch/instant-first-preview-feature-flag';
import { FIRST_PREVIEW_CUSTOMER_ACCESS_COOKIE_NAME } from '../ai-sketch/first-preview-customer-access-contract';
import { buildFirstPreviewStructuredGenerationInput } from '../ai-sketch/first-preview-structured-input';
import { triggerAutomaticFirstPreviewAfterPersistence } from '../ai-sketch/first-preview-automatic-trigger';
const isolated=()=>process.env.VERCEL_ENV==='preview'&&membershipEnvironmentBound()&&process.env.NOVORA_ISOLATED_PAID_CONSUME_ENABLED==='true';
const formal=()=>process.env.VERCEL_ENV==='production'&&membershipEnvironmentBound()&&process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==='true'&&process.env.NOVORA_FORMAL_PAID_CONSUME_ENABLED==='true';
const enabled=()=>(isolated()||formal())&&process.env.NOVORA_INSTANT_PREVIEW_AGENT_ENABLED==='true'&&process.env.NOVORA_FIRST_PREVIEW_QUEUE_EXECUTION_CONFIRMED==='true';
const environment=()=>formal()?'production':'sandbox';
function db(){if(!enabled())throw Error('paid consume disabled');const client=createSupabaseAdminClientOrNull();if(!client)throw Error('database unavailable');return client;}
async function readOrder(member:string,order:string){
 const c=db();const {data,error}=await c.from('novora_credit_order').select('id,draft_id,revision,member_id,environment,sku,amount_minor,currency').eq('id',order).eq('member_id',member).eq('environment',environment()).maybeSingle();
 if(error)throw Error('order unavailable');
 if(!data||data.member_id!==member||data.environment!==environment()||data.sku!=='design-one-v1'||data.amount_minor!==13000||data.currency!=='TWD')return null;
 const grant=await c.from('novora_credit_grant').select('order_id').eq('order_id',order).maybeSingle();
 if(grant.error)throw Error('grant unavailable');return grant.data?data:null;
}
const response=(receipt:Receipt)=>attachFirstPreviewCustomerSessionCookie(NextResponse.json({ok:true,...receipt},{headers:{'Cache-Control':'private, no-store'}}),{persisted:true,conceptBriefId:receipt.conceptBriefId,publicReference:receipt.publicReference});
export const POST=paidCreditSubmit({
 enabled,
 member:async req=>{const member=await verifyMemberToken((req as NextRequest).cookies.get(MEMBER_SESSION)?.value);return member&&(!formal()||(membershipEmailAllowed(member.email)&&member.email==='youdiangete@gmail.com'&&member.id==='64e3cf16-7cf6-4701-bf35-44ce1942399d'))?member:null;},
 readSettled:async(member,order)=>{
 const owned=await readOrder(member,order);if(!owned)return null;
 const {data,error}=await db().from('novora_credit_draft_snapshot').select('payload').eq('member_id',member).eq('draft_id',owned.draft_id).eq('revision',owned.revision).maybeSingle();
 if(error)throw Error('draft unavailable');
 return data?.payload&&typeof data.payload==='object'&&!Array.isArray(data.payload)?data.payload:null;
 },
 validate:async payload=>validateConceptBriefSubmission(payload).valid&&(await validateReferenceSubmission(payload,[])).ok&&buildFirstPreviewStructuredGenerationInput({payload,publicReference:'NOVORA-CB-20261222-TEST'}).ok,
 readAttempt:async(member,order)=>{
 if(!await readOrder(member,order))return null;
 const {data,error}=await db().from('novora_credit_attempt').select('id,order_id,brief_id,state').eq('id',order).eq('order_id',order).maybeSingle();
 if(error)throw Error('attempt unavailable');if(!data)return null;
 if(!data.brief_id||!['reserved','used','returned'].includes(data.state))throw Error('inconsistent paid attempt');
 const b=await db().from('concept_briefs').select('id,public_reference').eq('id',data.brief_id).maybeSingle();
 if(b.error||!b.data)throw Error('brief unavailable');
 return {state:data.state as Attempt['state'],receipt:{conceptBriefId:b.data.id,publicReference:b.data.public_reference,created:false}};
 },
 resumeOwnedOrder:process.env.VERCEL_ENV==="production"?async(member,order,reference)=>{
 const {data,error}=await db().rpc("novora_credit_resume_owned_order",{p_member:member,p_order:order,p_reference:reference});
 if(error)throw Error("resume unavailable");
 if(!data||!["reserved","used"].includes(data.state))return null;
 return {state:data.state,receipt:{conceptBriefId:data.conceptBriefId,publicReference:data.publicReference,created:data.created}} as Attempt;
 }:undefined,
 persist:async(member,order,attempt,reference)=>{
 const {data,error}=await db().rpc('novora_credit_persist_brief',{p_member:member,p_order:order,p_attempt:attempt,p_reference:reference});
 if(error)throw Error('reservation unavailable');return data as Receipt|null;
 },
 respond:response,
 dispatch:async(receipt,payload)=>{
 const res=response(receipt);
 const r=await triggerAutomaticFirstPreviewAfterPersistence({payload,persistenceConfirmed:true,customerAccessProofEstablished:Boolean(res.cookies.get(FIRST_PREVIEW_CUSTOMER_ACCESS_COOKIE_NAME)?.value),conceptBriefId:receipt.conceptBriefId,publicReference:receipt.publicReference});
 return r.status==='enqueued'?'enqueued':r.reason==='queue_publish_failed'?'ambiguous':'rejected';
 }
});
