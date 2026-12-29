import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ACCESS_COOKIE_NAME, isValidAdminAccessCookie } from '../../../../lib/server/admin-access';
import { sanitizeStage2PreviewUrl } from '../../../../lib/studio/cad-order-shared';
import {
  adminTransitionCadOrder,
  findCadOrderAdmin,
  listAllCadOrdersAdmin,
  sendCadOrderApprovedEmail,
  sendCadOrderStageEmail,
  type CadOrderAdminAction,
  type CadOrderStatus,
} from '../../../../lib/studio/cad-orders';
import { enforceJsonContentType, enforceStudioOrigin } from '../../../../lib/studio/rate-limit';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_ACTIONS: ReadonlySet<string> = new Set([
  'approve_for_payment',
  'withdraw_approval',
  'request_revision',
  'advance_stage',
  'cancel',
  'mark_refunded',
  'resend_email',
]);

function isAdminAuthed(request: NextRequest): boolean {
  const cookieVal = request.cookies.get(ADMIN_ACCESS_COOKIE_NAME)?.value;
  return isValidAdminAccessCookie(cookieVal);
}

export async function GET(request: NextRequest) {
  if (!isAdminAuthed(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }
  try {
    const { orders, schemaPending } = await listAllCadOrdersAdmin();
    return NextResponse.json({ orders, schemaPending }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load orders.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminAuthed(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;

  let body: {
    orderId?: string;
    action?: string;
    cadAmountMinor?: number;
    studioNote?: string | null;
    targetStatus?: string;
    stage2StoneDims?: string | null;
    stage2MetalWeightG?: string | null;
    stage2TotalQuoteMinor?: number | null;
    stage2PreviewUrl?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const action = typeof body.action === 'string' ? body.action.trim() : '';
  if (!UUID_PATTERN.test(orderId) || !ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json({ error: 'Invalid orderId or action.' }, { status: 400 });
  }

  if (action === 'resend_email') {
    const existing = await findCadOrderAdmin(orderId);
    if (!existing) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }
    const emailRes =
      existing.status === 'approved_awaiting_payment'
        ? await sendCadOrderApprovedEmail(existing)
        : await sendCadOrderStageEmail(existing);
    return NextResponse.json(
      { order: existing, emailStatus: emailRes.status },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  let normalizedPreviewUrl: string | null | undefined = undefined;
  if (body.stage2PreviewUrl !== undefined) {
    if (body.stage2PreviewUrl === null || String(body.stage2PreviewUrl).trim() === '') {
      normalizedPreviewUrl = null;
    } else {
      const safe = sanitizeStage2PreviewUrl(String(body.stage2PreviewUrl));
      if (!safe) {
        return NextResponse.json(
          { error: '3D 預覽連結須為有效的 https:// 網址。' },
          { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
        );
      }
      normalizedPreviewUrl = safe;
    }
  }

  const res = await adminTransitionCadOrder({
    orderId,
    action: action as Exclude<CadOrderAdminAction, 'resend_email'>,
    cadAmountMinor: typeof body.cadAmountMinor === 'number' ? Math.round(body.cadAmountMinor) : undefined,
    studioNote: body.studioNote !== undefined ? (body.studioNote === null ? null : String(body.studioNote)) : undefined,
    targetStatus: typeof body.targetStatus === 'string' ? (body.targetStatus as CadOrderStatus) : undefined,
    stage2StoneDims:
      body.stage2StoneDims !== undefined ? (body.stage2StoneDims === null ? null : String(body.stage2StoneDims)) : undefined,
    stage2MetalWeightG:
      body.stage2MetalWeightG !== undefined
        ? body.stage2MetalWeightG === null
          ? null
          : String(body.stage2MetalWeightG)
        : undefined,
    stage2TotalQuoteMinor:
      body.stage2TotalQuoteMinor !== undefined
        ? body.stage2TotalQuoteMinor === null
          ? null
          : Math.round(Number(body.stage2TotalQuoteMinor))
        : undefined,
    stage2PreviewUrl: normalizedPreviewUrl,
  });

  if (res.ok === false) {
    return NextResponse.json(
      { error: res.error },
      { status: res.status, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  let emailStatus: 'sent' | 'failed' | 'unconfigured' | 'skipped' = 'skipped';
  if (action === 'approve_for_payment') {
    emailStatus = (await sendCadOrderApprovedEmail(res.order)).status;
  } else if (action === 'request_revision' || action === 'advance_stage') {
    emailStatus = (await sendCadOrderStageEmail(res.order)).status;
  }

  return NextResponse.json(
    { order: res.order, emailStatus },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
