import { randomBytes } from 'node:crypto';
import { createSupabaseAdminClientOrNull } from '../server/supabase';
import { isStudioPackSchemaMissingError } from './pack-store';
import { finalizeStudioAllowance, type StudioAllowanceReservation, type VerifiedStudioMember } from './server-store';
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
  result: SketchGenerationResult | null;
  errorCode: string | null;
  errorMessage: string | null;
  refunded: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

const STALE_JOB_TIMEOUT_MS = 210_000;
const ACTIVE_STATUSES: StudioSketchJobStatus[] = ['queued', 'generating', 'qa', 'stamping'];

function sketchesBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET_AI_SKETCHES?.trim() || 'novora-ai-sketches';
}

function makeJobId(): string {
  return `JOB-${randomBytes(8).toString('hex').toUpperCase()}`;
}

export function isActiveJobStatus(status: StudioSketchJobStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

/** Pure in-memory job manager for zero-cost acceptance testing of idempotency, timeout recovery & isolation. */
export function createInMemorySketchJobStore(opts?: {
  onRefund?: (job: StudioSketchJobRecord) => Promise<void> | void;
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

    complete(jobId: string, result: SketchGenerationResult) {
      const job = jobs.get(jobId);
      if (!job || !isActiveJobStatus(job.status)) return;
      const iso = new Date(nowFn()).toISOString();
      job.status = 'completed';
      job.stageIndex = 3;
      job.result = result;
      job.updatedAt = iso;
      job.completedAt = iso;
    },

    async failAndRefundOnce(jobId: string, errorCode: string, errorMessage: string): Promise<boolean> {
      const job = jobs.get(jobId);
      if (!job || !isActiveJobStatus(job.status)) return false;
      const iso = new Date(nowFn()).toISOString();
      job.status = 'failed';
      job.errorCode = errorCode;
      job.errorMessage = errorMessage;
      job.refunded = true;
      job.updatedAt = iso;
      job.completedAt = iso;
      await opts?.onRefund?.({ ...job });
      return true;
    },

    async getForMember(memberId: string, jobId: string): Promise<StudioSketchJobRecord | null> {
      const job = jobs.get(jobId);
      if (!job || job.memberId !== memberId) return null;
      if (isActiveJobStatus(job.status) && nowFn() - Date.parse(job.updatedAt) > STALE_JOB_TIMEOUT_MS) {
        await this.failAndRefundOnce(
          jobId,
          'JOB_TIMEOUT',
          job.locale === 'zh-TW'
            ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
            : 'Sketch generation timed out. Your credit has been refunded automatically.',
        );
      }
      return { ...job };
    },

    async reconcileAllStale(): Promise<{ scanned: number; refunded: number }> {
      let scanned = 0;
      let refunded = 0;
      const now = nowFn();
      for (const job of jobs.values()) {
        if (isActiveJobStatus(job.status) && now - Date.parse(job.updatedAt) > STALE_JOB_TIMEOUT_MS) {
          scanned += 1;
          const ok = await this.failAndRefundOnce(
            job.jobId,
            'JOB_TIMEOUT',
            job.locale === 'zh-TW'
              ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
              : 'Sketch generation timed out. Your credit has been refunded automatically.',
          );
          if (ok) refunded += 1;
        }
      }
      return { scanned, refunded };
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

export async function completeStudioSketchJob(
  jobId: string,
  result: SketchGenerationResult,
): Promise<void> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return;
  const iso = new Date().toISOString();
  await db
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
}

export async function failStudioSketchJobAndRefundOnce(
  member: VerifiedStudioMember,
  jobId: string,
  errorCode: string,
  errorMessage: string,
): Promise<boolean> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return false;
  const iso = new Date().toISOString();
  const { data, error } = await db
    .from('novora_studio_sketch_jobs')
    .update({
      status: 'failed',
      error_code: errorCode,
      error_message: errorMessage,
      refunded: true,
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
  } catch {
    // Refund attempt logged at caller; state stays failed + refunded flag avoids double refund.
  }
  return true;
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
  if (isActiveJobStatus(job.status) && Date.now() - Date.parse(job.updatedAt) > STALE_JOB_TIMEOUT_MS) {
    const msg = job.locale === 'zh-TW'
      ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
      : 'Sketch generation timed out. Your credit has been refunded automatically.';
    await failStudioSketchJobAndRefundOnce(member, job.jobId, 'JOB_TIMEOUT', msg);
    return {
      ...job,
      status: 'failed',
      errorCode: 'JOB_TIMEOUT',
      errorMessage: msg,
      refunded: true,
    };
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
    const { data, error } = await db
      .from('novora_studio_sketch_jobs')
      .select('job_id, locale, temp_ref_storage_path')
      .eq('member_id', member.id)
      .in('status', ACTIVE_STATUSES)
      .lt('updated_at', cutoff)
      .limit(Math.max(1, Math.min(25, limit)));
    if (error || !data?.length) return 0;
    let refunded = 0;
    for (const row of data) {
      const msg = row.locale === 'zh-TW'
        ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
        : 'Sketch generation timed out. Your credit has been refunded automatically.';
      const changed = await failStudioSketchJobAndRefundOnce(member, String(row.job_id), 'JOB_TIMEOUT', msg);
      if (changed) {
        refunded += 1;
        await deleteTempJobReferenceBlob(row.temp_ref_storage_path ? String(row.temp_ref_storage_path) : null);
      }
    }
    return refunded;
  } catch {
    return 0;
  }
}

export async function reconcileAllStaleStudioJobs(
  limit = 50,
): Promise<{ scanned: number; refunded: number }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) return { scanned: 0, refunded: 0 };
  const cutoff = new Date(Date.now() - STALE_JOB_TIMEOUT_MS).toISOString();
  try {
    const { data, error } = await db
      .from('novora_studio_sketch_jobs')
      .select('job_id, member_id, locale, temp_ref_storage_path')
      .in('status', ACTIVE_STATUSES)
      .lt('updated_at', cutoff)
      .order('updated_at', { ascending: true })
      .limit(Math.max(1, Math.min(100, limit)));
    if (error || !data?.length) return { scanned: 0, refunded: 0 };
    let refunded = 0;
    for (const row of data) {
      const msg = row.locale === 'zh-TW'
        ? '繪製逾時，系統已自動退回額度，請重新嘗試。'
        : 'Sketch generation timed out. Your credit has been refunded automatically.';
      const changed = await failStudioSketchJobAndRefundOnce(
        { id: String(row.member_id), email: '' },
        String(row.job_id),
        'JOB_TIMEOUT',
        msg,
      );
      if (changed) {
        refunded += 1;
        await deleteTempJobReferenceBlob(row.temp_ref_storage_path ? String(row.temp_ref_storage_path) : null);
      }
    }
    return { scanned: data.length, refunded };
  } catch {
    return { scanned: 0, refunded: 0 };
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
  return {
    jobId: job.jobId,
    status: job.status,
    stageIndex: job.stageIndex,
    result: job.status === 'completed' ? job.result : null,
    errorCode: job.errorCode,
    errorMessage: job.errorMessage,
    refunded: job.refunded,
    updatedAt: job.updatedAt,
  };
}
