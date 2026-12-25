import { NextRequest, NextResponse } from 'next/server';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../lib/studio/rate-limit';
import { createStudioShare, readStudioMember } from '../../../lib/studio/server-store';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;

  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json({ error: 'Please sign in first.', code: 'AUTH_REQUIRED' }, { status: 401 });
  }
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'studio-shares',
    keyPrefix: 'novora:studio-shares',
    limit: 12,
    windowSeconds: 600,
    keyOverride: member.id,
  });
  if (limited) return limited;

  let body: { assetId?: string; title?: string; storyNote?: string; locale?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  if (typeof body.assetId !== 'string' || !UUID_PATTERN.test(body.assetId)) {
    return NextResponse.json({ error: 'Invalid asset ID.' }, { status: 400 });
  }

  const share = await createStudioShare({
    ownerMemberId: member.id,
    assetId: body.assetId,
    title: typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 120) : 'NOVORA Concept Sketch',
    storyNote: typeof body.storyNote === 'string' ? body.storyNote.trim().slice(0, 400) : undefined,
    locale: body.locale === 'zh-TW' ? 'zh-TW' : 'en',
  });
  if (!share) {
    return NextResponse.json({ error: 'Sketch not found.' }, { status: 404 });
  }
  return NextResponse.json(
    { share: { shareId: share.shareId, showPricing: false } },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
