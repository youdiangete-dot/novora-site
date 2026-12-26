import { randomBytes, randomUUID } from 'node:crypto';
import { createSupabaseAdminClientOrNull } from '../server/supabase';
import { resolveStudioPaidCreditEnvironment, type PaidCreditEnvironment } from './paid-credit';

export type StudioPackOrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';

export type StudioPackOrderRecord = {
  orderId: string;
  memberId: string;
  provider: 'newebpay' | 'stripe' | 'paypal' | 'manual_test';
  environment: PaidCreditEnvironment;
  sku: string;
  currency: 'TWD' | 'USD';
  amountMinor: number;
  unitsGranted: number;
  unitsUsed: number;
  unitsReserved: number;
  status: StudioPackOrderStatus;
  merchantOrderRef: string | null;
  providerTransactionId: string | null;
  locale: 'en' | 'zh-TW';
  createdAt: string;
  paidAt: string | null;
};

export type StudioPackSettleResult = 'credited' | 'duplicate' | 'conflict' | 'rejected';

type StudioPackUsageRecord = {
  usageId: string;
  orderId: string;
  memberId: string;
  jobId: string | null;
  state: 'reserved' | 'used' | 'returned';
  createdAt: string;
  settledAt: string | null;
};

export function isStudioPackSchemaMissingError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { code?: unknown; message?: unknown };
  const code = typeof e.code === 'string' ? e.code : '';
  const msg = typeof e.message === 'string' ? e.message : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === '42883' ||
    code === 'PGRST202' ||
    /does not exist|could not find the (?:table|function)/i.test(msg)
  );
}

/** Pure in-memory ledger mirroring the Stage 2 Postgres RPC semantics for zero-cost acceptance testing. */
export function createInMemoryStudioPackLedger() {
  const orders = new Map<string, StudioPackOrderRecord>();
  const usages = new Map<string, StudioPackUsageRecord>();
  const byMerchantRef = new Map<string, string>();
  const byProviderTx = new Map<string, string>();

  return {
    orders,
    usages,
    createPendingOrder(input: {
      memberId: string;
      provider: StudioPackOrderRecord['provider'];
      environment: PaidCreditEnvironment;
      sku: string;
      currency: 'TWD' | 'USD';
      amountMinor: number;
      unitsGranted: number;
      locale: 'en' | 'zh-TW';
      merchantOrderRef?: string;
    }): StudioPackOrderRecord {
      const orderId = randomUUID();
      const merchantOrderRef = input.merchantOrderRef ?? randomBytes(10).toString('hex').toUpperCase();
      if (byMerchantRef.has(merchantOrderRef)) {
        throw new Error('Duplicate merchant_order_ref');
      }
      const row: StudioPackOrderRecord = {
        orderId,
        memberId: input.memberId,
        provider: input.provider,
        environment: input.environment,
        sku: input.sku,
        currency: input.currency,
        amountMinor: input.amountMinor,
        unitsGranted: input.unitsGranted,
        unitsUsed: 0,
        unitsReserved: 0,
        status: 'pending',
        merchantOrderRef,
        providerTransactionId: null,
        locale: input.locale,
        createdAt: new Date().toISOString(),
        paidAt: null,
      };
      orders.set(orderId, row);
      byMerchantRef.set(merchantOrderRef, orderId);
      return { ...row };
    },

    settlePayment(input: {
      merchantOrderRef: string;
      provider: StudioPackOrderRecord['provider'];
      environment: PaidCreditEnvironment;
      transactionId: string;
      amountMinor: number;
      currency: 'TWD' | 'USD';
    }): StudioPackSettleResult {
      const orderId = byMerchantRef.get(input.merchantOrderRef);
      if (!orderId) return 'rejected';
      const order = orders.get(orderId);
      if (!order) return 'rejected';
      if (
        order.provider !== input.provider ||
        order.environment !== input.environment ||
        order.amountMinor !== input.amountMinor ||
        order.currency !== input.currency
      ) {
        return 'rejected';
      }
      if (order.status === 'paid') {
        return order.providerTransactionId === input.transactionId ? 'duplicate' : 'conflict';
      }
      if (order.status !== 'pending') return 'conflict';
      const txKey = `${input.provider}:${input.environment}:${input.transactionId}`;
      const existingOrder = byProviderTx.get(txKey);
      if (existingOrder && existingOrder !== order.orderId) return 'conflict';
      order.status = 'paid';
      order.providerTransactionId = input.transactionId;
      order.paidAt = new Date().toISOString();
      byProviderTx.set(txKey, order.orderId);
      return 'credited';
    },

    countAvailableUnits(memberId: string, environment: PaidCreditEnvironment): number {
      let total = 0;
      for (const order of orders.values()) {
        if (order.memberId === memberId && order.environment === environment && order.status === 'paid') {
          total += Math.max(0, order.unitsGranted - order.unitsUsed - order.unitsReserved);
        }
      }
      return total;
    },

    reserveUnit(
      memberId: string,
      environment: PaidCreditEnvironment,
      usageId: string = randomUUID(),
      jobId: string | null = null,
    ): { orderId: string; usageId: string } | null {
      const candidates = Array.from(orders.values())
        .filter(
          (o) =>
            o.memberId === memberId &&
            o.environment === environment &&
            o.status === 'paid' &&
            o.unitsUsed + o.unitsReserved < o.unitsGranted,
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const picked = candidates[0];
      if (!picked || usages.has(usageId)) return null;
      picked.unitsReserved += 1;
      usages.set(usageId, {
        usageId,
        orderId: picked.orderId,
        memberId,
        jobId,
        state: 'reserved',
        createdAt: new Date().toISOString(),
        settledAt: null,
      });
      return { orderId: picked.orderId, usageId };
    },

    settleUnit(usageId: string, nextState: 'used' | 'returned'): boolean {
      const usage = usages.get(usageId);
      if (!usage || usage.state !== 'reserved') return false;
      const order = orders.get(usage.orderId);
      if (!order) return false;
      usage.state = nextState;
      usage.settledAt = new Date().toISOString();
      order.unitsReserved = Math.max(0, order.unitsReserved - 1);
      if (nextState === 'used') {
        order.unitsUsed += 1;
      }
      return true;
    },

    getOrderForMember(memberId: string, orderId: string): StudioPackOrderRecord | null {
      const order = orders.get(orderId);
      if (!order || order.memberId !== memberId) return null;
      return { ...order };
    },
  };
}

function mapOrderRow(row: Record<string, unknown>): StudioPackOrderRecord {
  return {
    orderId: String(row.order_id),
    memberId: String(row.member_id),
    provider: row.provider as StudioPackOrderRecord['provider'],
    environment: row.environment === 'production' ? 'production' : 'sandbox',
    sku: String(row.sku),
    currency: row.currency === 'USD' ? 'USD' : 'TWD',
    amountMinor: Number(row.amount_minor ?? 0),
    unitsGranted: Number(row.units_granted ?? 0),
    unitsUsed: Number(row.units_used ?? 0),
    unitsReserved: Number(row.units_reserved ?? 0),
    status: row.status as StudioPackOrderStatus,
    merchantOrderRef: row.merchant_order_ref ? String(row.merchant_order_ref) : null,
    providerTransactionId: row.provider_transaction_id ? String(row.provider_transaction_id) : null,
    locale: row.locale === 'en' ? 'en' : 'zh-TW',
    createdAt: String(row.created_at),
    paidAt: row.paid_at ? String(row.paid_at) : null,
  };
}

export async function createStudioPackOrder(input: {
  memberId: string;
  provider: StudioPackOrderRecord['provider'];
  sku: string;
  currency: 'TWD' | 'USD';
  amountMinor: number;
  unitsGranted: number;
  locale: 'en' | 'zh-TW';
  environment?: PaidCreditEnvironment;
}): Promise<{ order: StudioPackOrderRecord } | { error: string; code: 'STUDIO_PACKS_SCHEMA_PENDING' | 'STORAGE_UNAVAILABLE' }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    return { error: 'Studio pack storage unavailable.', code: 'STORAGE_UNAVAILABLE' };
  }
  const merchantOrderRef = `NP${randomBytes(9).toString('hex').toUpperCase()}`;
  const environment = input.environment ?? resolveStudioPaidCreditEnvironment();
  const { data, error } = await db
    .from('novora_studio_pack_orders')
    .insert({
      member_id: input.memberId,
      provider: input.provider,
      environment,
      sku: input.sku,
      currency: input.currency,
      amount_minor: input.amountMinor,
      units_granted: input.unitsGranted,
      merchant_order_ref: merchantOrderRef,
      locale: input.locale,
      status: 'pending',
    })
    .select('*')
    .single();
  if (error || !data) {
    if (isStudioPackSchemaMissingError(error)) {
      return { error: 'Studio pack tables are pending SQL migration.', code: 'STUDIO_PACKS_SCHEMA_PENDING' };
    }
    return { error: 'Unable to create studio pack order.', code: 'STORAGE_UNAVAILABLE' };
  }
  return { order: mapOrderRow(data as Record<string, unknown>) };
}

export async function settleStudioPackPayment(input: {
  merchantOrderRef: string;
  provider: StudioPackOrderRecord['provider'];
  environment: PaidCreditEnvironment;
  transactionId: string;
  amountMinor: number;
  currency: 'TWD' | 'USD';
}): Promise<StudioPackSettleResult> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) throw new Error('Studio pack storage unavailable.');
  const { data, error } = await db.rpc('novora_studio_pack_settle_payment', {
    p_merchant_ref: input.merchantOrderRef,
    p_provider: input.provider,
    p_environment: input.environment,
    p_transaction_id: input.transactionId,
    p_amount_minor: input.amountMinor,
    p_currency: input.currency,
  });
  if (error || !['credited', 'duplicate', 'conflict', 'rejected'].includes(String(data))) {
    throw new Error('Unable to settle studio pack payment.');
  }
  return data as StudioPackSettleResult;
}

export async function countStudioPackAvailableUnits(
  memberId: string,
  environment: PaidCreditEnvironment = resolveStudioPaidCreditEnvironment(),
): Promise<number> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return 0;
  try {
    const { data, error } = await db
      .from('novora_studio_pack_orders')
      .select('units_granted, units_used, units_reserved')
      .eq('member_id', memberId)
      .eq('environment', environment)
      .eq('status', 'paid');
    if (error || !data?.length) return 0;
    let total = 0;
    for (const row of data) {
      total += Math.max(0, Number(row.units_granted ?? 0) - Number(row.units_used ?? 0) - Number(row.units_reserved ?? 0));
    }
    return total;
  } catch {
    return 0;
  }
}

export async function reserveStudioPackUnit(
  memberId: string,
  jobId: string | null = null,
  environment: PaidCreditEnvironment = resolveStudioPaidCreditEnvironment(),
): Promise<{ orderId: string; usageId: string } | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const usageId = randomUUID();
  const { data, error } = await db.rpc('novora_studio_pack_reserve_unit', {
    p_member: memberId,
    p_environment: environment,
    p_usage_id: usageId,
    p_job_id: jobId,
  });
  if (error) {
    if (isStudioPackSchemaMissingError(error)) return null;
    throw new Error('Unable to reserve studio pack unit.');
  }
  if (typeof data === 'string' && data.length > 0) {
    return { orderId: data, usageId };
  }
  return null;
}

export async function settleStudioPackUnit(
  usageId: string,
  ok: boolean,
): Promise<boolean> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return false;
  const { data, error } = await db.rpc('novora_studio_pack_settle_unit', {
    p_usage_id: usageId,
    p_next_state: ok ? 'used' : 'returned',
  });
  if (error) {
    if (isStudioPackSchemaMissingError(error)) return false;
    throw new Error('Unable to settle studio pack unit.');
  }
  return data === true;
}

export async function getStudioPackOrderForMember(
  memberId: string,
  orderId: string,
): Promise<StudioPackOrderRecord | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const { data, error } = await db
    .from('novora_studio_pack_orders')
    .select('*')
    .eq('order_id', orderId)
    .eq('member_id', memberId)
    .maybeSingle();
  if (error || !data) return null;
  return mapOrderRow(data as Record<string, unknown>);
}

export async function listMemberStudioPackOrders(
  memberId: string,
  limit = 10,
): Promise<StudioPackOrderRecord[]> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return [];
  try {
    const { data, error } = await db
      .from('novora_studio_pack_orders')
      .select('*')
      .eq('member_id', memberId)
      .order('created_at', { ascending: false })
      .limit(Math.max(1, Math.min(30, limit)));
    if (error || !data?.length) return [];
    return data.map((row) => mapOrderRow(row as Record<string, unknown>));
  } catch {
    return [];
  }
}
