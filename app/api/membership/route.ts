import { NextRequest, NextResponse } from "next/server";
import { FIRST_PREVIEW_CUSTOMER_ACCESS_COOKIE_NAME } from "../../../lib/server/ai-sketch/first-preview-customer-access-contract";
import { isMemberEmailOtp } from "../../../lib/membership-email-otp";
import { getMembershipClient, membershipEmailAllowed, MEMBER_SESSION, validMemberEmail, verifyMemberToken } from "../../../lib/server/membership-session";

const reply = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "Vary": "Cookie" } });
import { readDesignCreditMpgSettings } from "../../../lib/server/design-credit-mpg-config";
import { createSupabaseAdminClientOrNull } from "../../../lib/server/supabase";
import { readStudioMemberPaidCredits, readStudioMemberTrialStatus } from "../../../lib/studio/server-store";
import { reconcileStaleStudioJobsForMember } from "../../../lib/studio/sketch-jobs";
import { isStudioPackCheckoutEnabled, isStudioPackMemberAllowed } from "../../../lib/studio/pack-catalog";
import { isStudioPaidCreditConsumeEnabled } from "../../../lib/studio/paid-credit";
const sessionCookie = { path: "/", secure: true, httpOnly: true, sameSite: "lax" } as const;

export async function GET(request: NextRequest) {
  const client = getMembershipClient();
  if (!client) return reply({ enabled: false, authenticated: false });
  const token = request.cookies.get(MEMBER_SESSION)?.value;
  if (!token) return reply({ enabled: true, authenticated: false });
  try {
    const member = await verifyMemberToken(token);
    if (!member || !membershipEmailAllowed(member.email)) return reply({enabled:true, authenticated:false});
    await reconcileStaleStudioJobsForMember(member).catch(() => 0);
    const db = createSupabaseAdminClientOrNull();
    const profile: { name?: string; phone?: string; country?: string } = {};
    let unlimitedTest=false;
    let freeRemaining: number|null = null;
    let freeState: "available"|"reserved"|"delivered"|"unknown" = "unknown";
    let creditedDesigns: number|null = null;
    let hasControlledOrder = false;
    if (db) {
      // The DB reserve RPC independently verifies the same confirmed account.
      unlimitedTest=process.env.VERCEL_ENV==="production"&&member.email==="youdiangete@gmail.com";
      const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
      const {data:quota,error:quotaError}=await db.from("novora_member_daily_sketch")
        .select("state").eq("member_id",member.id).eq("business_day",today)
        .eq("is_test",false).in("state",["reserved","delivered"]).maybeSingle();
      if(!quotaError) {
        freeRemaining=quota?0:1;
        freeState=quota?.state==="reserved"?"reserved":quota?.state==="delivered"?"delivered":"available";
      }
      if(process.env.VERCEL_ENV==="production" && process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==="true") {
        const {data:orders,error:orderError}=await db.from("novora_credit_order")
          .select("id").eq("member_id",member.id).eq("environment","production").limit(1);
        if(!orderError) {
          hasControlledOrder=Boolean(orders?.length);
          if(!hasControlledOrder) creditedDesigns=0;
          else {
            const {data:grant,error:grantError}=await db.from("novora_credit_grant")
              .select("units").eq("order_id",orders![0].id).maybeSingle();
            if(!grantError){
              if(!grant)creditedDesigns=0;
              else{
                const {data:attempt,error:attemptError}=await db.from("novora_credit_attempt").select("state").eq("order_id",orders![0].id).in("state",["reserved","used"]).maybeSingle();
                if(!attemptError)creditedDesigns=attempt?0:grant.units;
              }
            }
          }
        }
      }
      const {data:history,error:historyError} = await db.from("novora_member_daily_sketch")
        .select("brief_id").eq("member_id",member.id).not("brief_id","is",null)
        .order("created_at",{ascending:false}).limit(1).maybeSingle();
      if (!historyError && history?.brief_id) {
        const {data:contact,error:contactError}=await db.from("concept_brief_contacts")
          .select("customer_name,customer_email,phone_whatsapp,country_region")
          .eq("concept_brief_id",history.brief_id).maybeSingle();
        if (!contactError && contact?.customer_email?.trim().toLowerCase() === member.email) {
          profile.name=contact.customer_name || undefined;
          profile.phone=contact.phone_whatsapp || undefined;
          profile.country=contact.country_region || undefined;
        }
      }
    }
    const [trial, paidCredits] = await Promise.all([
      readStudioMemberTrialStatus(member).catch(() => null),
      readStudioMemberPaidCredits(member.id).catch(() => ({ available: 0, usable: false })),
    ]);
    if (paidCredits.available > 0 || creditedDesigns === null) {
      creditedDesigns = paidCredits.available;
    }
    const twdPackCheckoutEnabled = isStudioPackCheckoutEnabled() && isStudioPackMemberAllowed(member.email);
    return reply({enabled:true,authenticated:true,memberId:member.id,email:member.email,profile,packCheckout:{twdEnabled:twdPackCheckoutEnabled,usdEnabled:false},allowance:{
      freeRemaining,freeState,creditedDesigns,unlimitedTest,
      trial: trial
        ? {
            freeRemainingTotal: trial.freeRemainingTotal,
            freeTotalCap: trial.freeTotalCap,
            trialDaysRemaining: trial.trialDaysRemaining,
            trialDaysTotal: trial.trialDaysTotal,
            reason: trial.reason,
          }
        : null,
      paidUsable: paidCredits.usable || (isStudioPaidCreditConsumeEnabled() && (creditedDesigns ?? 0) > 0),
      purchaseAvailable:twdPackCheckoutEnabled||(member.email==="youdiangete@gmail.com"&&(unlimitedTest||freeState==="delivered")&&!hasControlledOrder&&creditedDesigns===0&&Boolean(readDesignCreditMpgSettings())),
      resetTimezone:"Asia/Taipei"
    }});
  } catch {
    return reply({ message: "Membership unavailable." }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin ||
      !request.headers.get("content-type")?.startsWith("application/json"))
    return reply({ message: "Invalid request." }, 403);
  const client = getMembershipClient();
  if (!client) return reply({ message: "Membership is not open yet." }, 503);

  let body: { action?: string; email?: unknown; code?: unknown; password?: unknown };
  try {
    const raw = await request.text();
    if (raw.length > 1024) return reply({ message: "Invalid request." }, 400);
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value))
      return reply({ message: "Invalid request." }, 400);
    body = value;
  } catch { return reply({ message: "Invalid request." }, 400); }

  if (body.action === "logout") {
    const response = reply({ ok: true });
    response.cookies.set(MEMBER_SESSION, "", { ...sessionCookie, maxAge: 0 });
    response.cookies.set(FIRST_PREVIEW_CUSTOMER_ACCESS_COOKIE_NAME, "", { ...sessionCookie, sameSite:"strict", maxAge:0 });
    return response;
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : null;
  if (!validMemberEmail(email)) return reply({ message: "Enter a valid email." }, 400);

  if (!membershipEmailAllowed(email)) return reply({ code:"invitation_required",message: "Membership is currently limited to invited testers." }, 403);
  try {
    if (body.action === "send" || body.action === "send-reset") {
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: body.action==="send" } });
      if (error) {
        const limited=error.status===429||error.code==="over_email_send_rate_limit";
        return reply({code:limited?"email_rate_limited":"email_send_failed",message:limited?"Too many verification attempts. Try again later.":"Unable to send verification email."},limited?429:503);
      }
      return reply({ ok: true, retryAfterSeconds:60 });
    }
    const settingPassword=body.action==="verify-password";
    const passwordLogin=body.action==="password";
    const password=typeof body.password==="string"?body.password:"";
    if((settingPassword||passwordLogin)&&(password.length<10||password.length>72||Buffer.byteLength(password,"utf8")>72))
      return reply({message:"Use a password of 10–72 characters (at most 72 UTF-8 bytes)."},400);
    if(!passwordLogin&&((body.action!=="verify"&&!settingPassword)||!isMemberEmailOtp(body.code)))
      return reply({ message: "Enter the full code from your email." }, 400);
    const {data,error}=passwordLogin
      ? await client.auth.signInWithPassword({email,password})
      : await client.auth.verifyOtp({email,token:String(body.code),type:"email"});
    if (error || !data.session || !data.user?.email_confirmed_at)
      return reply({code:passwordLogin?"invalid_credentials":"invalid_or_expired_code",message: "Sign-in credentials invalid or expired." }, 401);
    if(settingPassword){
      const changed=await client.auth.updateUser({password});
      if(changed.error||changed.data.user?.id!==data.user.id) return reply({code:"password_update_failed",message:"Unable to set password. Request a fresh email code."},400);
    }
    const response = reply({ ok: true });
    response.cookies.set(FIRST_PREVIEW_CUSTOMER_ACCESS_COOKIE_NAME, "", { ...sessionCookie, sameSite:"strict", maxAge:0 });
    response.cookies.set(MEMBER_SESSION, data.session.access_token, {
      ...sessionCookie, maxAge: Math.max(0, Math.min(3600, data.session.expires_in)),
    });
    return response;
  } catch { return reply({ message: "Membership unavailable." }, 503); }
}
