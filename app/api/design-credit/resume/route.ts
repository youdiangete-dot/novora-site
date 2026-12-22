import { NextRequest } from "next/server";
import { designCreditResume } from "../../../../lib/server/design-credit-resume";
import { creditCheckoutRepository } from "../../../../lib/server/design-credit-repository";
import { membershipEmailAllowed, membershipEnvironmentBound, MEMBER_SESSION, verifyMemberToken } from "../../../../lib/server/membership-session";
import { createSupabaseAdminClientOrNull } from "../../../../lib/server/supabase";

export const GET = designCreditResume({
 enabled:()=>process.env.VERCEL_ENV==="production" &&
   process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==="true" &&
   membershipEnvironmentBound(),
 member:async req=>{
   const m=await verifyMemberToken((req as NextRequest).cookies.get(MEMBER_SESSION)?.value);
   return m&&membershipEmailAllowed(m.email) && m.email === "youdiangete@gmail.com"?m:null;
 },
 read:async (member,orderId)=>{
   const order=await creditCheckoutRepository.findOwnedOrder(member,orderId);
   if(!order) return null;
   const db=createSupabaseAdminClientOrNull();
   if(!db) throw Error("Sandbox unavailable");
   const {data,error}=await db.from("novora_credit_draft_snapshot")
     .select("payload").eq("member_id",member).eq("draft_id",order.draft.id)
     .eq("revision",order.draft.revision).maybeSingle();
   if(error) throw Error("Draft unavailable");
   return data?.payload && typeof data.payload==="object" && !Array.isArray(data.payload)
     ? {state:order.state,draft:data.payload} : null;
 }
});
