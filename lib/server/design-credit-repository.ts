import "server-only";
import { DESIGN_ONE, type CreditCheckoutRepository, type CreditOrder,
  type GrantResult } from "./design-credit-checkout";
import { membershipEnvironmentBound } from "./membership-session";
import { createSupabaseAdminClientOrNull } from "./supabase";

function admin() {
  if (process.env.VERCEL_ENV !== "production" || process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED !== "true" || !membershipEnvironmentBound()) throw Error("Sandbox member database binding not verified");
  const c = createSupabaseAdminClientOrNull();
  if (!c) throw Error("Sandbox design-credit database unavailable");
  return c;
}

// Only call from a server handler after verifying membership and validating draft input.
export async function saveCreditDraftSnapshot(memberId: string, draftId: string,
  revision: string, payload: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await admin().rpc("novora_credit_save_snapshot", {
    p_member: memberId, p_draft: draftId, p_revision: revision, p_payload: payload,
  });
  if (error || typeof data !== "boolean") throw Error("Design draft snapshot unavailable");
  return data;
}

export const creditCheckoutRepository: CreditCheckoutRepository = {
  async createPendingForOwnedDraft(memberId, draft, scope, product) {
    if (scope.environment !== "production" || product !== DESIGN_ONE) return null;
    const { data, error } = await admin().rpc("novora_credit_create_order", {
      p_member: memberId, p_draft: draft.id, p_revision: draft.revision,
      p_provider: scope.provider, p_merchant: scope.merchant,
    });
    if (error) throw Error("Design order unavailable");
    return typeof data === "string" ? findOwnedOrder(memberId, data) : null;
  },
  findOwnedOrder,
  async settleAndPostGrant(e) {
    const { data, error } = await admin().rpc("novora_credit_settle", {
      p_order: e.orderId, p_provider: e.provider, p_merchant: e.merchant,
      p_environment: e.environment, p_transaction: e.providerTransaction,
      p_amount_minor: e.amountMinor, p_currency: e.currency,
    });
    if (error || !["credited", "duplicate", "conflict", "rejected"].includes(data))
      throw Error("Design credit settlement unavailable");
    return data as GrantResult;
  },
};

async function findOwnedOrder(memberId: string, orderId: string): Promise<CreditOrder | null> {
  const db = admin();
  const { data, error } = await db.from("novora_credit_order")
    .select("id,member_id,draft_id,revision,provider,merchant,environment,sku,amount_minor,currency")
    .eq("id", orderId).eq("member_id", memberId).eq("environment", "production").maybeSingle();
  if (error) throw Error("Design order unavailable");
  if (!data || data.environment !== "production" || data.sku !== DESIGN_ONE.sku ||
    data.amount_minor !== DESIGN_ONE.amountMinor || data.currency !== DESIGN_ONE.currency) return null;
  const grant = await db.from("novora_credit_grant")
    .select("provider_transaction").eq("order_id", orderId).maybeSingle();
  if (grant.error) throw Error("Design credit status unavailable");
  return {
    id: data.id, memberId: data.member_id, draft: { id: data.draft_id, revision: data.revision },
    environment: "production", provider: data.provider, merchant: data.merchant, product: DESIGN_ONE,
    state: grant.data ? "settled" : "pending",
    ...(grant.data ? { providerTransaction: grant.data.provider_transaction } : {}),
  };
}
