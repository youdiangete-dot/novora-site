import { NextRequest, NextResponse } from 'next/server';
import { listCadOrdersForMember } from '../../../lib/studio/cad-orders';
import { isStudioPackCheckoutEnabled, isStudioPackMemberAllowed } from '../../../lib/studio/pack-catalog';
import { readStudioMember } from '../../../lib/studio/server-store';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Please sign in first.', code: 'AUTH_REQUIRED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  try {
    const { orders, schemaPending } = await listCadOrdersForMember(member.id, member.email);
    const twdCheckoutEnabled =
      isStudioPackCheckoutEnabled() && isStudioPackMemberAllowed(member.email);
    return NextResponse.json(
      { orders, twdCheckoutEnabled, schemaPending },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    console.error('[novora] GET /api/cad-orders failed:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: 'Unable to load CAD orders right now.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}
