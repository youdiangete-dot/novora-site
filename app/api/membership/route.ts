import { NextRequest, NextResponse } from "next/server";
import { isMemberEmailOtp } from "../../../lib/membership-email-otp";
import { getMembershipClient, membershipEmailAllowed, MEMBER_SESSION, validMemberEmail, verifyMemberToken } from "../../../lib/server/membership-session";

const reply = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "Vary": "Cookie" } });
import { createSupabaseAdminClientOrNull } from "../../../lib/server/supabase";
const sessionCookie = { path: "/", secure: true, httpOnly: true, sameSite: "lax" } as const;

export async function GET(request: NextRequest) {
  const client = getMembershipClient();
  if (!client) return reply({ enabled: false, authenticated: false });
  const token = request.cookies.get(MEMBER_SESSION)?.value;
  if (!token) return reply({ enabled: true, authenticated: false });
  try {
    const member = await verifyMemberToken(token);
    if (!member || !membershipEmailAllowed(member.email)) return reply({enabled:true, authenticated:false});
    const db = createSupabaseAdminClientOrNull();
    const profile: { name?: string; phone?: string; country?: string } = {};
    if (db) {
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
    return reply({enabled:true,authenticated:true,email:member.email,profile});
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

  let body: { action?: string; email?: unknown; code?: unknown };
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
    return response;
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : null;
  if (!validMemberEmail(email)) return reply({ message: "Enter a valid email." }, 400);

  if (!membershipEmailAllowed(email)) return reply({ message: "Membership is currently limited to invited testers." }, 403);
  try {
    if (body.action === "send") {
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) return reply({ message: "Unable to send a code. Try again later." }, 429);
      return reply({ ok: true });
    }
    if (body.action !== "verify" || !isMemberEmailOtp(body.code))
      return reply({ message: "Enter the full code from your email." }, 400);
    const { data, error } = await client.auth.verifyOtp({ email, token: body.code, type: "email" });
    if (error || !data.session || !data.user?.email_confirmed_at)
      return reply({ message: "Code invalid or expired." }, 401);
    const response = reply({ ok: true });
    response.cookies.set(MEMBER_SESSION, data.session.access_token, {
      ...sessionCookie, maxAge: Math.max(0, Math.min(3600, data.session.expires_in)),
    });
    return response;
  } catch { return reply({ message: "Membership unavailable." }, 503); }
}
