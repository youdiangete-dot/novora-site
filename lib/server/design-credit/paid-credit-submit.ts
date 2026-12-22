import { randomBytes } from 'node:crypto';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const publicRef=/^NOVORA-CB-\d{8}-[A-Z0-9]{4}$/;
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export type Member={id:string;email:string};
export type Receipt={conceptBriefId:string;publicReference:string;created:boolean};
export type Attempt={state:'reserved'|'used'|'returned';receipt:Receipt};
export interface PaidSubmitDeps{
 enabled():boolean;
 member(request:Request):Promise<Member|null>;
 readSettled(member:string,order:string):Promise<Record<string,unknown>|null>;
 validate(payload:Record<string,unknown>):Promise<boolean>;
 readAttempt(member:string,order:string):Promise<Attempt|null>;
 persist(member:string,order:string,attempt:string,reference:string):Promise<Receipt|null>;
 resumeOwnedOrder?(member:string,order:string,reference:string):Promise<Attempt|null>;
 respond(receipt:Receipt):Response;
 dispatch(receipt:Receipt,payload:Record<string,unknown>):Promise<'enqueued'|'ambiguous'|'rejected'>;
}
const out=(status:number,code:string)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'private, no-store'}});
const newReference=()=>`NOVORA-CB-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${randomBytes(3).toString('hex').slice(0,4).toUpperCase()}`;
function exactReceipt(v:Receipt|null):v is Receipt{return !!v&&uuid.test(v.conceptBriefId)&&publicRef.test(v.publicReference)&&typeof v.created==='boolean';}
export function paidCreditSubmit(d:PaidSubmitDeps){return async(request:Request)=>{
 if(!d.enabled())return out(404,'not_available');
 if(request.method!=='POST'||request.headers.get('origin')!==new URL(request.url).origin)return out(403,'invalid_origin');
 try{
  const member=await d.member(request);if(!member||!uuid.test(member.id))return out(401,'membership_required');
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??'')||!request.body)return out(400,'invalid_request');
  const reader=request.body.getReader();let body='',bytes=0;const decoder=new TextDecoder();
  while(true){const v=await reader.read();if(v.done)break;bytes+=v.value.byteLength;if(bytes>256){await reader.cancel();return out(400,'invalid_request');}body+=decoder.decode(v.value,{stream:true});}
  let data:Record<string,unknown>|null;try{data=record(JSON.parse(body+decoder.decode()));}catch{return out(400,'invalid_request');}
  if(!data||Object.keys(data).join(',')!=='orderId'||typeof data.orderId!=='string'||!uuid.test(data.orderId))return out(400,'invalid_order');
  const order=data.orderId;
  const snapshot=await d.readSettled(member.id,order);if(!snapshot)return out(404,'settled_order_not_found');
  const contact=record(snapshot.contact);const email=snapshot.customerEmail??contact?.customerEmail;
  if(typeof email!=='string'||email.trim().toLowerCase()!==member.email|| (contact?.customerEmail!==undefined && (typeof contact.customerEmail!=='string'||contact.customerEmail.trim().toLowerCase()!==member.email)))return out(403,'member_email_mismatch');
  if(!await d.validate(snapshot))return out(409,'invalid_snapshot');
  let receipt:Receipt|null;
  if(d.resumeOwnedOrder){
   const active=await d.resumeOwnedOrder(member.id,order,newReference());
   if(!active||!exactReceipt(active.receipt))return out(503,'reservation_unavailable');
   if(active.state==='used')return d.respond(active.receipt);
   if(active.state!=='reserved')return out(409,'invalid_attempt_state');
   receipt=active.receipt;
  }else{
   const prior=await d.readAttempt(member.id,order);
   if(prior?.state==='used')return exactReceipt(prior.receipt)?d.respond(prior.receipt):out(503,'inconsistent_attempt');
   if(prior?.state==='returned')return out(409,'returned_credit_needs_new_attempt');
   receipt=prior?.receipt??await d.persist(member.id,order,order,newReference());
  }
  if(!exactReceipt(receipt))return out(503,'reservation_unavailable');
  // Same immutable snapshot + same brief + deterministic queue key on replay.
  // Never refund on an ambiguous acknowledgement or dispatch a second paid brief.
  const dispatch=await d.dispatch(receipt,snapshot);
  if(dispatch==='rejected')return out(409,'dispatch_rejected_credit_held');
  if(dispatch==='ambiguous')return out(503,'dispatch_uncertain_retry_same_order');
  return d.respond(receipt);
 }catch{return out(503,'unavailable');}
};}
