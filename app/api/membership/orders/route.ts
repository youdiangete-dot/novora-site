import { NextRequest, NextResponse } from "next/server";
import { MEMBER_SESSION,membershipEmailAllowed,verifyMemberToken } from "../../../../lib/server/membership-session";
import { createSupabaseAdminClientOrNull } from "../../../../lib/server/supabase";
import { listMemberStudioPackOrders } from "../../../../lib/studio/pack-store";
import { resolveStudioPaidCreditEnvironment } from "../../../../lib/studio/paid-credit";

export const dynamic="force-dynamic";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});

export async function GET(request:NextRequest){
  try{
    const member=await verifyMemberToken(request.cookies.get(MEMBER_SESSION)?.value);
    if(!member||!membershipEmailAllowed(member.email))return reply({error:"Please sign in."},401);
    const db=createSupabaseAdminClientOrNull();
    if(!db)return reply({error:"Orders unavailable."},503);
    const own=await db.from("novora_member_daily_sketch").select("brief_id")
      .eq("member_id",member.id).not("brief_id","is",null).order("created_at",{ascending:false}).limit(100);
    if(own.error)return reply({error:"Orders unavailable."},503);
    let jewelry:object[]=[];
    const briefIds=own.data?.map(r=>r.brief_id)??[];
    if(process.env.VERCEL_ENV==="production"&&process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==="true"){
      const paid=await db.from("novora_credit_order").select("id").eq("member_id",member.id).eq("environment","production").limit(100);
      if(paid.error)return reply({error:"Orders unavailable."},503);
      if(paid.data?.length){
        const attempts=await db.from("novora_credit_attempt").select("brief_id").in("order_id",paid.data.map(o=>o.id)).not("brief_id","is",null);
        if(attempts.error)return reply({error:"Orders unavailable."},503);
        for(const a of attempts.data??[])if(!briefIds.includes(a.brief_id))briefIds.push(a.brief_id);
      }
    }
    if(briefIds.length){
      const [contacts,briefs]=await Promise.all([
        db.from("concept_brief_contacts").select("concept_brief_id,customer_email").in("concept_brief_id",briefIds),
        db.from("concept_briefs").select("id,public_reference").in("id",briefIds),
      ]);
      if(contacts.error||briefs.error)return reply({error:"Orders unavailable."},503);
      const safeBriefs=(briefs.data??[]).filter(b=>{
        const match=(contacts.data??[]).filter(c=>c.concept_brief_id===b.id);
        return match.length===1&&match[0].customer_email?.trim().toLowerCase()===member.email;
      });
      if(safeBriefs.length){
        const specs=await db.from("commercial_specification_confirmations").select("id,concept_brief_id").in("concept_brief_id",safeBriefs.map(b=>b.id));
        if(specs.error)return reply({error:"Orders unavailable."},503);
        if(specs.data?.length){
          const quotes=await db.from("commercial_quotations").select("quote_reference,commercial_specification_confirmation_id").in("commercial_specification_confirmation_id",specs.data.map(s=>s.id));
          if(quotes.error)return reply({error:"Orders unavailable."},503);
          if(quotes.data?.length){
            const orders=await db.from("commercial_orders").select("order_reference,commercial_payment_reference,commercial_quotation_reference,amount_minor,currency,created_at").in("commercial_quotation_reference",quotes.data.map(q=>q.quote_reference)).order("created_at",{ascending:false}).limit(100);
            if(orders.error)return reply({error:"Orders unavailable."},503);
            if(orders.data?.length){
              const payments=await db.from("commercial_payments").select("payment_reference,commercial_quotation_reference,amount_minor,currency,status").in("payment_reference",orders.data.map(o=>o.commercial_payment_reference));
              if(payments.error)return reply({error:"Orders unavailable."},503);
              jewelry=orders.data.flatMap(o=>{
                const q=quotes.data?.find(q=>q.quote_reference===o.commercial_quotation_reference);
                const s=specs.data?.find(s=>s.id===q?.commercial_specification_confirmation_id);
                const b=safeBriefs.find(b=>b.id===s?.concept_brief_id);
                const p=payments.data?.find(p=>p.payment_reference===o.commercial_payment_reference);
                if(!b||!p||p.commercial_quotation_reference!==o.commercial_quotation_reference||p.amount_minor!==o.amount_minor||p.currency!==o.currency)return [];
                return [{reference:o.order_reference,designReference:b.public_reference,amountMinor:o.amount_minor,currency:o.currency,createdAt:o.created_at,state:p.status==="paid"?"paid":"review"}];
              });
            }
          }
        }
      }
    }
    // Merge persistent repeatable Studio Pack orders with legacy controlled design-credit orders.
    type CreditOrderRow = {
      orderId?: string;
      orderKind: "studio_pack" | "legacy_credit";
      reference: string;
      sku?: string;
      unitsGranted?: number;
      unitsRemaining?: number;
      amountMinor: number;
      currency: string;
      createdAt: string;
      paidAt?: string | null;
      state: string;
    };
    const credits: CreditOrderRow[] = [];
    const env = resolveStudioPaidCreditEnvironment();
    const packOrders = await listMemberStudioPackOrders(member.id, 100);
    for (const o of packOrders) {
      if (o.environment !== env) continue;
      credits.push({
        orderId: o.orderId,
        orderKind: "studio_pack",
        reference: o.merchantOrderRef || o.orderId,
        sku: o.sku,
        unitsGranted: o.unitsGranted,
        unitsRemaining: Math.max(0, o.unitsGranted - o.unitsUsed - o.unitsReserved),
        amountMinor: o.amountMinor,
        currency: o.currency,
        createdAt: o.createdAt,
        paidAt: o.paidAt,
        state: o.status === "paid" ? "credited" : o.status === "refunded" ? "refunded" : "unconfirmed",
      });
    }
    if(process.env.VERCEL_ENV==="production"&&process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==="true"){
      const orders=await db.from("novora_credit_order").select("id,sku,amount_minor,currency,created_at")
        .eq("member_id",member.id).eq("environment","production").order("created_at",{ascending:false}).limit(100);
      if(orders.error)return reply({error:"Orders unavailable."},503);
      if(orders.data?.length){
        const grants=await db.from("novora_credit_grant").select("order_id,units").eq("environment","production").in("order_id",orders.data.map(o=>o.id));
        if(grants.error)return reply({error:"Orders unavailable."},503);
        for(const o of orders.data){
          const grant=grants.data?.find(g=>g.order_id===o.id&&Number(g.units)>0);
          credits.push({
            orderId:o.id,
            orderKind:"legacy_credit",
            reference:o.id,
            sku:typeof o.sku==="string"?o.sku:undefined,
            unitsGranted:grant?Number(grant.units):undefined,
            amountMinor:o.amount_minor,
            currency:o.currency,
            createdAt:o.created_at,
            state:grant?"credited":"unconfirmed",
          });
        }
      }
    }
    credits.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    return reply({jewelry,credits});
  }catch{return reply({error:"Orders unavailable."},503);}
}
