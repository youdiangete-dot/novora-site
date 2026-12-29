import { randomBytes, randomUUID } from 'node:crypto';
import { createSupabaseAdminClientOrNull } from '../server/supabase';
import { NOVORA_STUDIO_EMAIL } from './i18n';
import { composeStudioNoteWithPreview, parseStudioNoteWithPreview } from './cad-order-shared';
import type { CadPrecheckSnapshot } from './cad-precheck';

export type CadOrderStatus =
  | 'submitted'
  | 'needs_revision'
  | 'approved_awaiting_payment'
  | 'cad_paid_in_progress'
  | 'cad_preview_ready'
  | 'production_in_progress'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export type CadPaymentAttemptStatus = 'pending' | 'paid' | 'superseded' | 'failed' | 'anomaly';

export type CadPaymentAttemptRecord = {
  attemptId: string;
  orderId: string;
  provider: 'newebpay' | 'stripe';
  providerRef: string;
  currency: 'TWD' | 'USD';
  amountMinor: number;
  status: CadPaymentAttemptStatus;
  providerTransactionId: string | null;
  anomalyNote: string | null;
  createdAt: string;
  settledAt: string | null;
};

export type CadOrderRecord = {
  orderId: string;
  orderRef: string;
  inquiryId: string | null;
  cadReceipt: string;
  memberId: string | null;
  clientEmail: string;
  clientName: string | null;
  sketchId: string | null;
  assetId: string | null;
  title: string;
  locale: 'en' | 'zh-TW';
  currency: 'TWD' | 'USD';
  cadAmountMinor: number;
  cadSpec: CadPrecheckSnapshot;
  handoffText: string;
  status: CadOrderStatus;
  studioNote: string | null;
  stage2StoneDims: string | null;
  stage2MetalWeightG: string | null;
  stage2TotalQuoteMinor: number | null;
  clientCadConfirmedAt: string | null;
  provider: string | null;
  paidProviderRef: string | null;
  providerTransactionId: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  attempts?: CadPaymentAttemptRecord[];
};

export type CadSettleResult = 'paid' | 'duplicate' | 'conflict' | 'rejected';

export type CadStage2Balance = {
  totalQuoteMinor: number;
  cadCreditMinor: number;
  balanceDueMinor: number;
};

export type CadOrderAdminAction =
  | 'approve_for_payment'
  | 'withdraw_approval'
  | 'request_revision'
  | 'advance_stage'
  | 'cancel'
  | 'mark_refunded'
  | 'resend_email';

export type EmailSendResult = {
  status: 'sent' | 'failed' | 'unconfigured';
  resendMessageId: string | null;
};

const APP_ORIGIN = 'https://www.novora.design';
const STUDIO_STORAGE_BUCKET =
  process.env.SUPABASE_STORAGE_BUCKET_AI_SKETCHES?.trim() || 'novora-ai-sketches';

export const CAD_ORDER_STAGES: readonly {
  step: number;
  key: CadOrderStatus;
  zh: string;
  en: string;
}[] = [
  { step: 1, key: 'submitted', zh: '規格已送出・審核中', en: 'Submitted · Under Review' },
  { step: 2, key: 'approved_awaiting_payment', zh: '審核通過・待付款', en: 'Approved · Awaiting Payment' },
  { step: 3, key: 'cad_paid_in_progress', zh: '已付款・3D CAD 起版中', en: 'Paid · 3D CAD Drafting' },
  { step: 4, key: 'cad_preview_ready', zh: '3D 預覽與金重待定稿', en: '3D Preview & Quote Ready' },
  { step: 5, key: 'production_in_progress', zh: '倒模鑲嵌製作中', en: 'In Production' },
  { step: 6, key: 'completed', zh: '驗貨完成・已出貨', en: 'Completed · Shipped' },
];

export const CAD_PAID_STATUSES: ReadonlySet<CadOrderStatus> = new Set([
  'cad_paid_in_progress',
  'cad_preview_ready',
  'production_in_progress',
  'completed',
  'refunded',
]);

export function getCadOrderStageIndex(status: CadOrderStatus): number {
  switch (status) {
    case 'submitted':
    case 'needs_revision':
      return 1;
    case 'approved_awaiting_payment':
      return 2;
    case 'cad_paid_in_progress':
      return 3;
    case 'cad_preview_ready':
      return 4;
    case 'production_in_progress':
      return 5;
    case 'completed':
      return 6;
    default:
      return 0;
  }
}

export function isCadOrderSchemaMissingError(error: unknown): boolean {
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

export function isValidCadAmountMinor(currency: 'TWD' | 'USD', amountMinor: number): boolean {
  if (!Number.isSafeInteger(amountMinor)) return false;
  if (currency === 'TWD') {
    // NT$100 .. NT$50,000 (stored in minor units = TWD * 100)
    return amountMinor >= 10_000 && amountMinor <= 5_000_000 && amountMinor % 100 === 0;
  }
  // US$5.00 .. US$2,000.00
  return amountMinor >= 500 && amountMinor <= 200_000;
}

export function getDefaultCadAmountMinor(currency: 'TWD' | 'USD'): number {
  // Option B finalized baseline: TWD NT$1,299 (129900) / USD US$39.90 (3990)
  return currency === 'TWD' ? 129_900 : 3_990;
}

export function formatCadMinorAmount(currency: 'TWD' | 'USD', amountMinor: number): string {
  if (currency === 'TWD') {
    const twd = Math.round(amountMinor / 100);
    return `NT$${twd.toLocaleString('en-US')}`;
  }
  return `US$${(amountMinor / 100).toFixed(2)}`;
}

export function computeStage2Balance(
  order: Pick<CadOrderRecord, 'cadAmountMinor' | 'stage2TotalQuoteMinor' | 'status'>,
): CadStage2Balance | null {
  if (order.stage2TotalQuoteMinor === null || !Number.isSafeInteger(order.stage2TotalQuoteMinor)) {
    return null;
  }
  const cadCreditMinor = CAD_PAID_STATUSES.has(order.status) && order.status !== 'refunded'
    ? order.cadAmountMinor
    : 0;
  const balanceDueMinor = Math.max(0, order.stage2TotalQuoteMinor - cadCreditMinor);
  return {
    totalQuoteMinor: order.stage2TotalQuoteMinor,
    cadCreditMinor,
    balanceDueMinor,
  };
}

export function generateCadOrderRef(): string {
  return `CADORD-${randomBytes(4).toString('hex').toUpperCase()}`;
}

export function generateCadProviderRef(): string {
  // Strictly <= 22 chars, matching NewebPay MerchantOrderNo <= 30 [A-Za-z0-9_] rule.
  return `NVRCAD${randomBytes(8).toString('hex').toUpperCase()}`;
}

function mapOrderRow(row: Record<string, unknown>, attempts?: CadPaymentAttemptRecord[]): CadOrderRecord {
  return {
    orderId: String(row.order_id),
    orderRef: String(row.order_ref),
    inquiryId: typeof row.inquiry_id === 'string' ? row.inquiry_id : null,
    cadReceipt: String(row.cad_receipt),
    memberId: typeof row.member_id === 'string' ? row.member_id : null,
    clientEmail: String(row.client_email),
    clientName: typeof row.client_name === 'string' ? row.client_name : null,
    sketchId: typeof row.sketch_id === 'string' ? row.sketch_id : null,
    assetId: typeof row.asset_id === 'string' ? row.asset_id : null,
    title: String(row.title),
    locale: row.locale === 'zh-TW' ? 'zh-TW' : 'en',
    currency: row.currency === 'USD' ? 'USD' : 'TWD',
    cadAmountMinor: Number(row.cad_amount_minor),
    cadSpec: row.cad_spec as CadPrecheckSnapshot,
    handoffText: String(row.handoff_text),
    status: row.status as CadOrderStatus,
    studioNote: typeof row.studio_note === 'string' ? row.studio_note : null,
    stage2StoneDims: typeof row.stage2_stone_dims === 'string' ? row.stage2_stone_dims : null,
    stage2MetalWeightG: typeof row.stage2_metal_weight_g === 'string' ? row.stage2_metal_weight_g : null,
    stage2TotalQuoteMinor:
      typeof row.stage2_total_quote_minor === 'number' ? row.stage2_total_quote_minor : null,
    clientCadConfirmedAt:
      typeof row.client_cad_confirmed_at === 'string' ? row.client_cad_confirmed_at : null,
    provider: typeof row.provider === 'string' ? row.provider : null,
    paidProviderRef: typeof row.paid_provider_ref === 'string' ? row.paid_provider_ref : null,
    providerTransactionId:
      typeof row.provider_transaction_id === 'string' ? row.provider_transaction_id : null,
    approvedAt: typeof row.approved_at === 'string' ? row.approved_at : null,
    paidAt: typeof row.paid_at === 'string' ? row.paid_at : null,
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    ...(attempts ? { attempts } : {}),
  };
}

function mapAttemptRow(row: Record<string, unknown>): CadPaymentAttemptRecord {
  return {
    attemptId: String(row.attempt_id),
    orderId: String(row.order_id),
    provider: row.provider === 'stripe' ? 'stripe' : 'newebpay',
    providerRef: String(row.provider_ref),
    currency: row.currency === 'USD' ? 'USD' : 'TWD',
    amountMinor: Number(row.amount_minor),
    status: row.status as CadPaymentAttemptStatus,
    providerTransactionId:
      typeof row.provider_transaction_id === 'string' ? row.provider_transaction_id : null,
    anomalyNote: typeof row.anomaly_note === 'string' ? row.anomaly_note : null,
    createdAt: String(row.created_at),
    settledAt: typeof row.settled_at === 'string' ? row.settled_at : null,
  };
}

/** Pure in-memory store mirroring the Postgres schema & novora_cad_settle_payment RPC for zero-cost testing. */
export function createInMemoryCadOrderStore() {
  const orders = new Map<string, CadOrderRecord>();
  const attempts = new Map<string, CadPaymentAttemptRecord>();
  const byProviderRef = new Map<string, string>();

  const ownerKey = (memberId: string | null, email: string) =>
    memberId ?? email.trim().toLowerCase();

  return {
    orders,
    attempts,

    createOrReuse(input: {
      inquiryId?: string | null;
      cadReceipt: string;
      memberId?: string | null;
      clientEmail: string;
      clientName?: string | null;
      sketchId?: string | null;
      assetId?: string | null;
      title: string;
      locale: 'en' | 'zh-TW';
      currency: 'TWD' | 'USD';
      cadAmountMinor?: number;
      cadSpec: CadPrecheckSnapshot;
      handoffText: string;
    }): { order: CadOrderRecord; reused: boolean } {
      const normEmail = input.clientEmail.trim().toLowerCase();
      const targetKey = ownerKey(input.memberId ?? null, normEmail);
      for (const existing of orders.values()) {
        if (
          existing.status !== 'cancelled' &&
          ownerKey(existing.memberId, existing.clientEmail) === targetKey &&
          existing.cadReceipt === input.cadReceipt
        ) {
          return { order: { ...existing }, reused: true };
        }
      }
      const now = new Date().toISOString();
      const order: CadOrderRecord = {
        orderId: randomUUID(),
        orderRef: generateCadOrderRef(),
        inquiryId: input.inquiryId ?? null,
        cadReceipt: input.cadReceipt,
        memberId: input.memberId ?? null,
        clientEmail: normEmail,
        clientName: input.clientName ?? null,
        sketchId: input.sketchId ?? null,
        assetId: input.assetId ?? null,
        title: input.title,
        locale: input.locale,
        currency: input.currency,
        cadAmountMinor: input.cadAmountMinor ?? getDefaultCadAmountMinor(input.currency),
        cadSpec: input.cadSpec,
        handoffText: input.handoffText,
        status: 'submitted',
        studioNote: null,
        stage2StoneDims: null,
        stage2MetalWeightG: null,
        stage2TotalQuoteMinor: null,
        clientCadConfirmedAt: null,
        provider: null,
        paidProviderRef: null,
        providerTransactionId: null,
        approvedAt: null,
        paidAt: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      orders.set(order.orderId, order);
      return { order: { ...order }, reused: false };
    },

    listForMember(memberId: string, memberEmail: string): CadOrderRecord[] {
      const normEmail = memberEmail.trim().toLowerCase();
      const out: CadOrderRecord[] = [];
      for (const order of orders.values()) {
        if (order.memberId === null && order.clientEmail === normEmail) {
          order.memberId = memberId;
          order.updatedAt = new Date().toISOString();
        }
        if (order.memberId === memberId) {
          out.push({ ...order });
        }
      }
      return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    approveForPayment(orderId: string, opts?: { amountMinor?: number; studioNote?: string }): CadOrderRecord {
      const order = orders.get(orderId);
      if (!order) throw new Error('ORDER_NOT_FOUND');
      if (order.status !== 'submitted' && order.status !== 'needs_revision') {
        throw new Error('INVALID_STATE_FOR_APPROVE');
      }
      const nextAmt = opts?.amountMinor ?? order.cadAmountMinor;
      if (!isValidCadAmountMinor(order.currency, nextAmt)) {
        throw new Error('INVALID_CAD_AMOUNT');
      }
      order.cadAmountMinor = nextAmt;
      order.studioNote = opts?.studioNote?.trim() || order.studioNote;
      order.status = 'approved_awaiting_payment';
      order.approvedAt = new Date().toISOString();
      order.updatedAt = order.approvedAt;
      return { ...order };
    },

    withdrawApproval(orderId: string, studioNote?: string): CadOrderRecord {
      const order = orders.get(orderId);
      if (!order) throw new Error('ORDER_NOT_FOUND');
      if (order.status !== 'approved_awaiting_payment') {
        throw new Error('CANNOT_WITHDRAW_NON_APPROVED');
      }
      order.status = 'needs_revision';
      if (studioNote !== undefined) order.studioNote = studioNote.trim() || null;
      order.updatedAt = new Date().toISOString();
      for (const att of attempts.values()) {
        if (att.orderId === orderId && att.status === 'pending') {
          att.status = 'superseded';
          att.settledAt = order.updatedAt;
        }
      }
      return { ...order };
    },

    cancel(orderId: string): CadOrderRecord {
      const order = orders.get(orderId);
      if (!order) throw new Error('ORDER_NOT_FOUND');
      if (CAD_PAID_STATUSES.has(order.status)) {
        throw new Error('CANNOT_CANCEL_PAID_ORDER');
      }
      order.status = 'cancelled';
      order.updatedAt = new Date().toISOString();
      for (const att of attempts.values()) {
        if (att.orderId === orderId && att.status === 'pending') {
          att.status = 'superseded';
          att.settledAt = order.updatedAt;
        }
      }
      return { ...order };
    },

    createAttempt(orderId: string, provider: 'newebpay' | 'stripe'): CadPaymentAttemptRecord {
      const order = orders.get(orderId);
      if (!order) throw new Error('ORDER_NOT_FOUND');
      if (order.status !== 'approved_awaiting_payment') {
        throw new Error('ORDER_NOT_APPROVED');
      }
      if (provider === 'newebpay' && order.currency !== 'TWD') {
        throw new Error('CURRENCY_MISMATCH');
      }
      const providerRef = generateCadProviderRef();
      const attempt: CadPaymentAttemptRecord = {
        attemptId: randomUUID(),
        orderId,
        provider,
        providerRef,
        currency: order.currency,
        amountMinor: order.cadAmountMinor,
        status: 'pending',
        providerTransactionId: null,
        anomalyNote: null,
        createdAt: new Date().toISOString(),
        settledAt: null,
      };
      attempts.set(attempt.attemptId, attempt);
      byProviderRef.set(providerRef, attempt.attemptId);
      return { ...attempt };
    },

    settlePayment(input: {
      providerRef: string;
      provider: 'newebpay' | 'stripe';
      transactionId: string;
      amountMinor: number;
      currency: 'TWD' | 'USD';
    }): CadSettleResult {
      const attId = byProviderRef.get(input.providerRef);
      if (!attId) return 'rejected';
      const att = attempts.get(attId);
      if (!att) return 'rejected';
      if (att.provider !== input.provider || att.currency !== input.currency) return 'rejected';
      const order = orders.get(att.orderId);
      if (!order) return 'rejected';

      if (att.status === 'paid') {
        return att.providerTransactionId === input.transactionId ? 'duplicate' : 'conflict';
      }
      const now = new Date().toISOString();
      if (input.amountMinor !== att.amountMinor) {
        att.status = 'anomaly';
        att.providerTransactionId = att.providerTransactionId ?? input.transactionId;
        att.anomalyNote = 'amount_mismatch_vs_attempt';
        att.settledAt = now;
        return 'rejected';
      }
      if (CAD_PAID_STATUSES.has(order.status)) {
        if (order.providerTransactionId === input.transactionId) return 'duplicate';
        att.status = 'anomaly';
        att.providerTransactionId = input.transactionId;
        att.anomalyNote = 'duplicate_payment_after_paid';
        att.settledAt = now;
        return 'conflict';
      }
      if (order.status !== 'approved_awaiting_payment' || order.cadAmountMinor !== att.amountMinor) {
        att.status = 'anomaly';
        att.providerTransactionId = input.transactionId;
        att.anomalyNote = 'paid_after_status_or_amount_change';
        att.settledAt = now;
        return 'conflict';
      }
      att.status = 'paid';
      att.providerTransactionId = input.transactionId;
      att.settledAt = now;
      for (const other of attempts.values()) {
        if (other.orderId === order.orderId && other.attemptId !== att.attemptId && other.status === 'pending') {
          other.status = 'superseded';
          other.settledAt = now;
        }
      }
      order.status = 'cad_paid_in_progress';
      order.provider = input.provider;
      order.paidProviderRef = input.providerRef;
      order.providerTransactionId = input.transactionId;
      order.paidAt = now;
      order.updatedAt = now;
      return 'paid';
    },
  };
}

export async function createOrReuseCadOrder(input: {
  inquiryId?: string | null;
  cadReceipt: string;
  memberId?: string | null;
  clientEmail: string;
  clientName?: string | null;
  sketchId?: string | null;
  assetId?: string | null;
  title: string;
  locale: 'en' | 'zh-TW';
  currency: 'TWD' | 'USD';
  cadAmountMinor?: number;
  cadSpec: CadPrecheckSnapshot;
  handoffText: string;
}): Promise<{ order: CadOrderRecord | null; reused: boolean; schemaPending: boolean }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return { order: null, reused: false, schemaPending: true };

  const normEmail = input.clientEmail.trim().toLowerCase();
  const findExisting = async () => {
    let query = db
      .from('novora_cad_orders')
      .select('*')
      .eq('cad_receipt', input.cadReceipt)
      .neq('status', 'cancelled');
    query = input.memberId
      ? query.eq('member_id', input.memberId)
      : query.is('member_id', null).ilike('client_email', normEmail);
    const { data, error } = await query.limit(1).maybeSingle();
    if (error) {
      if (isCadOrderSchemaMissingError(error)) return { row: null, schemaPending: true };
      return { row: null, schemaPending: false };
    }
    return { row: data ? mapOrderRow(data as Record<string, unknown>) : null, schemaPending: false };
  };

  const pre = await findExisting();
  if (pre.schemaPending) return { order: null, reused: false, schemaPending: true };
  if (pre.row) return { order: pre.row, reused: true, schemaPending: false };

  const amountMinor = input.cadAmountMinor ?? getDefaultCadAmountMinor(input.currency);
  const { data, error } = await db
    .from('novora_cad_orders')
    .insert({
      order_ref: generateCadOrderRef(),
      inquiry_id: input.inquiryId ?? null,
      cad_receipt: input.cadReceipt,
      member_id: input.memberId ?? null,
      client_email: normEmail,
      client_name: input.clientName ?? null,
      sketch_id: input.sketchId ?? null,
      asset_id: input.assetId ?? null,
      title: input.title,
      locale: input.locale,
      currency: input.currency,
      cad_amount_minor: amountMinor,
      cad_spec: input.cadSpec,
      handoff_text: input.handoffText,
      status: 'submitted',
    })
    .select('*')
    .single();

  if (error) {
    if (isCadOrderSchemaMissingError(error)) return { order: null, reused: false, schemaPending: true };
    if (error.code === '23505') {
      const retry = await findExisting();
      if (retry.row) return { order: retry.row, reused: true, schemaPending: false };
    }
    throw new Error(error.message || 'CAD_ORDER_INSERT_FAILED');
  }
  return { order: mapOrderRow(data as Record<string, unknown>), reused: false, schemaPending: false };
}

export async function resubmitRevisedCadOrder(input: {
  orderId: string;
  memberId: string;
  memberEmail: string;
  inquiryId?: string | null;
  cadReceipt: string;
  title: string;
  cadSpec: CadPrecheckSnapshot;
  handoffText: string;
}): Promise<{ order: CadOrderRecord; revised: true } | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const current = await findCadOrderForMember(input.orderId, input.memberId, input.memberEmail);
  if (!current || current.status !== 'needs_revision') return null;

  const { data, error } = await db
    .from('novora_cad_orders')
    .update({
      inquiry_id: input.inquiryId ?? current.inquiryId,
      cad_receipt: input.cadReceipt,
      title: input.title,
      cad_spec: input.cadSpec,
      handoff_text: input.handoffText,
      status: 'submitted',
      updated_at: new Date().toISOString(),
    })
    .eq('order_id', current.orderId)
    .eq('status', 'needs_revision')
    .select('*')
    .maybeSingle();
  if (error || !data) return null;
  return { order: mapOrderRow(data as Record<string, unknown>), revised: true };
}

export async function listCadOrdersForMember(
  memberId: string,
  memberEmail: string,
): Promise<{ orders: CadOrderRecord[]; schemaPending: boolean }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return { orders: [], schemaPending: true };

  const normEmail = memberEmail.trim().toLowerCase();
  // Auto-claim any guest-submitted CAD orders matching the authenticated member's verified email.
  if (normEmail) {
    const claimRes = await db
      .from('novora_cad_orders')
      .update({ member_id: memberId, updated_at: new Date().toISOString() })
      .is('member_id', null)
      .ilike('client_email', normEmail);
    if (claimRes.error && isCadOrderSchemaMissingError(claimRes.error)) {
      return { orders: [], schemaPending: true };
    }
  }

  const { data, error } = await db
    .from('novora_cad_orders')
    .select('*')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    if (isCadOrderSchemaMissingError(error)) return { orders: [], schemaPending: true };
    throw new Error(error.message || 'CAD_ORDER_LIST_FAILED');
  }
  return {
    orders: (data ?? []).map((r) => mapOrderRow(r as Record<string, unknown>)),
    schemaPending: false,
  };
}

export async function findCadOrderForMember(
  orderId: string,
  memberId: string,
  memberEmail: string,
): Promise<CadOrderRecord | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;

  const { data, error } = await db
    .from('novora_cad_orders')
    .select('*')
    .eq('order_id', orderId)
    .maybeSingle();

  if (error || !data) return null;
  const order = mapOrderRow(data as Record<string, unknown>);
  const normEmail = memberEmail.trim().toLowerCase();
  if (order.memberId === null && order.clientEmail.toLowerCase() === normEmail) {
    const { data: claimed } = await db
      .from('novora_cad_orders')
      .update({ member_id: memberId, updated_at: new Date().toISOString() })
      .eq('order_id', orderId)
      .is('member_id', null)
      .select('*')
      .maybeSingle();
    if (claimed) return mapOrderRow(claimed as Record<string, unknown>);
    return { ...order, memberId };
  }
  return order.memberId === memberId ? order : null;
}

export async function listAllCadOrdersAdmin(): Promise<{
  orders: CadOrderRecord[];
  schemaPending: boolean;
}> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return { orders: [], schemaPending: true };

  const { data: orderRows, error } = await db
    .from('novora_cad_orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    if (isCadOrderSchemaMissingError(error)) return { orders: [], schemaPending: true };
    throw new Error(error.message || 'ADMIN_CAD_LIST_FAILED');
  }
  const ids = (orderRows ?? []).map((r) => String((r as Record<string, unknown>).order_id));
  const attemptsByOrder = new Map<string, CadPaymentAttemptRecord[]>();
  if (ids.length > 0) {
    const { data: attRows } = await db
      .from('novora_cad_payment_attempts')
      .select('*')
      .in('order_id', ids)
      .order('created_at', { ascending: false });
    for (const raw of attRows ?? []) {
      const att = mapAttemptRow(raw as Record<string, unknown>);
      const bucket = attemptsByOrder.get(att.orderId) ?? [];
      bucket.push(att);
      attemptsByOrder.set(att.orderId, bucket);
    }
  }
  return {
    orders: (orderRows ?? []).map((r) => {
      const rec = r as Record<string, unknown>;
      return mapOrderRow(rec, attemptsByOrder.get(String(rec.order_id)) ?? []);
    }),
    schemaPending: false,
  };
}

export async function findCadOrderAdmin(orderId: string): Promise<CadOrderRecord | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const { data, error } = await db
    .from('novora_cad_orders')
    .select('*')
    .eq('order_id', orderId)
    .maybeSingle();
  if (error || !data) return null;
  const { data: attRows } = await db
    .from('novora_cad_payment_attempts')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false });
  return mapOrderRow(
    data as Record<string, unknown>,
    (attRows ?? []).map((r) => mapAttemptRow(r as Record<string, unknown>)),
  );
}

export async function createCadPaymentAttempt(input: {
  orderId: string;
  provider: 'newebpay' | 'stripe';
  currency: 'TWD' | 'USD';
  amountMinor: number;
}): Promise<CadPaymentAttemptRecord> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) throw new Error('SUPABASE_UNAVAILABLE');
  const providerRef = generateCadProviderRef();
  const { data, error } = await db
    .from('novora_cad_payment_attempts')
    .insert({
      order_id: input.orderId,
      provider: input.provider,
      provider_ref: providerRef,
      currency: input.currency,
      amount_minor: input.amountMinor,
      status: 'pending',
    })
    .select('*')
    .single();
  if (error || !data) {
    throw new Error(error?.message || 'ATTEMPT_CREATE_FAILED');
  }
  return mapAttemptRow(data as Record<string, unknown>);
}

export async function settleCadOrderPayment(input: {
  providerRef: string;
  provider: 'newebpay' | 'stripe';
  transactionId: string;
  amountMinor: number;
  currency: 'TWD' | 'USD';
}): Promise<{ result: CadSettleResult; order: CadOrderRecord | null }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) throw new Error('SUPABASE_UNAVAILABLE');

  const { data, error } = await db.rpc('novora_cad_settle_payment', {
    p_provider_ref: input.providerRef,
    p_provider: input.provider,
    p_transaction_id: input.transactionId,
    p_amount_minor: input.amountMinor,
    p_currency: input.currency,
  });
  if (error) {
    throw new Error(error.message || 'CAD_SETTLE_RPC_FAILED');
  }
  const result: CadSettleResult =
    data === 'paid' || data === 'duplicate' || data === 'conflict' ? data : 'rejected';

  let order: CadOrderRecord | null = null;
  if (result === 'paid') {
    const { data: attRow } = await db
      .from('novora_cad_payment_attempts')
      .select('order_id')
      .eq('provider_ref', input.providerRef)
      .maybeSingle();
    if (attRow && typeof attRow.order_id === 'string') {
      order = await findCadOrderAdmin(attRow.order_id);
    }
  }
  return { result, order };
}

export async function adminTransitionCadOrder(input: {
  orderId: string;
  action: Exclude<CadOrderAdminAction, 'resend_email'>;
  cadAmountMinor?: number;
  studioNote?: string | null;
  targetStatus?: CadOrderStatus;
  stage2StoneDims?: string | null;
  stage2MetalWeightG?: string | null;
  stage2TotalQuoteMinor?: number | null;
  stage2PreviewUrl?: string | null;
}): Promise<{ ok: true; order: CadOrderRecord } | { ok: false; error: string; status: number }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return { ok: false, error: 'Database unavailable.', status: 503 };

  const current = await findCadOrderAdmin(input.orderId);
  if (!current) return { ok: false, error: 'Order not found.', status: 404 };
  const now = new Date().toISOString();

  if (input.action === 'approve_for_payment') {
    if (current.status !== 'submitted' && current.status !== 'needs_revision') {
      return { ok: false, error: 'Only submitted or revision-requested orders can be approved for payment.', status: 409 };
    }
    const nextAmt = input.cadAmountMinor ?? current.cadAmountMinor;
    if (!isValidCadAmountMinor(current.currency, nextAmt)) {
      return { ok: false, error: `Invalid ${current.currency} CAD fee amount.`, status: 400 };
    }
    const { data, error } = await db
      .from('novora_cad_orders')
      .update({
        status: 'approved_awaiting_payment',
        cad_amount_minor: nextAmt,
        studio_note: input.studioNote !== undefined ? (input.studioNote?.trim().slice(0, 600) || null) : current.studioNote,
        approved_at: now,
        updated_at: now,
      })
      .eq('order_id', current.orderId)
      .in('status', ['submitted', 'needs_revision'])
      .select('*')
      .maybeSingle();
    if (error || !data) return { ok: false, error: 'Failed to approve order (state may have changed).', status: 409 };
    return { ok: true, order: mapOrderRow(data as Record<string, unknown>, current.attempts) };
  }

  if (input.action === 'withdraw_approval') {
    if (current.status !== 'approved_awaiting_payment') {
      return { ok: false, error: 'Only orders awaiting payment can be withdrawn back for price/spec edits.', status: 409 };
    }
    const { data, error } = await db
      .from('novora_cad_orders')
      .update({
        status: 'needs_revision',
        studio_note: input.studioNote !== undefined ? (input.studioNote?.trim().slice(0, 600) || null) : current.studioNote,
        updated_at: now,
      })
      .eq('order_id', current.orderId)
      .eq('status', 'approved_awaiting_payment')
      .select('*')
      .maybeSingle();
    if (error || !data) return { ok: false, error: 'Order state changed; refresh before retrying.', status: 409 };
    await db
      .from('novora_cad_payment_attempts')
      .update({ status: 'superseded', settled_at: now })
      .eq('order_id', current.orderId)
      .eq('status', 'pending');
    const refreshed = await findCadOrderAdmin(current.orderId);
    return { ok: true, order: refreshed ?? mapOrderRow(data as Record<string, unknown>, current.attempts) };
  }

  if (input.action === 'request_revision') {
    if (current.status !== 'submitted' && current.status !== 'approved_awaiting_payment') {
      return { ok: false, error: 'Cannot request revision at this stage.', status: 409 };
    }
    const { data, error } = await db
      .from('novora_cad_orders')
      .update({
        status: 'needs_revision',
        studio_note: input.studioNote?.trim().slice(0, 600) || null,
        updated_at: now,
      })
      .eq('order_id', current.orderId)
      .in('status', ['submitted', 'approved_awaiting_payment'])
      .select('*')
      .maybeSingle();
    if (error || !data) return { ok: false, error: 'Failed to mark revision.', status: 409 };
    await db
      .from('novora_cad_payment_attempts')
      .update({ status: 'superseded', settled_at: now })
      .eq('order_id', current.orderId)
      .eq('status', 'pending');
    const refreshed = await findCadOrderAdmin(current.orderId);
    return { ok: true, order: refreshed ?? mapOrderRow(data as Record<string, unknown>, current.attempts) };
  }

  if (input.action === 'cancel') {
    if (CAD_PAID_STATUSES.has(current.status)) {
      return { ok: false, error: 'Paid orders cannot be cancelled; use mark_refunded after issuing the refund.', status: 409 };
    }
    const { data, error } = await db
      .from('novora_cad_orders')
      .update({
        status: 'cancelled',
        studio_note: input.studioNote !== undefined ? (input.studioNote?.trim().slice(0, 600) || null) : current.studioNote,
        updated_at: now,
      })
      .eq('order_id', current.orderId)
      .in('status', ['submitted', 'needs_revision', 'approved_awaiting_payment'])
      .select('*')
      .maybeSingle();
    if (error || !data) return { ok: false, error: 'Failed to cancel order.', status: 409 };
    await db
      .from('novora_cad_payment_attempts')
      .update({ status: 'superseded', settled_at: now })
      .eq('order_id', current.orderId)
      .eq('status', 'pending');
    const refreshed = await findCadOrderAdmin(current.orderId);
    return { ok: true, order: refreshed ?? mapOrderRow(data as Record<string, unknown>, current.attempts) };
  }

  if (input.action === 'mark_refunded') {
    if (!CAD_PAID_STATUSES.has(current.status) || current.status === 'refunded') {
      return { ok: false, error: 'Only paid orders can be marked refunded.', status: 409 };
    }
    const { data, error } = await db
      .from('novora_cad_orders')
      .update({
        status: 'refunded',
        studio_note: input.studioNote !== undefined ? (input.studioNote?.trim().slice(0, 600) || null) : current.studioNote,
        updated_at: now,
      })
      .eq('order_id', current.orderId)
      .select('*')
      .maybeSingle();
    if (error || !data) return { ok: false, error: 'Failed to update refund status.', status: 409 };
    return { ok: true, order: mapOrderRow(data as Record<string, unknown>, current.attempts) };
  }

  // advance_stage
  const allowedNext: Partial<Record<CadOrderStatus, CadOrderStatus[]>> = {
    cad_paid_in_progress: ['cad_preview_ready'],
    cad_preview_ready: ['production_in_progress'],
    production_in_progress: ['completed'],
  };
  const next = input.targetStatus;
  if (!next || !(allowedNext[current.status] ?? []).includes(next)) {
    return { ok: false, error: `Invalid stage transition from ${current.status} to ${String(next)}.`, status: 409 };
  }
  const updatePatch: Record<string, unknown> = {
    status: next,
    updated_at: now,
  };
  if (input.studioNote !== undefined || input.stage2PreviewUrl !== undefined) {
    const existingParsed = parseStudioNoteWithPreview(current.studioNote);
    const nextNoteText = input.studioNote !== undefined ? input.studioNote : existingParsed.noteText;
    const nextPreviewUrl =
      input.stage2PreviewUrl !== undefined ? input.stage2PreviewUrl : existingParsed.previewUrl;
    updatePatch.studio_note = composeStudioNoteWithPreview(nextNoteText, nextPreviewUrl);
  }
  if (input.stage2StoneDims !== undefined) updatePatch.stage2_stone_dims = input.stage2StoneDims?.trim().slice(0, 120) || null;
  if (input.stage2MetalWeightG !== undefined) updatePatch.stage2_metal_weight_g = input.stage2MetalWeightG?.trim().slice(0, 60) || null;
  if (input.stage2TotalQuoteMinor !== undefined) {
    if (input.stage2TotalQuoteMinor !== null && (!Number.isSafeInteger(input.stage2TotalQuoteMinor) || input.stage2TotalQuoteMinor < 0)) {
      return { ok: false, error: 'Invalid Stage 2 total quote.', status: 400 };
    }
    updatePatch.stage2_total_quote_minor = input.stage2TotalQuoteMinor;
  }
  if (next === 'completed') updatePatch.completed_at = now;

  const { data, error } = await db
    .from('novora_cad_orders')
    .update(updatePatch)
    .eq('order_id', current.orderId)
    .eq('status', current.status)
    .select('*')
    .maybeSingle();
  if (error || !data) return { ok: false, error: 'Stage transition failed.', status: 409 };
  return { ok: true, order: mapOrderRow(data as Record<string, unknown>, current.attempts) };
}

export async function clientConfirmCadPreview(
  orderId: string,
  memberId: string,
  memberEmail: string,
): Promise<{ ok: true; order: CadOrderRecord } | { ok: false; error: string; status: number }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return { ok: false, error: 'Database unavailable.', status: 503 };
  const current = await findCadOrderForMember(orderId, memberId, memberEmail);
  if (!current) return { ok: false, error: 'Order not found.', status: 404 };
  if (current.status !== 'cad_preview_ready') {
    return { ok: false, error: 'Order is not waiting for 3D preview sign-off.', status: 409 };
  }
  const now = new Date().toISOString();
  const { data, error } = await db
    .from('novora_cad_orders')
    .update({
      status: 'production_in_progress',
      client_cad_confirmed_at: now,
      updated_at: now,
    })
    .eq('order_id', current.orderId)
    .eq('status', 'cad_preview_ready')
    .select('*')
    .maybeSingle();
  if (error || !data) return { ok: false, error: 'Order state changed.', status: 409 };
  return { ok: true, order: mapOrderRow(data as Record<string, unknown>) };
}

export async function readCadSketchAssetAdmin(
  assetId: string,
): Promise<{ bytes: Buffer; mimeType: string } | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const { data: row, error } = await db
    .from('novora_studio_sketches')
    .select('storage_path')
    .eq('asset_id', assetId)
    .limit(1)
    .maybeSingle();
  if (error || !row || typeof row.storage_path !== 'string') return null;
  const { data: blob, error: dlError } = await db.storage
    .from(STUDIO_STORAGE_BUCKET)
    .download(row.storage_path);
  if (dlError || !blob) return null;
  const buf = Buffer.from(await blob.arrayBuffer());
  const lower = row.storage_path.toLowerCase();
  const mimeType = lower.endsWith('.jpg') || lower.endsWith('.jpeg')
    ? 'image/jpeg'
    : lower.endsWith('.webp')
      ? 'image/webp'
      : 'image/png';
  return { bytes: buf, mimeType };
}

async function sendResendEmail(payload: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<EmailSendResult> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.NOVORA_EMAIL_FROM?.trim();
  if (!resendKey || !emailFrom || !payload.to.trim()) {
    return { status: 'unconfigured', resendMessageId: null };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [payload.to.trim()],
        reply_to: payload.replyTo || process.env.NOVORA_EMAIL_REPLY_TO?.trim() || NOVORA_STUDIO_EMAIL,
        subject: payload.subject,
        text: payload.text,
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return { status: 'failed', resendMessageId: null };
    const json = (await res.json()) as { id?: unknown };
    return { status: 'sent', resendMessageId: typeof json.id === 'string' ? json.id : null };
  } catch {
    return { status: 'failed', resendMessageId: null };
  }
}

function memberCadOrdersUrl(locale: 'en' | 'zh-TW'): string {
  return locale === 'zh-TW'
    ? `${APP_ORIGIN}/zh-TW/membership#cad-orders`
    : `${APP_ORIGIN}/membership#cad-orders`;
}

export async function sendCadOrderApprovedEmail(order: CadOrderRecord): Promise<EmailSendResult> {
  const isTw = order.locale === 'zh-TW';
  const feeLabel = formatCadMinorAmount(order.currency, order.cadAmountMinor);
  const url = memberCadOrdersUrl(order.locale);
  const subject = isTw
    ? `【NOVORA】您的 CAD 規格已審核通過，請前往網站付款（${order.orderRef}）`
    : `NOVORA CAD Spec Approved — Proceed to Payment (${order.orderRef})`;
  const text = isTw
    ? [
        '您好，',
        '',
        `您的訂製工單「${order.title}」（編號 ${order.orderRef}）已由 NOVORA 工作室審核通過，確認結構可行並可安排 3D CAD 起版。`,
        `CAD 費用：${feeLabel}（未來全額折抵最終貨款）`,
        order.studioNote ? `工作室備註：${order.studioNote}` : null,
        '',
        '請點擊下方連結登入會員中心，在「我的訂製工單」完成站內付款：',
        url,
        '',
        '若您是透過訪客信箱送出，使用同一個電子信箱註冊／登入後系統會自動歸戶至您的帳號。',
        '如有任何問題歡迎直接回信聯繫我們。',
      ]
        .filter((l): l is string => l !== null)
        .join('\n')
    : [
        'Hello,',
        '',
        `Your bespoke CAD order "${order.title}" (Ref ${order.orderRef}) has been approved by NOVORA and is ready for 3D CAD drafting.`,
        `Castable 3D CAD Fee: ${feeLabel} (100% credited toward your final piece)`,
        order.studioNote ? `Studio Note: ${order.studioNote}` : null,
        '',
        'Please sign in to your membership page to review and proceed:',
        url,
        '',
        'If you have any questions, simply reply to this email.',
      ]
        .filter((l): l is string => l !== null)
        .join('\n');

  return sendResendEmail({ to: order.clientEmail, subject, text });
}

export async function sendCadOrderPaidEmails(order: CadOrderRecord): Promise<void> {
  const isTw = order.locale === 'zh-TW';
  const feeLabel = formatCadMinorAmount(order.currency, order.cadAmountMinor);
  const url = memberCadOrdersUrl(order.locale);
  const studioInbox = process.env.NOVORA_ADMIN_NOTIFICATION_EMAIL?.trim() || NOVORA_STUDIO_EMAIL;

  await Promise.allSettled([
    sendResendEmail({
      to: order.clientEmail,
      subject: isTw
        ? `【NOVORA】已收到 CAD 費用，進入 3D 起版製作（${order.orderRef}）`
        : `NOVORA CAD Payment Received — Drafting Started (${order.orderRef})`,
      text: isTw
        ? [
            '您好，',
            '',
            `我們已收到您為「${order.title}」（編號 ${order.orderRef}）支付的 CAD 費用 ${feeLabel}（交易序號：${order.providerTransactionId ?? '-'}）。`,
            '工作室已安排 3D CAD 起版師依您確認的規格製作，完成 3D 預覽與實測金重後將第一時間通知您回網站定稿。',
            '',
            `隨時查看進度：${url}`,
          ].join('\n')
        : [
            'Hello,',
            '',
            `We have received your ${feeLabel} CAD payment for "${order.title}" (Ref ${order.orderRef}, Tx: ${order.providerTransactionId ?? '-'}).`,
            'Our CAD modeler is now drafting your piece. We will notify you as soon as the 3D preview and measured weight are ready.',
            '',
            `Track progress: ${url}`,
          ].join('\n'),
    }),
    sendResendEmail({
      to: studioInbox,
      subject: `【已收款可發包工廠】CAD 工單 ${order.orderRef} — ${order.title}`,
      replyTo: order.clientEmail,
      text: [
        `工單編號：${order.orderRef}`,
        `CAD 預審單號：${order.cadReceipt}`,
        `已收 CAD 費用：${feeLabel}`,
        `藍新交易號：${order.providerTransactionId ?? '-'}`,
        `客戶信箱：${order.clientEmail}`,
        '',
        `前往後台推進：${APP_ORIGIN}/admin/cad-orders`,
      ].join('\n'),
    }),
  ]);
}

export async function sendCadOrderStageEmail(order: CadOrderRecord): Promise<EmailSendResult> {
  const isTw = order.locale === 'zh-TW';
  const url = memberCadOrdersUrl(order.locale);
  const balance = computeStage2Balance(order);

  if (order.status === 'needs_revision') {
    return sendResendEmail({
      to: order.clientEmail,
      subject: isTw
        ? `【NOVORA】CAD 規格需微調確認（${order.orderRef}）`
        : `NOVORA CAD Specification Needs Revision (${order.orderRef})`,
      text: isTw
        ? [
            `您好，關於您的訂製工單「${order.title}」（${order.orderRef}），工作室有以下調整建議：`,
            order.studioNote ?? '請聯繫工作室確認規格調整細節。',
            '',
            `查看工單：${url}`,
          ].join('\n')
        : [
            `Hello, regarding your CAD order "${order.title}" (${order.orderRef}), our studio shared a note:`,
            order.studioNote ?? 'Please contact our studio to adjust your specification.',
            '',
            `View order: ${url}`,
          ].join('\n'),
    });
  }

  if (order.status === 'cad_preview_ready') {
    const parsedNote = parseStudioNoteWithPreview(order.studioNote);
    const balanceLine = balance
      ? isTw
        ? `總報價 ${formatCadMinorAmount(order.currency, balance.totalQuoteMinor)} − 已付 CAD 折抵 ${formatCadMinorAmount(order.currency, balance.cadCreditMinor)} ＝ 預估尾款 ${formatCadMinorAmount(order.currency, balance.balanceDueMinor)}`
        : `Total ${formatCadMinorAmount(order.currency, balance.totalQuoteMinor)} - CAD credit ${formatCadMinorAmount(order.currency, balance.cadCreditMinor)} = Balance ${formatCadMinorAmount(order.currency, balance.balanceDueMinor)}`
      : null;
    return sendResendEmail({
      to: order.clientEmail,
      subject: isTw
        ? `【NOVORA】3D CAD 預覽與金重已出爐，請回站確認定稿（${order.orderRef}）`
        : `NOVORA 3D CAD Preview Ready for Sign-Off (${order.orderRef})`,
      text: isTw
        ? [
            `您好，您的訂製工單「${order.title}」（${order.orderRef}）已完成 3D CAD 與實測核算。`,
            order.stage2StoneDims ? `實石實測尺寸：${order.stage2StoneDims}` : null,
            order.stage2MetalWeightG ? `預估金重：${order.stage2MetalWeightG} g` : null,
            balanceLine,
            parsedNote.previewUrl ? `3D 預覽連結：${parsedNote.previewUrl}` : null,
            parsedNote.noteText ? `工作室備註：${parsedNote.noteText}` : null,
            '',
            `請回網站會員中心核對並點選「確認 3D CAD 定稿」：${url}`,
          ]
            .filter((l): l is string => l !== null)
            .join('\n')
        : [
            `Hello, your 3D CAD preview and measured specs for "${order.title}" (${order.orderRef}) are ready.`,
            order.stage2StoneDims ? `Measured stone dimensions: ${order.stage2StoneDims}` : null,
            order.stage2MetalWeightG ? `Estimated metal weight: ${order.stage2MetalWeightG} g` : null,
            balanceLine,
            parsedNote.previewUrl ? `3D Preview Link: ${parsedNote.previewUrl}` : null,
            parsedNote.noteText ? `Studio Note: ${parsedNote.noteText}` : null,
            '',
            `Review and confirm sign-off here: ${url}`,
          ]
            .filter((l): l is string => l !== null)
            .join('\n'),
    });
  }

  if (order.status === 'production_in_progress' || order.status === 'completed') {
    const labelZh = order.status === 'completed' ? '驗貨完成・已出貨' : '已進入倒模鑲嵌製作';
    const labelEn = order.status === 'completed' ? 'Completed & Shipped' : 'Now in Production';
    return sendResendEmail({
      to: order.clientEmail,
      subject: isTw
        ? `【NOVORA】訂單進度更新：${labelZh}（${order.orderRef}）`
        : `NOVORA Order Update: ${labelEn} (${order.orderRef})`,
      text: isTw
        ? [
            `您好，您的訂製工單「${order.title}」（${order.orderRef}）已更新為：${labelZh}。`,
            order.studioNote ? `工作室備註：${order.studioNote}` : null,
            '',
            `查看進度：${url}`,
          ]
            .filter((l): l is string => l !== null)
            .join('\n')
        : [
            `Hello, your bespoke order "${order.title}" (${order.orderRef}) is now: ${labelEn}.`,
            order.studioNote ? `Studio Note: ${order.studioNote}` : null,
            '',
            `View progress: ${url}`,
          ]
            .filter((l): l is string => l !== null)
            .join('\n'),
    });
  }

  return { status: 'unconfigured', resendMessageId: null };
}

export async function sendCadOrderClientConfirmedEmails(order: CadOrderRecord): Promise<void> {
  const studioInbox = process.env.NOVORA_ADMIN_NOTIFICATION_EMAIL?.trim() || NOVORA_STUDIO_EMAIL;
  await Promise.allSettled([
    sendCadOrderStageEmail(order),
    sendResendEmail({
      to: studioInbox,
      subject: `【客戶已定稿可開模】CAD 工單 ${order.orderRef} — ${order.title}`,
      replyTo: order.clientEmail,
      text: [
        `客戶已於網站確認 3D CAD 定稿，請安排噴蠟倒模製作。`,
        `工單編號：${order.orderRef}`,
        `客戶信箱：${order.clientEmail}`,
        order.stage2StoneDims ? `實石尺寸：${order.stage2StoneDims}` : null,
        order.stage2MetalWeightG ? `預估金重：${order.stage2MetalWeightG} g` : null,
        `前往後台：${APP_ORIGIN}/admin/cad-orders`,
      ]
        .filter((l): l is string => l !== null)
        .join('\n'),
    }),
  ]);
}
