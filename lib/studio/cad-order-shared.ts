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
  const cadCreditMinor =
    CAD_PAID_STATUSES.has(order.status) && order.status !== 'refunded'
      ? order.cadAmountMinor
      : 0;
  const balanceDueMinor = Math.max(0, order.stage2TotalQuoteMinor - cadCreditMinor);
  return {
    totalQuoteMinor: order.stage2TotalQuoteMinor,
    cadCreditMinor,
    balanceDueMinor,
  };
}

const PREVIEW_URL_MARKER_RE = /^3D_PREVIEW_URL:\s*(\S+)\s*$/im;

export function sanitizeStage2PreviewUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function parseStudioNoteWithPreview(studioNote: string | null | undefined): {
  noteText: string;
  previewUrl: string | null;
} {
  if (!studioNote) return { noteText: '', previewUrl: null };
  const match = PREVIEW_URL_MARKER_RE.exec(studioNote);
  const previewUrl = match ? sanitizeStage2PreviewUrl(match[1]) : null;
  const noteText = studioNote
    .split(/\r?\n/)
    .filter((line) => !/^3D_PREVIEW_URL:/i.test(line.trim()))
    .join('\n')
    .trim();
  return { noteText, previewUrl };
}

export function composeStudioNoteWithPreview(
  noteText: string | null | undefined,
  previewUrl: string | null | undefined,
): string | null {
  const cleanNote = (noteText ?? '')
    .split(/\r?\n/)
    .filter((line) => !/^3D_PREVIEW_URL:/i.test(line.trim()))
    .join('\n')
    .trim();
  const safeUrl = sanitizeStage2PreviewUrl(previewUrl);
  if (safeUrl && cleanNote) {
    const marker = `3D_PREVIEW_URL: ${safeUrl}\n`;
    const budget = Math.max(0, 600 - marker.length);
    return `${marker}${cleanNote.slice(0, budget)}`.trim();
  }
  if (safeUrl) {
    return `3D_PREVIEW_URL: ${safeUrl}`;
  }
  return cleanNote ? cleanNote.slice(0, 600) : null;
}
