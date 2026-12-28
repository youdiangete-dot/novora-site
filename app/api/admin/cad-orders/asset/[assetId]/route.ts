import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ACCESS_COOKIE_NAME, isValidAdminAccessCookie } from '../../../../../../lib/server/admin-access';
import { readCadSketchAssetAdmin } from '../../../../../../lib/studio/cad-orders';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ assetId: string }> },
) {
  const cookieVal = request.cookies.get(ADMIN_ACCESS_COOKIE_NAME)?.value;
  if (!isValidAdminAccessCookie(cookieVal)) {
    return new NextResponse(null, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const { assetId } = await context.params;
  if (!UUID_PATTERN.test(assetId)) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const asset = await readCadSketchAssetAdmin(assetId);
  if (!asset) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const headers: Record<string, string> = {
    'Content-Type': asset.mimeType,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (request.nextUrl.searchParams.get('download') === '1') {
    const ext = asset.mimeType === 'image/jpeg' ? 'jpg' : asset.mimeType === 'image/webp' ? 'webp' : 'png';
    headers['Content-Disposition'] = `attachment; filename="NOVORA-sketch-${assetId.slice(0, 8)}.${ext}"`;
  }
  return new NextResponse(new Uint8Array(asset.bytes), { status: 200, headers });
}
