import "server-only";
import { createSupabasePublicServerClientOrNull } from "./supabase";
const VERIFIED_ISOLATED_SUPABASE_ORIGIN = "https://dibpksbbzjczpjusujwk.supabase.co";

export function membershipEnvironmentBound() {
  if (process.env.VERCEL_ENV !== "preview") return true;
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin === VERIFIED_ISOLATED_SUPABASE_ORIGIN;
  } catch { return false; }
}

export const MEMBER_SESSION = "__Host-novora-member";
export function getMembershipClient() {
  return membershipRequired() && membershipEnvironmentBound()
    ? createSupabasePublicServerClientOrNull() : null;
}
export function validMemberEmail(email: unknown): email is string {
  return typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function membershipRequired() {
  return process.env.NOVORA_MEMBERSHIP_ENABLED === "true";
}

export async function verifyMemberToken(token?: string | null) {
  const client = getMembershipClient();
  if (!client || !token || token.length > 4096) return null;
  const { data, error } = await client.auth.getUser(token);
  const user = data?.user;
  return !error && user?.email_confirmed_at && validMemberEmail(user.email)
    ? { id: user.id, email: user.email.trim().toLowerCase() }
    : null;
}
