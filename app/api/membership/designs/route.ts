import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { MEMBER_SESSION, membershipEmailAllowed, verifyMemberToken } from "../../../../lib/server/membership-session";
import { createSupabaseAdminClientOrNull } from "../../../../lib/server/supabase";
import { remainingMemberPreviewSeconds } from "../../../../lib/member-history-window";
import { isValidFirstPreviewPublicReference } from "../../../../lib/server/ai-sketch/first-preview-generated-assets-contract";
import { FIRST_PREVIEW_CUSTOMER_ACCESS_SIGNING_SECRET_ENV } from "../../../../lib/server/ai-sketch/first-preview-customer-access-contract";
import { issueFirstPreviewCustomerSession } from "../../../../lib/server/ai-sketch/first-preview-customer-session";
import { isInstantFirstPreviewAgentEnabled } from "../../../../lib/server/ai-sketch/instant-first-preview-feature-flag";

export const dynamic="force-dynamic";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});
async function verified(request:NextRequest){
  const member=await verifyMemberToken(request.cookies.get(MEMBER_SESSION)?.value);
  if(!member||!membershipEmailAllowed(member.email)) return null;
  return member;
}
export async function GET(request:NextRequest){
  try{
    const member=await verified(request);
    if(!member) return reply({error:"Please sign in."},401);
    const db=createSupabaseAdminClientOrNull();
    if(!db) return reply({error:"History unavailable."},503);
    const {data:res,error}=await db.from("novora_member_daily_sketch")
      .select("brief_id,state").eq("member_id",member.id).not("brief_id","is",null).order("created_at",{ascending:false}).limit(50);
    if(error) return reply({error:"History unavailable."},503);
    const records=(res??[]).map(r=>({brief_id:r.brief_id,state:r.state as string}));
    if(process.env.VERCEL_ENV==="production"&&process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==="true"){
      const {data:orders,error:oe}=await db.from("novora_credit_order").select("id").eq("member_id",member.id).eq("environment","production").limit(50);
      if(oe)return reply({error:"History unavailable."},503);
      if(orders?.length){
        const {data:attempts,error:ae}=await db.from("novora_credit_attempt").select("brief_id,state").in("order_id",orders.map(o=>o.id)).not("brief_id","is",null);
        if(ae)return reply({error:"History unavailable."},503);
        for(const a of attempts??[])if(!records.some(r=>r.brief_id===a.brief_id))records.push({brief_id:a.brief_id,state:a.state==="used"?"delivered":a.state});
      }
    }
    if(!records.length)return reply({designs:[]});
    const ids=records.map(r=>r.brief_id);
    const [briefs,contacts]=await Promise.all([
      db.from("concept_briefs").select("id,public_reference,created_at").in("id",ids),
      db.from("concept_brief_contacts").select("concept_brief_id,customer_email").in("concept_brief_id",ids),
    ]);
    if(briefs.error||contacts.error) return reply({error:"History unavailable."},503);
    const now=Math.floor(Date.now()/1000);
    const designs=records.flatMap(r=>{
      const b=briefs.data?.find(b=>b.id===r.brief_id);
      const c=contacts.data?.filter(c=>c.concept_brief_id===r.brief_id);
      if(!b||!c||c.length!==1||c[0].customer_email?.trim().toLowerCase()!==member.email||!isValidFirstPreviewPublicReference(b.public_reference)) return [];
      const remaining=remainingMemberPreviewSeconds(b.created_at,now);
      return [{reference:b.public_reference,createdAt:b.created_at,state:r.state,canOpen:remaining>0&&r.state!=="returned"&&isInstantFirstPreviewAgentEnabled()}];
    });
    return reply({designs});
  }catch{return reply({error:"History unavailable."},503);}
}
export async function POST(request:NextRequest){
  if(request.headers.get("origin")!==request.nextUrl.origin||!request.headers.get("content-type")?.startsWith("application/json")) return reply({error:"Invalid request."},403);
  try{
    const member=await verified(request);
    if(!member) return reply({error:"Please sign in."},401);
    const raw=await request.text();
    if(raw.length>256) return reply({error:"Invalid request."},400);
    const value=JSON.parse(raw);
    if(!value||typeof value!=="object"||!isValidFirstPreviewPublicReference(value.reference)) return reply({error:"Invalid request."},400);
    const db=createSupabaseAdminClientOrNull();
    if(!db||!isInstantFirstPreviewAgentEnabled()) return reply({error:"Preview unavailable."},503);
    const {data:b,error:be}=await db.from("concept_briefs").select("id,public_reference,created_at").eq("public_reference",value.reference).maybeSingle();
    if(be||!b) return reply({error:"Preview unavailable."},404);
    const [reservation,contact]=await Promise.all([
      db.from("novora_member_daily_sketch").select("state").eq("member_id",member.id).eq("brief_id",b.id).in("state",["reserved","delivered"]).maybeSingle(),
      db.from("concept_brief_contacts").select("customer_email").eq("concept_brief_id",b.id).maybeSingle(),
    ]);
    if(reservation.error||contact.error||contact.data?.customer_email?.trim().toLowerCase()!==member.email) return reply({error:"Preview unavailable."},404);
    let owned=Boolean(reservation.data);
    if(!owned&&process.env.VERCEL_ENV==="production"&&process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==="true"){
      const a=await db.from("novora_credit_attempt").select("order_id").eq("brief_id",b.id).in("state",["reserved","used"]).maybeSingle();
      if(a.error)return reply({error:"Preview unavailable."},503);
      if(a.data){
        const order=await db.from("novora_credit_order").select("id").eq("id",a.data.order_id).eq("member_id",member.id).eq("environment","production").maybeSingle();
        if(order.error)return reply({error:"Preview unavailable."},503);
        owned=Boolean(order.data);
      }
    }
    if(!owned)return reply({error:"Preview unavailable."},404);
    const now=Math.floor(Date.now()/1000);
    const remaining=remainingMemberPreviewSeconds(b.created_at,now);
    if(!remaining) return reply({error:"Preview has expired."},404);
    const issuance=issueFirstPreviewCustomerSession({confirmedPersistence:true,conceptBriefId:b.id,publicReference:b.public_reference,
      signingSecret:process.env[FIRST_PREVIEW_CUSTOMER_ACCESS_SIGNING_SECRET_ENV]??"",clock:()=>now,nonceSource:()=>randomBytes(24).toString("base64url"),lifetimeSeconds:remaining});
    if(!issuance.ok) return reply({error:"Preview unavailable."},503);
    const response=reply({href:"/design/preview/"+encodeURIComponent(b.public_reference)});
    const {name,value:proof,...options}=issuance.cookie;
    response.cookies.set(name,proof,options);
    return response;
  }catch{return reply({error:"Preview unavailable."},503);}
}
