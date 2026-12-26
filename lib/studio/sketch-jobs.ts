import { randomBytes, randomUUID } from 'node:crypto';
import { createSupabaseAdminClientOrNull } from '../server/supabase';
import { isStudioPackSchemaMissingError } from './pack-store';
import {
  finalizeStudioAllowance,
  findStudioSketchByAsset,
  readStudioMemberPaidCredits,
  readStudioMemberTrialStatus,
  reconcileOrphanStudioReservations,
  type StudioAllowanceReservation,
  type VerifiedStudioMember,
} from './server-store';
import type { SketchGenerationPayload, SketchGenerationResult } from './sketch-pipeline';

export type StudioSketchJobStatus = 'queued' | 'generating' | 'qa' | 'stamping' | 'completed' | 'failed';

export type StudioSketchJobRecord = {
  jobId: string;
  memberId: string;
  idempotencyKey: string;
  locale: 'en' | 'zh-TW';
  status: StudioSketchJobStatus;
  stageIndex: number;
  reservation: StudioAllowanceReservation;
  requestPayload: SketchGenerationPayload;
  tempRefStoragePath: string | null;
  resultAssetId: string | null;
  result: SketchGenerationResult | null;
  errorCode: string | null;
  errorMessage: string | null;
  refunded: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

const STALE_JOB_TIMEOUT_MS = 210_000;
const STAMPING_RECOVERY_DELAY_MS = 15_000;
const ACTIVE_STATUSES: StudioSketchJobStatus[] = ['queued', 'generating', 'qa', 'stamping'];

function sketchesBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET_AI_SKETCHES?.trim() || 'novora-ai-sketches';
}

function makeJobId(): string {
  return `JOB-${randomBytes(8).toString('hex').toUpperCase()}`;
}

/** Pure helper identifying stale reserved records not referenced by any active job. */
export function reconcileOrphanedReservedIds(input: {
  reserved: Array<{ id: string; createdAtMs: number; jobId?: string | null }>;
  activeReservationIds: Set<string>;
  activeJobIds: Set<string>;
  cutoffMs: number;
}): string[] {
  const orphans: string[] = [];
  for (const row of input.reserved) {
    if (row.createdAtMs >= input.cutoffMs) continue;
    if (input.activeReservationIds.has(row.id)) continue;
    if (row.jobId && input.activeJobIds.has(row.jobId)) continue;
    orphans.push(row.id);
  }
  return orphans;
}

/** Pure authoritative free-refinement counter (completed + active, clamped to [0, total]). */
export function computeAuthoritativeFreeRefinementsUsed(input: {
  completedCount: number;
  activeJobCount: number;
  total: number;
}): number {
  const total = Math.max(0, input.total);
  const used = Math.max(0, input.completedCount) + Math.max(0, input.activeJobCount);
  return Math.min(total, used);
}

export function isActiveJobStatus(status: StudioSketchJobStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

/** Pure in-memory job manager for zero-cost acceptance testing of idempotency, timeout recovery & isolation. */
export function createInMemorySketchJobStore(opts?: {
  onRefund?: (job: StudioSketchJobRecord) => Promise<void> | void;
  findSavedSketch?: (memberId: string, assetId: string) => Promise<SketchGenerationResult | null> | SketchGenerationResult | null;
  now?: () => number;
}) {
  const jobs = new Map<string, StudioSketchJobRecord>();
  const nowFn = opts?.now ?? (() => Date.now());

  return {
    jobs,
    createOrReuse(input: {
      memberId: string;
      idempotencyKey: string;
      locale: 'en' | 'zh-TW';
      reservation: StudioAllowanceReservation;
      requestPayload: SketchGenerationPayload;
      tempRefStoragePath?: string | null;
      preparedAssetId?: string;
    }): { job: StudioSketchJobRecord; reused: boolean } {
      for (const existing of jobs.values()) {
        if (
          existing.memberId === input.memberId &&
          existing.idempotencyKey === input.idempotencyKey &&
          existing.status !== 'failed'
        ) {
          return { job: { ...existing }, reused: true };
        }
      }
      const iso = new Date(nowFn()).toISOString();
      const resultAssetId = input.preparedAssetId ?? randomUUID();
      const job: StudioSketchJobRecord = {
        jobId: makeJobId(),
        memberId: input.memberId,
        idempotencyKey: input.idempotencyKey,
        locale: input.locale,
        status: 'queued',
        stageIndex: 0,
        reservation: input.reservation,
        requestPayload: input.requestPayload,
        tempRefStoragePath: input.tempRefStoragePath ?? null,
        resultAssetId,
        result: null,
        errorCode: null,
        errorMessage: null,
        refunded: false,
        createdAt: iso,
        updatedAt: iso,
        completedAt: null,
      };
      jobs.set(job.jobId, job);
      return { job: { ...job }, reused: false };
    },

    setStage(jobId: string, status: 'generating' | 'qa' | 'stamping', stageIndex: number) {
      const job = jobs.get(jobId);
      if (!job || !isActiveJobStatus(job.status)) return;
      job.status = status;
      job.stageIndex = stageIndex;
      job.updatedAt = new Date(nowFn()).toISOString();
    },

    setPreparedAssetId(jobId: string, assetId: string) {
      const job = jobs.get(jobId);
      if (!job || !isActiveJobStatus(job.status)) return;
      job.resultAssetId = assetId;
      job.updatedAt = new Date(nowFn()).toISOString();
    },

    complete(jobId: string, result: SketchGenerationResult) {
      const job = jobs.get(jobId);
      if (!job || !isActiveJobStatus(job.status)) return;
      const iso = new Date(nowFn()).toISOString();
      job.status = 'completed';
      job.stageIndex = 3;
      job.resultAssetId = result.assetId;
      job.result = result;
      job.updatedAt = iso;
      job.completedAt = iso;
    },

    async failAndRefundOnce(jobId: string, errorCode: string, errorMessage: string): Promise<boolean> {
      const job = jobs.get(jobId);
      if (!job || !isActiveJobStatus(job.status)) return false;
      // Never fail or refund a job whose preallocated sketch was already saved.
      if (job.resultAssetId && (await this.tryRecoverSavedSketch(job))) {
        return false;
      }
      const iso = new Date(nowFn()).toISOString();
      // Two-phase refund: persist failed with refunded=false FIRST, flip refunded=true ONLY if onRefund succeeds.
      job.status = 'failed';
      job.errorCode = errorCode;
      job.errorMessage = errorMessage;
      job.refunded = false;
      job.updatedAt = iso;
      job.completedAt = iso;
      try {
        await opts?.onRefund?.({ ...job });
        job.refunded = true;
        return true;
      } catch {
        return false;
      }
    },

    async retryPendingRefund(jobId: string): Promise<boolean> {
      const job = jobs.get(jobId);
      if (!job || job.status !== 'failed' || job.refunded) return false;
      try {
        await opts?.onRefund?.({ ...job });
        job.refunded = true;
        job.updatedAt = new Date(nowFn()).toISOString();
        return true;
      } catch {
        return false;
      }
    },

    async tryRecoverSavedSketch(job: StudioSketchJobRecord): Promise<boolean> {
      if (!job.resultAssetId || !opts?.findSavedSketch) return false;
      const saved = await opts.findSavedSketch(job.memberId, job.resultAssetId);
      if (!saved) return false;
      this.complete(job.jobId, saved);
      return true;
    },

    async getForMember(memberId: string, jobId: string): Promise<StudioSketchJobRecord | null> {
      const job = jobs.get(jobId);
      if (!job || job.memberId !== memberId) return null;
      const ageMs = nowFn() - Date.parse(job.updatedAt);
      if (job.status === 'stamping' && ageMs > STAMPING_RECOVERY_DELAY_MS) {
        const recovered = await this.tryRecoverSavedSketch(job);
        if (recovered) return { ...job };
      }
      if (isActiveJobStatus(job.status) && ageMs > STALE_JOB_TIMEOUT_MS) {
        const recovered = await this.tryRecoverSavedSketch(job);
        if (!recovered) {
          await this.failAndRefundOnce(
            jobId,
            'JOB_TIMEOUT',
            job.locale === 'zh-TW'
              ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
              : 'Sketch generation timed out. Your credit has been refunded automatically.',
          );
        }
      } else if (job.status === 'failed' && !job.refunded) {
        await this.retryPendingRefund(jobId);
      }
      return { ...job };
    },

    async reconcileAllStale(): Promise<{ scanned: number; refunded: number; recovered: number }> {
      let scanned = 0;
      let refunded = 0;
      let recovered = 0;
      const now = nowFn();
      for (const job of jobs.values()) {
        if (isActiveJobStatus(job.status) && now - Date.parse(job.updatedAt) > STALE_JOB_TIMEOUT_MS) {
          scanned += 1;
          const gotSketch = await this.tryRecoverSavedSketch(job);
          if (gotSketch) {
            recovered += 1;
            continue;
          }
          const ok = await this.failAndRefundOnce(
            job.jobId,
            'JOB_TIMEOUT',
            job.locale === 'zh-TW'
              ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
              : 'Sketch generation timed out. Your credit has been refunded automatically.',
          );
          if (ok) refunded += 1;
        } else if (job.status === 'failed' && !job.refunded) {
          scanned += 1;
          const ok = await this.retryPendingRefund(job.jobId);
          if (ok) refunded += 1;
        }
      }
      return { scanned, refunded, recovered };
    },
  };
}

function mapJobRow(row: Record<string, unknown>): StudioSketchJobRecord {
  return {
    jobId: String(row.job_id),
    memberId: String(row.member_id),
    idempotencyKey: String(row.idempotency_key),
    locale: row.locale === 'zh-TW' ? 'zh-TW' : 'en',
    status: row.status as StudioSketchJobStatus,
    stageIndex: Number(row.stage_index ?? 0),
    reservation: row.reservation_json as StudioAllowanceReservation,
    requestPayload: row.request_payload_json as SketchGenerationPayload,
    tempRefStoragePath: row.temp_ref_storage_path ? String(row.temp_ref_storage_path) : null,
    resultAssetId: row.result_asset_id ? String(row.result_asset_id) : null,
    result: (row.result_payload_json as SketchGenerationResult | null) ?? null,
    errorCode: row.error_code ? String(row.error_code) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    refunded: Boolean(row.refunded),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    completedAt: row.completed_at ? String(row.completed_at) : null,
  };
}

export async function checkStudioJobsSchemaReady(): Promise<{ ok: true } | { ok: false; code: 'STUDIO_JOBS_SCHEMA_PENDING' | 'STORAGE_UNAVAILABLE' }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    return process.env.NODE_ENV === 'production'
      ? { ok: false, code: 'STORAGE_UNAVAILABLE' }
      : { ok: false, code: 'STUDIO_JOBS_SCHEMA_PENDING' };
  }
  const { error } = await db.from('novora_studio_sketch_jobs').select('job_id').limit(1);
  if (error) {
    return isStudioPackSchemaMissingError(error)
      ? { ok: false, code: 'STUDIO_JOBS_SCHEMA_PENDING' }
      : { ok: false, code: 'STORAGE_UNAVAILABLE' };
  }
  return { ok: true };
}

export async function findExistingStudioJobByKey(
  memberId: string,
  idempotencyKey: string,
): Promise<StudioSketchJobRecord | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const { data, error } = await db
    .from('novora_studio_sketch_jobs')
    .select('*')
    .eq('member_id', memberId)
    .eq('idempotency_key', idempotencyKey)
    .neq('status', 'failed')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return mapJobRow(data as Record<string, unknown>);
}

export async function insertStudioSketchJob(input: {
  jobId?: string;
  preparedAssetId?: string;
  memberId: string;
  idempotencyKey: string;
  locale: 'en' | 'zh-TW';
  reservation: StudioAllowanceReservation;
  requestPayload: SketchGenerationPayload;
  tempRefStoragePath?: string | null;
}): Promise<{ job: StudioSketchJobRecord; reused: boolean } | { code: 'STUDIO_JOBS_SCHEMA_PENDING' | 'STORAGE_UNAVAILABLE' }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    return { code: 'STUDIO_JOBS_SCHEMA_PENDING' };
  }
  const jobId = input.jobId ?? makeJobId();
  const resultAssetId = input.preparedAssetId ?? randomUUID();
  const { data, error } = await db
    .from('novora_studio_sketch_jobs')
    .insert({
      job_id: jobId,
      member_id: input.memberId,
      idempotency_key: input.idempotencyKey,
      locale: input.locale,
      status: 'queued',
      stage_index: 0,
      reservation_kind: input.reservation.kind,
      reservation_json: input.reservation,
      request_payload_json: input.requestPayload,
      temp_ref_storage_path: input.tempRefStoragePath ?? null,
      result_asset_id: resultAssetId,
    })
    .select('*')
    .single();
  if (error) {
    if (error.code === '23505') {
      const existing = await findExistingStudioJobByKey(input.memberId, input.idempotencyKey);
      if (existing) return { job: existing, reused: true };
    }
    return isStudioPackSchemaMissingError(error)
      ? { code: 'STUDIO_JOBS_SCHEMA_PENDING' }
      : { code: 'STORAGE_UNAVAILABLE' };
  }
  return { job: mapJobRow(data as Record<string, unknown>), reused: false };
}

export async function updateStudioSketchJobStage(
  jobId: string,
  status: 'generating' | 'qa' | 'stamping',
  stageIndex: number,
): Promise<void> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return;
  try {
    await db
      .from('novora_studio_sketch_jobs')
      .update({
        status,
        stage_index: stageIndex,
        updated_at: new Date().toISOString(),
      })
      .eq('job_id', jobId)
      .in('status', ACTIVE_STATUSES);
  } catch {
    // Best-effort progress update.
  }
}

export async function recordJobPreparedAssetId(jobId: string, assetId: string): Promise<void> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return;
  try {
    await db
      .from('novora_studio_sketch_jobs')
      .update({
        result_asset_id: assetId,
        updated_at: new Date().toISOString(),
      })
      .eq('job_id', jobId)
      .in('status', ACTIVE_STATUSES);
  } catch {
    // Best-effort checkpoint prior to storage save.
  }
}

export async function completeStudioSketchJob(
  jobId: string,
  result: SketchGenerationResult,
): Promise<boolean> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return false;
  const delays = [0, 250, 700, 1500];
  for (const delayMs of delays) {
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    try {
      const iso = new Date().toISOString();
      const { error } = await db
        .from('novora_studio_sketch_jobs')
        .update({
          status: 'completed',
          stage_index: 3,
          result_sketch_id: result.sketchId,
          result_asset_id: result.assetId,
          result_payload_json: result,
          updated_at: iso,
          completed_at: iso,
        })
        .eq('job_id', jobId)
        .in('status', ACTIVE_STATUSES);
      if (!error) return true;
    } catch {
      // Retry transiently.
    }
  }
  console.error('[novora] completeStudioSketchJob exhausted retries for job:', jobId);
  return false;
}

export async function recoverCompletedSketchForJob(
  member: VerifiedStudioMember,
  job: StudioSketchJobRecord,
): Promise<StudioSketchJobRecord | null> {
  if (!job.resultAssetId) return null;
  const saved = await findStudioSketchByAsset(member.id, job.resultAssetId).catch(() => null);
  if (!saved) return null;

  await finalizeStudioAllowance(member, job.reservation, true).catch(() => {});
  const [trialStatus, paidCredits] = await Promise.all([
    readStudioMemberTrialStatus(member).catch(() => null),
    readStudioMemberPaidCredits(member.id).catch(() => ({ available: 0, usable: false })),
  ]);

  const recoveredResult: SketchGenerationResult = {
    sketchId: saved.sketchId,
    rootSketchId: saved.rootSketchId,
    assetId: saved.assetId,
    assetUrl: `/api/studio-assets/${saved.assetId}`,
    title: saved.title,
    brief: saved.brief,
    detailNotes: saved.detailNotes ?? { locale: saved.locale, heading: saved.locale === 'zh-TW' ? '手稿細節介紹' : 'Design Detail Notes', items: [], callouts: [] },
    usedFreeToday: saved.usedFreeToday,
    usedPaidCredit: job.reservation.kind === 'paid_credit' || job.reservation.kind === 'studio_pack',
    paidCreditsAvailable: paidCredits.available,
    paidCreditsUsable: paidCredits.usable,
    usedFreeRefinement: saved.isFreeRefinement,
    refinementsTotal: saved.freeRefinementsTotal,
    refinementsUsed: saved.freeRefinementsUsed,
    refinementsRemaining: Math.max(0, saved.freeRefinementsTotal - saved.freeRefinementsUsed),
    trialStatus,
    backupEmailStatus: 'skipped',
    backupEmailTo: null,
    qaSummary: {
      topology: saved.brief.category,
      rulesCheckedCount: 0,
      metalPurityLock: null,
      visionAudited: true,
      autoRepaired: false,
      passed: true,
    },
  };
  await completeStudioSketchJob(job.jobId, recoveredResult);
  return {
    ...job,
    status: 'completed',
    stageIndex: 3,
    result: recoveredResult,
    completedAt: new Date().toISOString(),
  };
}

export async function failStudioSketchJobAndRefundOnce(
  member: VerifiedStudioMember,
  jobId: string,
  errorCode: string,
  errorMessage: string,
): Promise<boolean> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return false;
  // Never fail or refund a job whose preallocated sketch was already saved.
  const { data: currentRow } = await db
    .from('novora_studio_sketch_jobs')
    .select('*')
    .eq('job_id', jobId)
    .eq('member_id', member.id)
    .in('status', ACTIVE_STATUSES)
    .maybeSingle();
  if (!currentRow) return false;
  const currentJob = mapJobRow(currentRow as Record<string, unknown>);
  if (currentJob.resultAssetId) {
    const recovered = await recoverCompletedSketchForJob(member, currentJob);
    if (recovered) return false;
  }
  const iso = new Date().toISOString();
  // Two-phase honest refund: mark failed with refunded=false FIRST; only set refunded=true after refund succeeds!
  const { data, error } = await db
    .from('novora_studio_sketch_jobs')
    .update({
      status: 'failed',
      error_code: errorCode,
      error_message: errorMessage,
      refunded: false,
      updated_at: iso,
      completed_at: iso,
    })
    .eq('job_id', jobId)
    .eq('member_id', member.id)
    .in('status', ACTIVE_STATUSES)
    .select('reservation_json')
    .maybeSingle();

  if (error || !data) return false;
  try {
    await finalizeStudioAllowance(member, data.reservation_json as StudioAllowanceReservation, false);
    await db
      .from('novora_studio_sketch_jobs')
      .update({ refunded: true, updated_at: new Date().toISOString() })
      .eq('job_id', jobId)
      .eq('member_id', member.id)
      .eq('status', 'failed')
      .eq('refunded', false);
    return true;
  } catch (err) {
    console.error('[novora] refund failed for job (will retry via sweeper):', jobId, err instanceof Error ? err.message : err);
    return false;
  }
}

export async function retryPendingJobRefund(
  member: VerifiedStudioMember,
  jobId: string,
): Promise<boolean> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return false;
  const { data, error } = await db
    .from('novora_studio_sketch_jobs')
    .select('reservation_json')
    .eq('job_id', jobId)
    .eq('member_id', member.id)
    .eq('status', 'failed')
    .eq('refunded', false)
    .maybeSingle();
  if (error || !data) return false;
  try {
    await finalizeStudioAllowance(member, data.reservation_json as StudioAllowanceReservation, false);
    const { error: updErr } = await db
      .from('novora_studio_sketch_jobs')
      .update({ refunded: true, updated_at: new Date().toISOString() })
      .eq('job_id', jobId)
      .eq('member_id', member.id)
      .eq('status', 'failed')
      .eq('refunded', false);
    return !updErr;
  } catch (err) {
    console.error('[novora] retryPendingJobRefund failed for job:', jobId, err instanceof Error ? err.message : err);
    return false;
  }
}

export async function getStudioSketchJobForMember(
  member: VerifiedStudioMember,
  jobId: string,
): Promise<StudioSketchJobRecord | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const { data, error } = await db
    .from('novora_studio_sketch_jobs')
    .select('*')
    .eq('job_id', jobId)
    .eq('member_id', member.id)
    .maybeSingle();
  if (error || !data) return null;
  const job = mapJobRow(data as Record<string, unknown>);
  const ageMs = Date.now() - Date.parse(job.updatedAt);
  if (job.status === 'stamping' && ageMs > STAMPING_RECOVERY_DELAY_MS) {
    const recovered = await recoverCompletedSketchForJob(member, job);
    if (recovered) return recovered;
  }
  if (isActiveJobStatus(job.status) && ageMs > STALE_JOB_TIMEOUT_MS) {
    const recovered = await recoverCompletedSketchForJob(member, job);
    if (recovered) return recovered;
    const msg = job.locale === 'zh-TW'
      ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
      : 'Sketch generation timed out. Your credit has been refunded automatically.';
    const refunded = await failStudioSketchJobAndRefundOnce(member, job.jobId, 'JOB_TIMEOUT', msg);
    return {
      ...job,
      status: 'failed',
      errorCode: 'JOB_TIMEOUT',
      errorMessage: msg,
      refunded,
    };
  }
  if (job.status === 'failed' && !job.refunded) {
    const refunded = await retryPendingJobRefund(member, job.jobId);
    return { ...job, refunded };
  }
  return job;
}

export async function findLatestActiveStudioSketchJob(
  member: VerifiedStudioMember,
): Promise<StudioSketchJobRecord | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const { data, error } = await db
    .from('novora_studio_sketch_jobs')
    .select('*')
    .eq('member_id', member.id)
    .in('status', ACTIVE_STATUSES)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const job = mapJobRow(data as Record<string, unknown>);
  return getStudioSketchJobForMember(member, job.jobId);
}

export async function reconcileStaleStudioJobsForMember(
  member: VerifiedStudioMember,
  limit = 10,
): Promise<number> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return 0;
  const cutoff = new Date(Date.now() - STALE_JOB_TIMEOUT_MS).toISOString();
  try {
    const [{ data: staleRows }, { data: unrefundedRows }] = await Promise.all([
      db
        .from('novora_studio_sketch_jobs')
        .select('*')
        .eq('member_id', member.id)
        .in('status', ACTIVE_STATUSES)
        .lt('updated_at', cutoff)
        .limit(Math.max(1, Math.min(25, limit))),
      db
        .from('novora_studio_sketch_jobs')
        .select('job_id')
        .eq('member_id', member.id)
        .eq('status', 'failed')
        .eq('refunded', false)
        .limit(Math.max(1, Math.min(25, limit))),
    ]);
    let refunded = 0;
    for (const raw of staleRows ?? []) {
      const job = mapJobRow(raw as Record<string, unknown>);
      const recovered = await recoverCompletedSketchForJob(member, job);
      if (recovered) {
        await deleteTempJobReferenceBlob(job.tempRefStoragePath);
        continue;
      }
      const msg = job.locale === 'zh-TW'
        ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
        : 'Sketch generation timed out. Your credit has been refunded automatically.';
      const changed = await failStudioSketchJobAndRefundOnce(member, job.jobId, 'JOB_TIMEOUT', msg);
      if (changed) {
        refunded += 1;
        await deleteTempJobReferenceBlob(job.tempRefStoragePath);
      }
    }
    for (const row of unrefundedRows ?? []) {
      const changed = await retryPendingJobRefund(member, String(row.job_id));
      if (changed) refunded += 1;
    }
    const orphanRes = await reconcileOrphanStudioReservations({ memberId: member.id, staleCutoffIso: cutoff }).catch(() => null);
    return refunded + (orphanRes?.total ?? 0);
  } catch {
    return 0;
  }
}

export async function reconcileAllStaleStudioJobs(
  limit = 50,
): Promise<{ scanned: number; refunded: number; recovered: number; orphansReturned: number }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return { scanned: 0, refunded: 0, recovered: 0, orphansReturned: 0 };
  const cutoff = new Date(Date.now() - STALE_JOB_TIMEOUT_MS).toISOString();
  try {
    const [{ data: staleRows }, { data: unrefundedRows }] = await Promise.all([
      db
        .from('novora_studio_sketch_jobs')
        .select('*')
        .in('status', ACTIVE_STATUSES)
        .lt('updated_at', cutoff)
        .order('updated_at', { ascending: true })
        .limit(Math.max(1, Math.min(100, limit))),
      db
        .from('novora_studio_sketch_jobs')
        .select('job_id, member_id')
        .eq('status', 'failed')
        .eq('refunded', false)
        .order('updated_at', { ascending: true })
        .limit(Math.max(1, Math.min(100, limit))),
    ]);
    let refunded = 0;
    let recovered = 0;
    for (const raw of staleRows ?? []) {
      const job = mapJobRow(raw as Record<string, unknown>);
      const member: VerifiedStudioMember = { id: job.memberId, email: '' };
      const gotSketch = await recoverCompletedSketchForJob(member, job);
      if (gotSketch) {
        recovered += 1;
        await deleteTempJobReferenceBlob(job.tempRefStoragePath);
        continue;
      }
      const msg = job.locale === 'zh-TW'
        ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
        : 'Sketch generation timed out. Your credit has been refunded automatically.';
      const changed = await failStudioSketchJobAndRefundOnce(member, job.jobId, 'JOB_TIMEOUT', msg);
      if (changed) {
        refunded += 1;
        await deleteTempJobReferenceBlob(job.tempRefStoragePath);
      }
    }
    for (const row of unrefundedRows ?? []) {
      const changed = await retryPendingJobRefund({ id: String(row.member_id), email: '' }, String(row.job_id));
      if (changed) refunded += 1;
    }
    const orphanRes = await reconcileOrphanStudioReservations({ staleCutoffIso: cutoff }).catch(() => ({ total: 0 }));
    return {
      scanned: (staleRows?.length ?? 0) + (unrefundedRows?.length ?? 0),
      refunded,
      recovered,
      orphansReturned: orphanRes.total,
    };
  } catch {
    return { scanned: 0, refunded: 0, recovered: 0, orphansReturned: 0 };
  }
}

export async function saveTempJobReferenceBlob(
  memberId: string,
  jobId: string,
  blob: Blob,
): Promise<string | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  const storagePath = `studio-temp-refs/${memberId}/${jobId}.bin`;
  try {
    const bytes = Buffer.from(await blob.arrayBuffer());
    const { error } = await db.storage
      .from(sketchesBucket())
      .upload(storagePath, bytes, { contentType: blob.type || 'image/png', upsert: true });
    return error ? null : storagePath;
  } catch {
    return null;
  }
}

export async function readTempJobReferenceBlob(storagePath: string | null): Promise<Blob | null> {
  if (!storagePath) return null;
  const db = createSupabaseAdminClientOrNull();
  if (!db) return null;
  try {
    const { data, error } = await db.storage.from(sketchesBucket()).download(storagePath);
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

export async function deleteTempJobReferenceBlob(storagePath: string | null): Promise<void> {
  if (!storagePath) return;
  const db = createSupabaseAdminClientOrNull();
  if (!db) return;
  try {
    await db.storage.from(sketchesBucket()).remove([storagePath]);
  } catch {
    // Best-effort cleanup.
  }
}

export function serializeJobForClient(job: StudioSketchJobRecord) {
  let errorMessage = job.errorMessage;
  if (job.status === 'failed' && !job.refunded) {
    errorMessage = job.locale === 'zh-TW'
      ? '本次繪製未完成，額度退回仍在背景重試處理中，請稍候重新整理查看餘額。'
      : 'Sketch generation did not complete; your credit refund is still retrying automatically. Please check your balance shortly.';
  }
  return {
    jobId: job.jobId,
    status: job.status,
    stageIndex: job.stageIndex,
    result: job.status === 'completed' ? job.result : null,
    errorCode: job.errorCode,
    errorMessage,
    refunded: job.refunded,
    updatedAt: job.updatedAt,
  };
}
