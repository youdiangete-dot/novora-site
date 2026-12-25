import { NextRequest, NextResponse } from 'next/server';
import { getStudioPackOrderForMember } from '../../../../lib/studio/pack-store';
import { readStudioMember } from '../../../../lib/studio/server-store';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export async function GET(request: NextRequest) {
  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Authentication required.', code: 'AUTH_REQUIRED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  const orderId = request.nextUrl.searchParams.get('order')?.trim() ?? '';
  if (!UUID_PATTERN.test(orderId)) {
    return NextResponse.json({ error: 'Invalid order ID.' }, { status: 400, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const order = await getStudioPackOrderForMember(member.id, orderId);
  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }
  return NextResponse.json(
    {
      orderId: order.orderId,
      sku: order.sku,
      status: order.status,
      currency: order.currency,
      amountMinor: order.amountMinor,
      unitsGranted: order.unitsGranted,
      unitsRemaining: Math.max(0, order.unitsGranted - order.unitsUsed - order.unitsReserved),
      paidAt: order.paidAt,
    },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
