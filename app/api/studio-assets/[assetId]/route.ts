import { NextRequest, NextResponse } from 'next/server';
import { readStudioAssetBytes, readStudioMember } from '../../../../lib/studio/server-store';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHARE_ID_PATTERN = /^NOVORA-S-[A-F0-9]{16}$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await context.params;
  if (!UUID_PATTERN.test(assetId)) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }

  const shareParam = request.nextUrl.searchParams.get('share');
  if (shareParam) {
    if (!SHARE_ID_PATTERN.test(shareParam)) {
      return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
    }
    const shared = await readStudioAssetBytes({ assetId, shareId: shareParam });
    if (!shared) {
      return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
    }
    return new NextResponse(new Uint8Array(shared.bytes), {
      status: 200,
      headers: {
        'Content-Type': shared.mimeType,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const member = await readStudioMember(request);
  if (!member) {
    return new NextResponse(null, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const owned = await readStudioAssetBytes({ assetId, memberId: member.id });
  if (!owned) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }
  return new NextResponse(new Uint8Array(owned.bytes), {
    status: 200,
    headers: {
      'Content-Type': owned.mimeType,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
