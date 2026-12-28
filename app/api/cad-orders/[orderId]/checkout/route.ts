import { NextRequest, NextResponse } from 'next/server';
import { createCadPaymentAttempt, findCadOrderForMember, formatCadMinorAmount } from '../../../../../lib/studio/cad-orders';
import { createNewebPayPackAdapter, readNewebPayPackSettings } from '../../../../../lib/studio/newebpay-pack';
import { isStudioPackMemberAllowed } from '../../../../../lib/studio/pack-catalog';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../../../lib/studio/rate-limit';
import { readStudioMember } from '../../../../../lib/studio/server-store';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ orderId: string }> },
) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'cad-order-checkout',
    keyPrefix: 'novora:cad-order-checkout',
    limit: 10,
    windowSeconds: 600,
  });
  if (limited) return limited;

  const { orderId } = await context.params;
  if (!UUID_PATTERN.test(orderId)) {
    return NextResponse.json({ error: 'Invalid order ID.' }, { status: 400 });
  }

  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Please sign in first.', code: 'AUTH_REQUIRED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const order = await findCadOrderForMember(orderId, member.id, member.email);
  if (!order) {
    return NextResponse.json(
      { error: 'Order not found.', code: 'NOT_FOUND' },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (order.status !== 'approved_awaiting_payment') {
    return NextResponse.json(
      {
        error:
          order.locale === 'zh-TW'
            ? '此工單目前尚未開放付款或已完成付款。'
            : 'This order is not currently awaiting payment.',
        code: 'INVALID_ORDER_STATE',
      },
      { status: 409, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // Strictly separate North America USD from Taiwan TWD NewebPay rails.
  if (order.currency === 'USD') {
    return NextResponse.json(
      {
        error: 'North America USD online checkout (Stripe) is coming soon. No charge was made.',
        code: 'USD_CHECKOUT_COMING_SOON',
      },
      { status: 501, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const mpgSettings = readNewebPayPackSettings();
  if (!mpgSettings || !isStudioPackMemberAllowed(member.email)) {
    return NextResponse.json(
      {
        error: '線上台幣 CAD 結帳目前僅限白名單測試帳號開放，不會產生任何扣款。',
        code: 'CHECKOUT_DISABLED',
      },
      { status: 403, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const amountTwd = Math.round(order.cadAmountMinor / 100);
  if (!Number.isSafeInteger(amountTwd) || amountTwd < 100 || amountTwd > 50_000) {
    return NextResponse.json({ error: 'Invalid TWD CAD fee amount.' }, { status: 400 });
  }

  try {
    const attempt = await createCadPaymentAttempt({
      orderId: order.orderId,
      provider: 'newebpay',
      currency: 'TWD',
      amountMinor: order.cadAmountMinor,
    });

    const adapter = createNewebPayPackAdapter(mpgSettings, {
      notifyPath: '/api/newebpay/cad-orders/notify',
      returnPath: '/api/cad-orders/return',
      backQueryParam: 'cadOrder',
    });

    const hostedPost = adapter.createHostedPost({
      orderId: order.orderId,
      providerRef: attempt.providerRef,
      amountTwd,
      itemDesc: `NOVORA 3D CAD ${order.orderRef}`,
      locale: order.locale,
    });

    return NextResponse.json(
      {
        attemptId: attempt.attemptId,
        orderId: order.orderId,
        orderRef: order.orderRef,
        providerRef: attempt.providerRef,
        displayAmount: formatCadMinorAmount('TWD', order.cadAmountMinor),
        hostedPost,
      },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    console.error('[novora] CAD checkout failed:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: 'Unable to initiate payment right now. No charge was made.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}
