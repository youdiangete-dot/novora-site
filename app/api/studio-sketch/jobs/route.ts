import { randomBytes, randomUUID } from 'node:crypto';
import { after, NextRequest, NextResponse } from 'next/server';
import type { SketchBriefForGuard } from '../../../../lib/studio/sketch-guardrails';
import {
  checkStudioJobsSchemaReady,
  completeStudioSketchJob,
  deleteTempJobReferenceBlob,
  failStudioSketchJobAndRefundOnce,
  findExistingStudioJobByKey,
  findLatestActiveStudioSketchJob,
  insertStudioSketchJob,
  readTempJobReferenceBlob,
  reconcileStaleStudioJobsForMember,
  recoverCompletedSketchForJob,
  saveTempJobReferenceBlob,
  serializeJobForClient,
  updateStudioSketchJobStage,
} from '../../../../lib/studio/sketch-jobs';
import { decodeSketchDataUrl, runGuardedSketchGeneration } from '../../../../lib/studio/sketch-pipeline';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../../lib/studio/rate-limit';
import {
  checkStudioSchemaReady,
  finalizeStudioAllowance,
  readStudioMember,
  reserveStudioAllowance,
  StudioQuotaError,
} from '../../../../lib/studio/server-store';

export const runtime = 'nodejs';
export const maxDuration = 180;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IDEM_KEY_PATTERN = /^[A-Za-z0-9_.:-]{8,80}$/;

export async function GET(request: NextRequest) {
  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json({ job: null }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
  }
  const schema = await checkStudioJobsSchemaReady();
  if (schema.ok === false) {
    return NextResponse.json(
      { job: null, schemaPending: schema.code === 'STUDIO_JOBS_SCHEMA_PENDING' },
      { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  const active = await findLatestActiveStudioSketchJob(member);
  return NextResponse.json(
    { job: active ? serializeJobForClient(active) : null },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const ipLimited = await enforceStudioRateLimit(request, {
    routeName: 'studio-sketch-jobs-ip',
    keyPrefix: 'novora:studio-sketch-jobs-ip',
    limit: 30,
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
    routeName: 'studio-sketch-jobs-member',
    keyPrefix: 'novora:studio-sketch-jobs-member',
    limit: 15,
    windowSeconds: 600,
    keyOverride: member.id,
  });
  if (memberLimited) return memberLimited;

  let body: {
    idempotencyKey?: string;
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
  const idempotencyKey = typeof body.idempotencyKey === 'string' && IDEM_KEY_PATTERN.test(body.idempotencyKey.trim())
    ? body.idempotencyKey.trim()
    : `auto-${randomBytes(8).toString('hex')}`;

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

  if (!process.env.OPENAI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: 'Image studio service is not configured yet.', code: 'IMAGE_UNCONFIGURED' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const [studioSchema, jobsSchema] = await Promise.all([
    checkStudioSchemaReady(),
    checkStudioJobsSchemaReady(),
  ]);
  if ('code' in studioSchema) {
    return NextResponse.json(
      {
        error: locale === 'zh-TW'
          ? '手繪工作室資料表尚未初始化，本次未消耗額度。'
          : 'Studio database tables are pending migration. No allowance was used.',
        code: studioSchema.code,
      },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  if (jobsSchema.ok === false) {
    return NextResponse.json(
      { error: 'Async sketch job table is pending migration.', code: jobsSchema.code },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // Idempotency check BEFORE reserving allowance — repeated clicks never double-charge.
  const existing = await findExistingStudioJobByKey(member.id, idempotencyKey);
  if (existing) {
    return NextResponse.json(
      { ...serializeJobForClient(existing), reused: true },
      { status: existing.status === 'completed' ? 200 : 202, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const jobId = `JOB-${randomBytes(8).toString('hex').toUpperCase()}`;
  const preparedAssetId = randomUUID();
  const inlineRefBlob = !parentAssetId && typeof body.referenceImage === 'string'
    ? decodeSketchDataUrl(body.referenceImage)
    : null;
  let tempRefStoragePath: string | null = null;
  // Upload temp reference BEFORE reserving allowance so zero Storage I/O occurs between reserve and job insert.
  if (inlineRefBlob) {
    tempRefStoragePath = await saveTempJobReferenceBlob(member.id, jobId, inlineRefBlob);
  }

  let reservation;
  try {
    await reconcileStaleStudioJobsForMember(member).catch(() => 0);
    reservation = await reserveStudioAllowance(member, { isRefinement, parentAssetId, jobId });
  } catch (err) {
    await deleteTempJobReferenceBlob(tempRefStoragePath);
    if (err instanceof StudioQuotaError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    return NextResponse.json({ error: 'Unable to verify sketch allowance.' }, { status: 500 });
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

  const payload = {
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
  };

  const inserted = await insertStudioSketchJob({
    jobId,
    preparedAssetId,
    memberId: member.id,
    idempotencyKey,
    locale,
    reservation,
    requestPayload: payload,
    tempRefStoragePath,
  });

  if ('code' in inserted) {
    await deleteTempJobReferenceBlob(tempRefStoragePath);
    const msg = locale === 'zh-TW'
      ? '無法建立背景繪製任務，額度已自動退回。'
      : 'Could not enqueue background sketch job. Your allowance has been refunded.';
    // Job row was never inserted — refund reservation directly with retry (never call fail on missing row).
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await finalizeStudioAllowance(member, reservation, false);
        break;
      } catch {
        if (attempt === 1) {
          console.error('[novora] immediate reserve refund failed (sweeper will reconcile):', jobId, reservation.kind);
        }
      }
    }
    return NextResponse.json({ error: msg, code: inserted.code }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }

  if (inserted.reused) {
    // Concurrent duplicate request won the unique index; refund our redundant reservation cleanly.
    await deleteTempJobReferenceBlob(tempRefStoragePath);
    await finalizeStudioAllowance(member, reservation, false).catch(() => {});
    return NextResponse.json(
      { ...serializeJobForClient(inserted.job), reused: true },
      { status: inserted.job.status === 'completed' ? 200 : 202, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // Run generation cleanly in Next.js `after()` background execution so closing the tab never kills the job.
  after(async () => {
    try {
      const editBlob = inlineRefBlob ?? (await readTempJobReferenceBlob(tempRefStoragePath));
      const outcome = await runGuardedSketchGeneration({
        member,
        reservation,
        payload,
        editBlob,
        skipFinalizeOnFailure: true,
        preallocatedAssetId: preparedAssetId,
        onStageChange: async (stage, stageIndex) => {
          await updateStudioSketchJobStage(jobId, stage, stageIndex);
        },
      });
      if (outcome.ok === true) {
        const savedOk = await completeStudioSketchJob(jobId, outcome.data);
        if (!savedOk) {
          console.error('[novora] job completed image save but status update deferred for recovery:', jobId, outcome.data.assetId);
        }
      } else {
        const errCode = 'code' in outcome ? outcome.code : 'GENERATION_FAILED';
        const errMsg = 'error' in outcome ? outcome.error : 'Sketch generation failed.';
        await failStudioSketchJobAndRefundOnce(member, jobId, errCode, errMsg);
      }
    } catch {
      const recovered = await recoverCompletedSketchForJob(member, inserted.job).catch(() => null);
      if (!recovered) {
        const fallbackMsg = locale === 'zh-TW'
          ? '背景繪製中斷，系統已自動退回額度，請重新嘗試。'
          : 'Background sketch generation was interrupted. Your credit has been refunded automatically.';
        await failStudioSketchJobAndRefundOnce(member, jobId, 'JOB_EXCEPTION', fallbackMsg);
      }
    } finally {
      await deleteTempJobReferenceBlob(tempRefStoragePath);
    }
  });

  return NextResponse.json(
    { ...serializeJobForClient(inserted.job), reused: false },
    { status: 202, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
