import { NextRequest, NextResponse } from 'next/server';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../../lib/studio/rate-limit';
import { addStudioShareVote, getPublicStudioShare } from '../../../../lib/studio/server-store';

export const runtime = 'nodejs';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ shareId: string }> },
) {
  const { shareId } = await context.params;
  const share = await getPublicStudioShare(shareId);
  if (!share) {
    return NextResponse.json({ error: 'Share not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json({ share }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ shareId: string }> },
) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'studio-share-votes',
    keyPrefix: 'novora:studio-share-votes',
    limit: 15,
    windowSeconds: 600,
  });
  if (limited) return limited;

  const { shareId } = await context.params;
  let body: { voterName?: string; verdict?: string; comment?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const voterName = typeof body.voterName === 'string' ? body.voterName.trim().slice(0, 60) : '';
  const verdict = body.verdict === 'love' || body.verdict === 'tweak' || body.verdict === 'question' ? body.verdict : null;
  if (!voterName || !verdict) {
    return NextResponse.json({ error: 'Please provide your name and selection.' }, { status: 400 });
  }
  const comment = typeof body.comment === 'string' && body.comment.trim() ? body.comment.trim().slice(0, 400) : undefined;
  const updated = await addStudioShareVote(shareId, { voterName, verdict, comment });
  if (!updated) {
    return NextResponse.json({ error: 'Share not found.' }, { status: 404 });
  }
  return NextResponse.json({ share: updated }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
}
