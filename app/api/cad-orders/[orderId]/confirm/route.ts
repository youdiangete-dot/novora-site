import { NextRequest, NextResponse } from 'next/server';
import { clientConfirmCadPreview, sendCadOrderClientConfirmedEmails } from '../../../../../lib/studio/cad-orders';
import { enforceStudioOrigin, enforceStudioRateLimit } from '../../../../../lib/studio/rate-limit';
import { readStudioMember } from '../../../../../lib/studio/server-store';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ orderId: string }> },
) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'cad-order-confirm',
    keyPrefix: 'novora:cad-order-confirm',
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

  const res = await clientConfirmCadPreview(orderId, member.id, member.email);
  if (res.ok === false) {
    return NextResponse.json(
      { error: res.error },
      { status: res.status, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  await sendCadOrderClientConfirmedEmails(res.order).catch(() => undefined);

  return NextResponse.json(
    { order: res.order },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
