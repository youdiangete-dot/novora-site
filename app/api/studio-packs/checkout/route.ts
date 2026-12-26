import { NextRequest, NextResponse } from 'next/server';
import { createNewebPayPackAdapter, readNewebPayPackSettings } from '../../../../lib/studio/newebpay-pack';
import { findStudioPackSku, isStudioPackMemberAllowed } from '../../../../lib/studio/pack-catalog';
import { createStudioPackOrder } from '../../../../lib/studio/pack-store';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../../lib/studio/rate-limit';
import { readStudioMember } from '../../../../lib/studio/server-store';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'studio-pack-checkout',
    keyPrefix: 'novora:studio-pack-checkout',
    limit: 10,
    windowSeconds: 600,
  });
  if (limited) return limited;

  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Please sign in first.', code: 'AUTH_REQUIRED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  let body: { sku?: string; locale?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const sku = typeof body.sku === 'string' ? body.sku.trim() : '';
  const locale: 'en' | 'zh-TW' = body.locale === 'en' ? 'en' : 'zh-TW';
  const pack = findStudioPackSku(sku);
  if (!pack) {
    return NextResponse.json({ error: 'Unknown pack SKU.', code: 'INVALID_SKU' }, { status: 400 });
  }

  // Strictly separate North America USD from Taiwan TWD NewebPay rails.
  if (pack.currency === 'USD') {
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
        error: '線上台幣加購尚未對外開放，目前不會產生任何扣款。',
        code: 'CHECKOUT_DISABLED',
      },
      { status: 403, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (!pack.amountTwd) {
    return NextResponse.json({ error: 'Invalid TWD pack amount.' }, { status: 400 });
  }

  const created = await createStudioPackOrder({
    memberId: member.id,
    provider: 'newebpay',
    sku: pack.sku,
    currency: 'TWD',
    amountMinor: pack.amountMinor,
    unitsGranted: pack.units,
    locale,
  });

  if ('error' in created) {
    return NextResponse.json(
      { error: created.error, code: created.code },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const { order } = created;
  if (!order.merchantOrderRef) {
    return NextResponse.json({ error: 'Order reference missing.' }, { status: 500 });
  }

  const adapter = createNewebPayPackAdapter(mpgSettings);
  const hostedPost = adapter.createHostedPost({
    orderId: order.orderId,
    providerRef: order.merchantOrderRef,
    amountTwd: pack.amountTwd,
    itemDesc: pack.itemDesc,
    locale,
  });

  return NextResponse.json(
    {
      orderId: order.orderId,
      sku: pack.sku,
      currency: 'TWD',
      amountTwd: pack.amountTwd,
      units: pack.units,
      hostedPost,
    },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
