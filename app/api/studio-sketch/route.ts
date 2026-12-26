import { NextRequest, NextResponse } from 'next/server';
import type { SketchBriefForGuard } from '../../../lib/studio/sketch-guardrails';
import { decodeSketchDataUrl, runGuardedSketchGeneration } from '../../../lib/studio/sketch-pipeline';
import { reconcileStaleStudioJobsForMember } from '../../../lib/studio/sketch-jobs';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../lib/studio/rate-limit';
import {
  checkStudioSchemaReady,
  readStudioMember,
  reserveStudioAllowance,
  StudioQuotaError,
} from '../../../lib/studio/server-store';

export const runtime = 'nodejs';
export const maxDuration = 180;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const ipLimited = await enforceStudioRateLimit(request, {
    routeName: 'studio-sketch-ip',
    keyPrefix: 'novora:studio-sketch-ip',
    limit: 20,
    windowSeconds: 600,
  });
  if (ipLimited) return ipLimited;

  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Please sign in on Membership first to draw your bespoke sketch.', code: 'AUTH_REQUIRED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  const memberLimited = await enforceStudioRateLimit(request, {
    routeName: 'studio-sketch-member',
    keyPrefix: 'novora:studio-sketch-member',
    limit: 10,
    windowSeconds: 600,
    keyOverride: member.id,
  });
  if (memberLimited) return memberLimited;

  let body: {
    locale?: string;
    brief?: Partial<SketchBriefForGuard>;
    selectedStyles?: string[];
    customStyle?: string;
    conversationText?: string;
    refinementNote?: string;
    parentAssetId?: string;
    referenceImage?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const locale: 'en' | 'zh-TW' = body.locale === 'zh-TW' ? 'zh-TW' : 'en';
  const rawBrief = body.brief;
  if (!rawBrief || typeof rawBrief.title !== 'string' || !rawBrief.title.trim()) {
    return NextResponse.json({ error: 'Missing sketch brief.' }, { status: 400 });
  }

  const parentAssetId = typeof body.parentAssetId === 'string' && UUID_PATTERN.test(body.parentAssetId)
    ? body.parentAssetId
    : null;
  const refinementNote = typeof body.refinementNote === 'string' ? body.refinementNote.trim().slice(0, 400) : '';
  const isRefinement = Boolean(parentAssetId && refinementNote);

  const validCategories = ['ring', 'pendant', 'earring', 'bracelet', 'custom'] as const;
  const rawCategory = typeof rawBrief.category === 'string' ? rawBrief.category : '';
  if (!isRefinement && !validCategories.includes(rawCategory as (typeof validCategories)[number])) {
    return NextResponse.json(
      {
        error: locale === 'zh-TW'
          ? '請先選擇飾品品類（必選）再開始繪製。'
          : 'Please select a required piece type before drawing.',
        code: 'MISSING_CATEGORY',
      },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const brief: SketchBriefForGuard = {
    title: rawBrief.title.trim().slice(0, 90),
    category: (validCategories.includes(rawCategory as (typeof validCategories)[number])
      ? rawCategory
      : 'custom') as SketchBriefForGuard['category'],
    vibe: (['minimal', 'romantic', 'architectural', 'heirloom', 'sculptural'].includes(String(rawBrief.vibe))
      ? String(rawBrief.vibe)
      : 'minimal') as SketchBriefForGuard['vibe'],
    tone: (['warm_gold', 'cool_white', 'rose_gold', 'color_gem'].includes(String(rawBrief.tone))
      ? String(rawBrief.tone)
      : 'warm_gold') as SketchBriefForGuard['tone'],
    recipient: typeof rawBrief.recipient === 'string' ? rawBrief.recipient.trim().slice(0, 80) : undefined,
    storySummary: String(rawBrief.storySummary ?? rawBrief.title).trim().slice(0, 400),
    visualElements: String(rawBrief.visualElements ?? rawBrief.title).trim().slice(0, 500),
    visualPromptEn: typeof rawBrief.visualPromptEn === 'string' ? rawBrief.visualPromptEn.trim().slice(0, 700) : undefined,
    sketchCallouts: Array.isArray(rawBrief.sketchCallouts)
      ? rawBrief.sketchCallouts.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 4)
      : undefined,
  };

  if (!process.env.OPENAI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: 'Image studio service is not configured yet.', code: 'IMAGE_UNCONFIGURED' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const schemaCheck = await checkStudioSchemaReady();
  if ('code' in schemaCheck) {
    return NextResponse.json(
      {
        error: locale === 'zh-TW'
          ? '手繪工作室資料表尚未初始化，本次未消耗額度。'
          : 'Studio database tables are pending migration. No allowance was used.',
        code: schemaCheck.code,
      },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  let reservation;
  try {
    await reconcileStaleStudioJobsForMember(member).catch(() => 0);
    reservation = await reserveStudioAllowance(member, { isRefinement, parentAssetId });
  } catch (err) {
    if (err instanceof StudioQuotaError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    return NextResponse.json({ error: 'Unable to verify sketch allowance.' }, { status: 500 });
  }

  const editBlob = !parentAssetId && typeof body.referenceImage === 'string'
    ? decodeSketchDataUrl(body.referenceImage)
    : null;

  const outcome = await runGuardedSketchGeneration({
    member,
    reservation,
    editBlob,
    signal: request.signal,
    payload: {
      locale,
      brief,
      selectedStyles: Array.isArray(body.selectedStyles)
        ? body.selectedStyles.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 3)
        : undefined,
      customStyle: typeof body.customStyle === 'string' && body.customStyle.trim()
        ? body.customStyle.trim().slice(0, 120)
        : undefined,
      conversationText: typeof body.conversationText === 'string' && body.conversationText.trim()
        ? body.conversationText.trim().slice(0, 1600)
        : undefined,
      parentAssetId,
      refinementNote,
      isRefinement,
    },
  });

  if (outcome.ok === false) {
    const errMsg = 'error' in outcome ? outcome.error : 'Sketch generation failed.';
    const errCode = 'code' in outcome ? outcome.code : 'GENERATION_FAILED';
    const errReason = 'reason' in outcome ? outcome.reason : undefined;
    const errStatus = 'status' in outcome ? outcome.status : 502;
    return NextResponse.json(
      {
        error: errMsg,
        code: errCode,
        ...(errReason ? { reason: errReason } : {}),
        refunded: true,
      },
      { status: errStatus, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  return NextResponse.json(outcome.data, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
}
