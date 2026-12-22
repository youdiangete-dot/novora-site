import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { designCreditHttp } from "../../../lib/server/design-credit-http";
import { DESIGN_ONE } from "../../../lib/server/design-credit-checkout";
import { creditCheckoutRepository, saveCreditDraftSnapshot } from "../../../lib/server/design-credit-repository";
import { membershipEmailAllowed, membershipEnvironmentBound, MEMBER_SESSION,
  verifyMemberToken } from "../../../lib/server/membership-session";
import { validateReferenceSubmission } from "../../../lib/server/reference-submission";
import { validateConceptBriefSubmission } from "../../../lib/server/concept-brief-validation";
import { createPrepareHostedCheckout } from "../../../lib/server/prepare.mjs";
import { createMpgSandbox } from "../../../lib/server/mpg.mjs";
import { bindSandboxMerchantOrderReference } from "../../../lib/server/design-credit-provider-reference";
import { readDesignCreditMpgSettings } from "../../../lib/server/design-credit-mpg-config";
export const runtime = "nodejs";
const handlers = designCreditHttp({
  enabled: () => process.env.VERCEL_ENV === "production" &&
    process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED === "true" &&
    membershipEnvironmentBound(),
  member: async (request) => {
    const session = await verifyMemberToken((request as NextRequest).cookies.get(MEMBER_SESSION)?.value);
    return session && membershipEmailAllowed(session.email) && session.email === "youdiangete@gmail.com" ? session : null;
  },
  id: randomUUID,
  validate: validateConceptBriefSubmission,
  save: async(member,id,revision,payload) => {
    const references=await validateReferenceSubmission(payload,[]);
    if(!references.ok || references.count!==0)return false;
    return saveCreditDraftSnapshot(member,id,revision,payload);
  },
  begin: async (member, draft, sku, origin) => {
    const cfg = readDesignCreditMpgSettings();
    if (!cfg || sku !== DESIGN_ONE.sku || origin !== cfg.shopOrigin) return null;
    return createPrepareHostedCheckout({
      scope:{provider:"newebpay",merchant:cfg.merchantId,environment:"production"},product:DESIGN_ONE,
      adapter:createMpgSandbox(cfg), orders:creditCheckoutRepository,
      bindReference:bindSandboxMerchantOrderReference, shopOrigin:cfg.shopOrigin,
    })({memberId:member.id,draft,origin});
  },
  status: async (member,key) => {
    const order = await creditCheckoutRepository.findOwnedOrder(member.id,key);
    return order ? {orderId:order.id,state:order.state,draft:order.draft} : null;
  },
});
export const GET = handlers.GET;
export const POST = handlers.POST;
