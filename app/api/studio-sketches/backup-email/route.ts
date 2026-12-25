import { NextRequest, NextResponse } from 'next/server';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../../lib/studio/rate-limit';
import {
  findStudioSketchByAsset,
  readStudioAssetBytes,
  readStudioMember,
} from '../../../../lib/studio/server-store';
import { maskEmailAddress, sendStudioSketchBackupEmail } from '../../../../lib/studio/sketch-backup-email';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;

  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const limited = await enforceStudioRateLimit(request, {
    routeName: 'studio-sketch-backup',
    keyPrefix: 'novora:studio-sketch-backup',
    limit: 6,
    windowSeconds: 600,
    keyOverride: member.id,
  });
  if (limited) return limited;

  let body: { assetId?: unknown; locale?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON.' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const assetId = typeof body.assetId === 'string' ? body.assetId.trim() : '';
  if (!UUID_PATTERN.test(assetId)) {
    return NextResponse.json(
      { error: 'Invalid asset identifier.' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const sketch = await findStudioSketchByAsset(member.id, assetId);
  if (!sketch) {
    return NextResponse.json(
      { error: 'Sketch not found.' },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const asset = await readStudioAssetBytes({ assetId, memberId: member.id });
  if (!asset) {
    return NextResponse.json(
      { error: 'Sketch image not found.' },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const locale: 'en' | 'zh-TW' =
    body.locale === 'zh-TW' || body.locale === 'en' ? body.locale : sketch.locale;

  // Always send strictly to the verified signed-in member email (never client-supplied recipient).
  const result = await sendStudioSketchBackupEmail({
    toEmail: member.email,
    locale,
    title: sketch.title,
    sketchId: sketch.sketchId,
    assetId: sketch.assetId,
    createdAt: sketch.createdAt,
    detailNotes: sketch.detailNotes,
    isRefinement: sketch.isFreeRefinement,
    pngBytes: asset.bytes,
    timeoutMs: 12_000,
  });

  if (result.status === 'sent') {
    return NextResponse.json(
      {
        ok: true,
        status: 'sent',
        sentTo: maskEmailAddress(member.email),
        resendMessageId: result.resendMessageId,
      },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (result.status === 'unconfigured') {
    return NextResponse.json(
      {
        ok: false,
        status: 'unconfigured',
        error: locale === 'zh-TW'
          ? '郵件備份服務尚未設定，請先使用「下載 PNG」保存。'
          : 'Email backup is temporarily unavailable. Please use Download PNG to save your sketch.',
      },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  return NextResponse.json(
    {
      ok: false,
      status: 'failed',
      error: locale === 'zh-TW'
        ? '郵件寄送失敗，請稍後再試或直接下載 PNG。'
        : 'Could not send the backup email right now. Please try again or download the PNG directly.',
    },
    { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
