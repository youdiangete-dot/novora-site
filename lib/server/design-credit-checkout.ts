/** One-time design checkout. Never use the quotation or CAD payment pipeline. */
export const DESIGN_ONE = Object.freeze({
  sku: 'design-one-v1', amountMinor: 13_000, currency: 'TWD', units: 1,
} as const);

type Member = Readonly<{ id: string }>;
type Draft = Readonly<{ id: string; revision: string }>;
type Scope = Readonly<{ provider: string; merchant: string; environment: 'production' }>;
export type CreditOrder = Scope & Readonly<{
  id: string; memberId: string; draft: Draft; product: typeof DESIGN_ONE;
  state: 'pending' | 'settled'; providerTransaction?: string;
}>;
export type VerifiedSettlement = Scope & Readonly<{
  orderId: string; providerTransaction: string; amountMinor: number;
  currency: string; status: 'settled';
}>;
export type GrantResult = 'credited' | 'duplicate' | 'conflict' | 'rejected';

export interface CreditCheckoutRepository {
  /** Single transaction: ownership + revision check, then idempotent insert.
   * Enforce unique (member,draft,revision,sku,scope); no duplicate launch.
   * Do not use localStorage/sessionStorage as ownership proof. */
  createPendingForOwnedDraft(memberId: string, draft: Draft, scope: Scope,
    product: typeof DESIGN_ONE): Promise<CreditOrder | null>;
  findOwnedOrder(memberId: string, orderId: string): Promise<CreditOrder | null>;
  /** Single transaction: lock order, validate scope/amount/currency again, enforce
   * unique (provider,merchant,environment,transaction) and unique grant per order,
   * append +1 then mark settled. Never increment from browser return. */
  settleAndPostGrant(event: VerifiedSettlement): Promise<GrantResult>;
}
export interface SandboxVerifier {
  /** Server-owned adapter; must validate merchant response per current provider spec. */
  verify(input: unknown): Promise<VerifiedSettlement | null>;
}

export function wholeTwdAmount(minor: number): number {
  if (!Number.isSafeInteger(minor) || minor < 100 || minor % 100 !== 0)
    throw new RangeError('TWD checkout requires whole positive dollars');
  return minor / 100;
}

export function sandboxCreditCheckout(repo: CreditCheckoutRepository, scope: Scope,
  verifier: SandboxVerifier) {
  if (scope.environment !== 'production' || !scope.merchant || !scope.provider)
    throw new Error('Sandbox credit checkout is not configured');
  return {
    async begin(member: Member | null, draft: Draft, sku: string) {
      if (!member || !draft.id || !draft.revision || sku !== DESIGN_ONE.sku) return null;
      const order = await repo.createPendingForOwnedDraft(member.id, draft, scope, DESIGN_ONE);
      if (!order || order.memberId !== member.id || order.draft.id !== draft.id ||
        order.draft.revision !== draft.revision || order.product.sku !== DESIGN_ONE.sku ||
        order.product.amountMinor !== DESIGN_ONE.amountMinor ||
        order.product.currency !== DESIGN_ONE.currency || order.product.units !== 1 ||
        order.environment !== scope.environment || order.provider !== scope.provider ||
        order.merchant !== scope.merchant) return null;
      return { orderId: order.id, amountTwd: wholeTwdAmount(DESIGN_ONE.amountMinor),
        state: order.state };
    },
    async readReturn(member: Member | null, orderId: string) {
      if (!member || !orderId) return null;
      const order = await repo.findOwnedOrder(member.id, orderId);
      if (!order || order.memberId !== member.id) return null;
      return { orderId: order.id, state: order.state, draft: order.draft };
    },
    async receiveNotification(input: unknown): Promise<GrantResult> {
      const event = await verifier.verify(input);
      if (!event || event.status !== 'settled' || event.environment !== 'production' ||
        event.provider !== scope.provider || event.merchant !== scope.merchant ||
        event.amountMinor !== DESIGN_ONE.amountMinor ||
        event.currency !== DESIGN_ONE.currency || !event.orderId || !event.providerTransaction)
        return 'rejected';
      return repo.settleAndPostGrant(event);
    },
  };
}
