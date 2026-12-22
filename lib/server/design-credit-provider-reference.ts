import "server-only";
import { randomBytes } from "node:crypto";
import { membershipEnvironmentBound } from "./membership-session";
import { createSupabaseAdminClientOrNull } from "./supabase";

function client() {
  if (process.env.VERCEL_ENV !== "production" ||
      process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED !== "true" ||
      !membershipEnvironmentBound()) throw new Error("Isolated payment unavailable");
  const db = createSupabaseAdminClientOrNull();
  if (!db) throw new Error("Isolated payment database unavailable");
  return db;
}

export async function bindSandboxMerchantOrderReference(memberId: string, orderId: string, merchant: string) {
  const db = client();
  const { data, error } = await db.rpc("novora_credit_bind_provider_reference", {
    p_member: memberId, p_order: orderId, p_provider: "newebpay",
    p_merchant: merchant, p_ref: randomBytes(10).toString("hex").toUpperCase(),
  });
  if (error) throw new Error("Sandbox payment reference unavailable");
  return typeof data === "string" ? data : null;
}

// For an already authenticated provider notification only. This lookup never
// settles an order and never returns customer or draft information.
export async function findSandboxOrderForVerifiedNotice(merchant: string, ref: string) {
  if (!/^[A-F0-9]{20}$/.test(ref)) return null;
  const { data, error } = await client().from("novora_credit_provider_reference")
    .select("order_id").eq("provider", "newebpay").eq("merchant", merchant)
    .eq("environment", "production").eq("merchant_order_ref", ref).maybeSingle();
  if (error) throw new Error("Sandbox payment reference unavailable");
  return typeof data?.order_id === "string" ? data.order_id : null;
}
