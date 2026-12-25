import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  auditPromptSelfConsistency,
  buildGuardedSketchPrompt,
  compileSketchBlueprint,
  resolveCanonicalBrief,
  type SketchBriefForGuard,
} from '../../../lib/studio/sketch-guardrails';
import {
  auditSketchImageStructure,
  evaluateSketchReleaseGate,
  shouldAutoRepairSketch,
} from '../../../lib/studio/sketch-qa';
import { stampNovoraLetterheadOnSketch } from '../../../lib/studio/brand-stamp';
import { maskEmailAddress, sendStudioSketchBackupEmail } from '../../../lib/studio/sketch-backup-email';
import { OPENAI_FIRST_PREVIEW_MODEL } from '../../../lib/server/ai-sketch/openai-first-preview-provider';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../lib/studio/rate-limit';
import {
  checkStudioSchemaReady,
  deleteStudioAssetBestEffort,
  deleteStudioSketchBestEffort,
  finalizeStudioAllowance,
  readStudioAssetBytes,
  readStudioMember,
  readStudioMemberPaidCredits,
  readStudioMemberTrialStatus,
  recordStudioSketch,
  reserveStudioAllowance,
  saveStudioAssetBytes,
  StudioQuotaError,
} from '../../../lib/studio/server-store';

export const runtime = 'nodejs';
export const maxDuration = 180;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function decodeDataUrl(url: string): Blob | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(url);
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length === 0 || bytes.length > 4 * 1024 * 1024) return null;
  return new Blob([new Uint8Array(bytes)], { type: match[1].toLowerCase() });
}

async function callOpenAiImage(input: {
  prompt: string;
  editBlob: Blob | null;
  model: string;
  quality: 'low' | 'medium' | 'high';
  baseUrl: string;
  apiKey: string;
  signal: AbortSignal;
}): Promise<Buffer> {
  const headers = new Headers({ Authorization: `Bearer ${input.apiKey}` });
  let body: BodyInit;
  let endpoint: string;

  if (input.editBlob) {
    const form = new FormData();
    form.append('model', input.model);
    form.append('prompt', input.prompt);
    form.append('n', '1');
    form.append('size', '1024x1024');
    form.append('quality', input.quality);
    form.append('output_format', 'png');
    form.append('image', input.editBlob, 'sketch.png');
    body = form;
    endpoint = `${input.baseUrl}/images/edits`;
  } else {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify({
      model: input.model,
      prompt: input.prompt,
      n: 1,
      size: '1024x1024',
      quality: input.quality,
      output_format: 'png',
    });
    endpoint = `${input.baseUrl}/images/generations`;
  }

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers,
    body,
    signal: AbortSignal.any([input.signal, AbortSignal.timeout(75_000)]),
  });
  if (!upstream.ok) {
    if (input.editBlob) {
      throw new Error(`Image edit request failed (HTTP ${upstream.status}); refusing to drop reference image.`);
    }
    throw new Error(`Image provider returned HTTP ${upstream.status}`);
  }
  const json = (await upstream.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
  };
  const first = json.data?.[0];
  if (first?.b64_json) return Buffer.from(first.b64_json, 'base64');
  if (first?.url) {
    const dl = await fetch(first.url, { signal: AbortSignal.timeout(25_000) });
    if (!dl.ok) throw new Error(`Image download HTTP ${dl.status}`);
    return Buffer.from(await dl.arrayBuffer());
  }
  throw new Error('Image provider returned no image.');
}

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

  const parentAssetIdEarly = typeof body.parentAssetId === 'string' && UUID_PATTERN.test(body.parentAssetId)
    ? body.parentAssetId
    : null;
  const refinementNoteEarly = typeof body.refinementNote === 'string' ? body.refinementNote.trim() : '';
  const isRefinementEarly = Boolean(parentAssetIdEarly && refinementNoteEarly);
  const validCategories = ['ring', 'pendant', 'earring', 'bracelet', 'custom'] as const;
  const rawCategory = typeof rawBrief.category === 'string' ? rawBrief.category : '';
  if (!isRefinementEarly && !validCategories.includes(rawCategory as (typeof validCategories)[number])) {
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

  const selectedStyles = Array.isArray(body.selectedStyles)
    ? body.selectedStyles.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 3)
    : undefined;
  const customStyle = typeof body.customStyle === 'string' && body.customStyle.trim()
    ? body.customStyle.trim().slice(0, 120)
    : undefined;
  const conversationText = typeof body.conversationText === 'string' && body.conversationText.trim()
    ? body.conversationText.trim().slice(0, 1600)
    : undefined;

  const canonical = resolveCanonicalBrief({
    locale,
    brief,
    selectedStyles,
    customStyle,
    conversationText,
  });
  const effectiveBrief = canonical.brief;

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Image studio service is not configured yet.', code: 'IMAGE_UNCONFIGURED' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const parentAssetId = typeof body.parentAssetId === 'string' && UUID_PATTERN.test(body.parentAssetId)
    ? body.parentAssetId
    : null;
  const refinementNote = typeof body.refinementNote === 'string' ? body.refinementNote.trim().slice(0, 400) : '';
  const isRefinement = Boolean(parentAssetId && refinementNote);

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

  let uploadedStoragePath: string | null = null;
  let recordedSketchId: string | null = null;
  let allowanceSettled = false;
  try {
    let editBlob: Blob | null = null;
    if (parentAssetId) {
      const prev = await readStudioAssetBytes({ assetId: parentAssetId, memberId: member.id });
      if (prev) editBlob = new Blob([new Uint8Array(prev.bytes)], { type: prev.mimeType });
    } else if (typeof body.referenceImage === 'string') {
      editBlob = decodeDataUrl(body.referenceImage);
    }

    const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = process.env.NOVORA_SKETCH_MODEL?.trim() || OPENAI_FIRST_PREVIEW_MODEL;
    const rawQuality = process.env.NOVORA_SKETCH_QUALITY?.trim().toLowerCase();
    const quality: 'low' | 'medium' | 'high' =
      rawQuality === 'low' || rawQuality === 'medium' || rawQuality === 'high' ? rawQuality : 'medium';

    const blueprint = compileSketchBlueprint({ locale, brief: effectiveBrief, refinementNote: refinementNote || undefined });
    const initialPrompt = buildGuardedSketchPrompt({
      locale,
      brief: effectiveBrief,
      refinementNote: refinementNote || undefined,
      isRefinement,
      hasReferenceImage: Boolean(!isRefinement && editBlob),
      blueprint,
    });
    auditPromptSelfConsistency(initialPrompt, blueprint);

    let finalBytes = await callOpenAiImage({
      prompt: initialPrompt,
      editBlob,
      model,
      quality,
      baseUrl,
      apiKey,
      signal: request.signal,
    });
    let autoRepaired = false;

    const qa1 = await auditSketchImageStructure({
      imageBytes: finalBytes,
      mimeType: 'image/png',
      blueprint,
      locale,
      timeoutMs: 20_000,
      signal: request.signal,
    });
    let finalQa = qa1;

    if (shouldAutoRepairSketch(qa1)) {
      const fixes = qa1.defects.filter((d) => d.severity === 'critical').map((d) => d.fixInstruction);
      const repairPrompt = buildGuardedSketchPrompt({
        locale,
        brief: effectiveBrief,
        refinementNote: refinementNote || undefined,
        isRefinement,
        hasReferenceImage: Boolean(!isRefinement && editBlob),
        blueprint,
        qaRepairInstructions: fixes,
      });
      try {
        finalBytes = await callOpenAiImage({
          prompt: repairPrompt,
          editBlob,
          model,
          quality,
          baseUrl,
          apiKey,
          signal: request.signal,
        });
        autoRepaired = true;
        finalQa = await auditSketchImageStructure({
          imageBytes: finalBytes,
          mimeType: 'image/png',
          blueprint,
          locale,
          timeoutMs: 20_000,
          signal: request.signal,
        });
      } catch {
        // Keep finalQa = qa1 so an unrepaired defective sketch is still blocked by the gate below.
        finalQa = qa1;
      }
    }

    // Hard fail-closed QA release gate: NEVER stamp, store, email, or charge for a failed/defective sketch.
    const releaseDecision = evaluateSketchReleaseGate(finalQa, {
      isProduction: process.env.NODE_ENV === 'production',
      failOpenWhenUnaudited: process.env.NOVORA_SKETCH_QA_FAIL_OPEN === '1',
    });
    if (releaseDecision.allowRelease === false) {
      const rejectReason = 'reason' in releaseDecision ? releaseDecision.reason : 'qa_failed';
      await finalizeStudioAllowance(member, reservation, false);
      return NextResponse.json(
        {
          error: locale === 'zh-TW'
            ? '本次手繪稿未通過結構邏輯審稿，系統未保存或寄出不合格圖檔，並已自動退回您的額度。請微調描述後重新繪製。'
            : 'This sketch did not pass structural quality inspection. Nothing was saved or emailed, and your credit was refunded — please adjust your description slightly and try again.',
          code: 'SKETCH_QA_REJECTED',
          reason: rejectReason,
          refunded: true,
        },
        { status: 422, headers: { 'Cache-Control': 'private, no-store' } },
      );
    }

    // Deterministically composite the official NOVORA letterhead onto the top-left paper margin
    // AFTER Vision QA so QA inspects pure jewelry anatomy without confusing paper branding for hallmarks.
    finalBytes = await stampNovoraLetterheadOnSketch(finalBytes);

    const assetId = randomUUID();
    const storagePath = await saveStudioAssetBytes({
      memberId: member.id,
      assetId,
      bytes: finalBytes,
      mimeType: 'image/png',
    });
    uploadedStoragePath = storagePath;

    const sketch = await recordStudioSketch({
      memberId: member.id,
      assetId,
      storagePath,
      title: effectiveBrief.title,
      locale,
      brief: effectiveBrief,
      detailNotes: blueprint.localizedDetailCard,
      usedFreeToday: reservation.usedFreeToday,
      isFreeRefinement: reservation.kind === 'free_refinement',
      rootSketchId: reservation.rootSketchId,
      freeRefinementsTotal: reservation.refinementsTotal,
      freeRefinementsUsed: reservation.refinementsUsed,
      parentAssetId,
    });
    recordedSketchId = sketch.sketchId;

    await finalizeStudioAllowance(member, reservation, true);
    allowanceSettled = true;

    // Non-fatal post-settlement reads and backup email: NEVER roll back or delete a saved sketch if these fail transiently.
    const [trialStatus, paidCredits] = await Promise.all([
      readStudioMemberTrialStatus(member).catch(() => null),
      readStudioMemberPaidCredits(member.id).catch(() => ({ available: 0, usable: false })),
    ]);

    let backupEmailStatus: 'sent' | 'skipped' | 'unconfigured' | 'failed' = 'skipped';
    let backupEmailTo: string | null = null;
    try {
      const backup = await sendStudioSketchBackupEmail({
        toEmail: member.email,
        locale,
        title: sketch.title,
        sketchId: sketch.sketchId,
        assetId,
        createdAt: sketch.createdAt,
        detailNotes: blueprint.localizedDetailCard,
        isRefinement,
        pngBytes: finalBytes,
        timeoutMs: 15_000,
      });
      backupEmailStatus = backup.status;
      if (backup.status === 'sent') {
        backupEmailTo = maskEmailAddress(member.email);
      }
    } catch {
      backupEmailStatus = 'failed';
    }

    return NextResponse.json(
      {
        sketchId: sketch.sketchId,
        rootSketchId: sketch.rootSketchId,
        assetId,
        assetUrl: `/api/studio-assets/${assetId}`,
        title: sketch.title,
        brief: effectiveBrief,
        detailNotes: blueprint.localizedDetailCard,
        usedFreeToday: reservation.usedFreeToday,
        usedPaidCredit: reservation.kind === 'paid_credit',
        paidCreditsAvailable: paidCredits.available,
        paidCreditsUsable: paidCredits.usable,
        usedFreeRefinement: reservation.kind === 'free_refinement',
        refinementsTotal: reservation.refinementsTotal,
        refinementsUsed: reservation.refinementsUsed,
        refinementsRemaining: reservation.refinementsRemaining,
        trialStatus,
        backupEmailStatus,
        backupEmailTo,
        qaSummary: {
          topology: blueprint.topology,
          rulesCheckedCount: blueprint.rulesApplied.length,
          metalPurityLock: blueprint.metalPurityLock,
          visionAudited: finalQa.audited,
          autoRepaired,
          passed: releaseDecision.qaVerified,
        },
      },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    if (!allowanceSettled) {
      await finalizeStudioAllowance(member, reservation, false);
    }
    if (recordedSketchId) {
      await deleteStudioSketchBestEffort(recordedSketchId);
    }
    if (uploadedStoragePath) {
      await deleteStudioAssetBestEffort(uploadedStoragePath);
    }
    return NextResponse.json(
      {
        error: locale === 'zh-TW'
          ? '手繪稿繪製失敗，額度已自動退回，請稍後再試。'
          : 'Could not illustrate your sketch right now. Your allowance has been refunded — please try again.',
      },
      { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}
