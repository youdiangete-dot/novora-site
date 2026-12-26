import 'server-only';

import { randomBytes, randomUUID } from 'node:crypto';
import type { LocalizedDetailCard, SketchBriefForGuard } from './sketch-guardrails';
import {
  MEMBER_SESSION,
  membershipEmailAllowed,
  verifyMemberToken,
} from '../server/membership-session';
import { reserveMemberSketch, settleMemberSketch } from '../server/member-daily-sketch';
import { createSupabaseAdminClientOrNull } from '../server/supabase';
import {
  evaluateFreeTrialStatus,
  resolveFreeTrialConfig,
  type StudioFreeTrialStatus,
} from './trial-policy';
import {
  createStudioPaidCreditManager,
  createSupabasePaidCreditDriver,
  isStudioPaidCreditConsumeEnabled,
  resolveStudioPaidCreditEnvironment,
} from './paid-credit';
import {
  countStudioPackAvailableUnits,
  reserveStudioPackUnit,
  settleStudioPackUnit,
} from './pack-store';

export const FREE_REFINEMENTS_PER_SKETCH = 3;

export function isStudioOwnerTestMember(email: string): boolean {
  return process.env.VERCEL_ENV === 'production' && email.trim().toLowerCase() === 'youdiangete@gmail.com';
}

export async function checkStudioSchemaReady(): Promise<
  { ok: true } | { ok: false; code: 'STUDIO_SCHEMA_PENDING' | 'STORAGE_UNAVAILABLE' }
> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    return process.env.NODE_ENV !== 'production'
      ? { ok: true }
      : { ok: false, code: 'STORAGE_UNAVAILABLE' };
  }
  const { error } = await db.from('novora_studio_sketches').select('sketch_id').limit(1);
  if (error) {
    const code = typeof error.code === 'string' ? error.code : '';
    const msg = typeof error.message === 'string' ? error.message : '';
    if (
      code === '42P01' ||
      code === 'PGRST205' ||
      /does not exist|could not find the table/i.test(msg)
    ) {
      return { ok: false, code: 'STUDIO_SCHEMA_PENDING' };
    }
    return { ok: false, code: 'STORAGE_UNAVAILABLE' };
  }
  return { ok: true };
}

export async function deleteStudioAssetBestEffort(storagePath: string): Promise<void> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    for (const [id] of devStore().assets) {
      if (storagePath.endsWith(`/${id}.png`)) {
        devStore().assets.delete(id);
        break;
      }
    }
    return;
  }
  try {
    await db.storage.from(sketchesBucket()).remove([storagePath]);
  } catch {
    // Best-effort cleanup of orphaned uploads.
  }
}

export async function deleteStudioSketchBestEffort(sketchId: string): Promise<void> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    devStore().sketches.delete(sketchId);
    return;
  }
  try {
    await db.from('novora_studio_sketches').delete().eq('sketch_id', sketchId);
  } catch {
    // Best-effort cleanup of orphaned sketch metadata rows.
  }
}

export type VerifiedStudioMember = {
  id: string;
  email: string;
  createdAt?: string | null;
};

export type StudioSketchRecord = {
  sketchId: string;
  rootSketchId: string;
  memberId: string;
  assetId: string;
  storagePath: string;
  title: string;
  locale: 'en' | 'zh-TW';
  brief: SketchBriefForGuard;
  detailNotes: LocalizedDetailCard | null;
  usedFreeToday: boolean;
  isFreeRefinement: boolean;
  freeRefinementsTotal: number;
  freeRefinementsUsed: number;
  parentAssetId: string | null;
  createdAt: string;
};

export type StudioShareVote = {
  voterName: string;
  verdict: 'love' | 'tweak' | 'question';
  comment: string | null;
  createdAt: string;
};

export type StudioShareRecord = {
  shareId: string;
  ownerMemberId: string;
  assetId: string;
  storagePath: string;
  title: string;
  storyNote: string | null;
  locale: 'en' | 'zh-TW';
  showPricing: false;
  createdAt: string;
  votes: StudioShareVote[];
};

export type StudioInquiryRecord = {
  inquiryId: string;
  memberId: string | null;
  sketchId: string | null;
  assetId: string | null;
  title: string;
  briefSummary: string | null;
  clientName: string | null;
  clientEmail: string;
  message: string;
  locale: 'en' | 'zh-TW';
  studioEmail: string;
  emailStatus: 'sent' | 'local_recorded';
  resendMessageId: string | null;
  createdAt: string;
};

export type StudioAllowanceReservation =
  | {
      kind: 'free_refinement';
      rootSketchId: string;
      refinementsTotal: number;
      refinementsUsed: number;
      refinementsRemaining: number;
      attemptId: null;
      usedFreeToday: false;
      jobId?: string | null;
      refinementAttemptId?: string;
    }
  | {
      kind: 'daily_free';
      rootSketchId: null;
      refinementsTotal: number;
      refinementsUsed: 0;
      refinementsRemaining: number;
      attemptId: string;
      usedFreeToday: true;
    }
  | {
      kind: 'paid_credit';
      rootSketchId: null;
      refinementsTotal: number;
      refinementsUsed: 0;
      refinementsRemaining: number;
      orderId: string;
      attemptId: string;
      usedFreeToday: false;
    }
  | {
      kind: 'studio_pack';
      rootSketchId: null;
      refinementsTotal: number;
      refinementsUsed: 0;
      refinementsRemaining: number;
      orderId: string;
      usageId: string;
      usedFreeToday: false;
    };

export async function readStudioMemberPaidCredits(
  memberId: string,
): Promise<{ available: number; usable: boolean }> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    return { available: 0, usable: false };
  }
  const env = resolveStudioPaidCreditEnvironment();
  const [packUnits, legacyUnits] = await Promise.all([
    countStudioPackAvailableUnits(memberId, env),
    (async () => {
      try {
        const manager = createStudioPaidCreditManager(createSupabasePaidCreditDriver(db));
        return await manager.countAvailableCredits(memberId, env);
      } catch {
        return 0;
      }
    })(),
  ]);
  const available = packUnits + legacyUnits;
  return {
    available,
    usable: available > 0 && (packUnits > 0 || isStudioPaidCreditConsumeEnabled()),
  };
}

export class StudioQuotaError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(message: string, status = 402, code = 'QUOTA_EXCEEDED') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type DevMemoryStore = {
  sketches: Map<string, StudioSketchRecord>;
  assets: Map<string, { bytes: Buffer; mimeType: string; ownerMemberId: string }>;
  shares: Map<string, StudioShareRecord>;
  inquiries: Map<string, StudioInquiryRecord>;
  dailyUsed: Set<string>;
  settledRefinementAttemptIds: Set<string>;
};

const settledSyncRefinements = new Set<string>();

const globalStore = globalThis as typeof globalThis & { __novoraStudioDevStore?: DevMemoryStore };
function devStore(): DevMemoryStore {
  if (!globalStore.__novoraStudioDevStore) {
    globalStore.__novoraStudioDevStore = {
      sketches: new Map(),
      assets: new Map(),
      shares: new Map(),
      inquiries: new Map(),
      dailyUsed: new Set(),
      settledRefinementAttemptIds: new Set(),
    };
  }
  return globalStore.__novoraStudioDevStore;
}

function sketchesBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET_AI_SKETCHES?.trim() || 'novora-ai-sketches';
}

function taipeiDateKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    const raw = part.slice(idx + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

export async function readStudioMember(request: Request): Promise<VerifiedStudioMember | null> {
  const token = parseCookieHeader(request.headers.get('cookie'), MEMBER_SESSION);
  if (!token) return null;
  try {
    const member = await verifyMemberToken(token);
    if (!member || !membershipEmailAllowed(member.email)) return null;
    return member;
  } catch {
    return null;
  }
}

export async function readStudioMemberTrialStatus(
  member: VerifiedStudioMember,
): Promise<StudioFreeTrialStatus | null> {
  const cfg = resolveFreeTrialConfig();
  const ownerTest = isStudioOwnerTestMember(member.email);
  if (ownerTest) {
    return evaluateFreeTrialStatus({
      memberCreatedAt: member.createdAt,
      usedFreeDaysCount: 0,
      usedFreeToday: false,
      isOwnerTest: true,
      ...cfg,
    });
  }

  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') return null;
    const prefix = `${member.id}:`;
    let usedFreeDaysCount = 0;
    for (const key of devStore().dailyUsed) {
      if (key.startsWith(prefix)) usedFreeDaysCount += 1;
    }
    const usedFreeToday = devStore().dailyUsed.has(`${member.id}:${taipeiDateKey()}`);
    return evaluateFreeTrialStatus({
      memberCreatedAt: member.createdAt,
      usedFreeDaysCount,
      usedFreeToday,
      ...cfg,
    });
  }

  const { data, error } = await db
    .from('novora_member_daily_sketch')
    .select('business_day')
    .eq('member_id', member.id)
    .eq('is_test', false)
    .in('state', ['reserved', 'delivered']);
  if (error) return null;
  const rows = data ?? [];
  const today = taipeiDateKey();
  const usedFreeDaysCount = rows.length;
  const usedFreeToday = rows.some((r) => String(r.business_day) === today);
  return evaluateFreeTrialStatus({
    memberCreatedAt: member.createdAt,
    usedFreeDaysCount,
    usedFreeToday,
    ...cfg,
  });
}

export async function readStudioMemberDailyFreeAvailable(memberId: string): Promise<boolean | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') return null;
    return !devStore().dailyUsed.has(`${memberId}:${taipeiDateKey()}`);
  }
  const today = taipeiDateKey();
  const { data, error } = await db
    .from('novora_member_daily_sketch')
    .select('state')
    .eq('member_id', memberId)
    .eq('business_day', today)
    .eq('is_test', false)
    .in('state', ['reserved', 'delivered'])
    .maybeSingle();
  if (error) return null;
  return !data;
}

export async function findStudioSketchByAsset(
  memberId: string,
  assetId: string,
): Promise<StudioSketchRecord | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') return null;
    for (const sk of devStore().sketches.values()) {
      if (sk.memberId === memberId && sk.assetId === assetId) return sk;
    }
    return null;
  }
  const { data, error } = await db
    .from('novora_studio_sketches')
    .select('*')
    .eq('member_id', memberId)
    .eq('asset_id', assetId)
    .maybeSingle();
  if (error || !data) return null;
  return mapSketchRow(data);
}

export async function listMemberStudioSketches(
  memberId: string,
  limit = 12,
): Promise<StudioSketchRecord[]> {
  const safeLimit = Math.max(1, Math.min(24, Math.floor(limit)));
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') return [];
    const items = Array.from(devStore().sketches.values())
      .filter((s) => s.memberId === memberId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, safeLimit);
    return items.map((item) => {
      const root = devStore().sketches.get(item.rootSketchId) ?? item;
      return {
        ...item,
        freeRefinementsTotal: root.freeRefinementsTotal,
        freeRefinementsUsed: root.freeRefinementsUsed,
      };
    });
  }

  try {
    const { data, error } = await db
      .from('novora_studio_sketches')
      .select('*')
      .eq('member_id', memberId)
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (error || !data?.length) return [];

    const mapped = data.map((row) => mapSketchRow(row as Record<string, unknown>));
    const rootIds = Array.from(new Set(mapped.map((m) => m.rootSketchId)));
    const { data: rootRows } = await db
      .from('novora_studio_sketches')
      .select('sketch_id, free_refinements_total, free_refinements_used')
      .eq('member_id', memberId)
      .in('sketch_id', rootIds);
    const rootMap = new Map<string, { total: number; used: number }>();
    for (const r of rootRows ?? []) {
      rootMap.set(String(r.sketch_id), {
        total: Number(r.free_refinements_total ?? FREE_REFINEMENTS_PER_SKETCH),
        used: Number(r.free_refinements_used ?? 0),
      });
    }
    return mapped.map((item) => {
      const root = rootMap.get(item.rootSketchId);
      if (!root) return item;
      return {
        ...item,
        freeRefinementsTotal: root.total,
        freeRefinementsUsed: root.used,
      };
    });
  } catch {
    return [];
  }
}

function mapSketchRow(row: Record<string, unknown>): StudioSketchRecord {
  return {
    sketchId: String(row.sketch_id),
    rootSketchId: String(row.root_sketch_id),
    memberId: String(row.member_id),
    assetId: String(row.asset_id),
    storagePath: String(row.storage_path),
    title: String(row.title),
    locale: row.locale === 'zh-TW' ? 'zh-TW' : 'en',
    brief: (row.brief_json as SketchBriefForGuard) ?? ({} as SketchBriefForGuard),
    detailNotes: (row.detail_notes_json as LocalizedDetailCard | null) ?? null,
    usedFreeToday: Boolean(row.used_free_today),
    isFreeRefinement: Boolean(row.is_free_refinement),
    freeRefinementsTotal: Number(row.free_refinements_total ?? FREE_REFINEMENTS_PER_SKETCH),
    freeRefinementsUsed: Number(row.free_refinements_used ?? 0),
    parentAssetId: row.parent_asset_id ? String(row.parent_asset_id) : null,
    createdAt: String(row.created_at),
  };
}

const ACTIVE_JOB_STATUSES = ['queued', 'generating', 'qa', 'stamping'] as const;

async function syncRootFreeRefinementsUsed(
  db: NonNullable<ReturnType<typeof createSupabaseAdminClientOrNull>>,
  memberId: string,
  rootSketchId: string,
  opts?: { excludeJobId?: string | null },
): Promise<number | null> {
  const [{ data: rootRow, error: rootErr }, { count: completedCount, error: compErr }, { data: activeJobs, error: activeErr }] =
    await Promise.all([
      db
        .from('novora_studio_sketches')
        .select('free_refinements_total, free_refinements_used')
        .eq('sketch_id', rootSketchId)
        .eq('member_id', memberId)
        .maybeSingle(),
      db
        .from('novora_studio_sketches')
        .select('sketch_id', { count: 'exact', head: true })
        .eq('member_id', memberId)
        .eq('root_sketch_id', rootSketchId)
        .eq('is_free_refinement', true),
      db
        .from('novora_studio_sketch_jobs')
        .select('job_id, reservation_json')
        .eq('member_id', memberId)
        .eq('reservation_kind', 'free_refinement')
        .in('status', [...ACTIVE_JOB_STATUSES]),
    ]);
  if (rootErr || compErr || activeErr || !rootRow) {
    throw new Error('Unable to inspect authoritative free refinement usage.');
  }
  const total = Math.max(0, Number(rootRow.free_refinements_total ?? FREE_REFINEMENTS_PER_SKETCH));
  const completed = Math.max(0, Number(completedCount ?? 0));
  const activeCount = (activeJobs ?? []).filter((job) => {
    const jid = String(job.job_id);
    if (opts?.excludeJobId && jid === opts.excludeJobId) return false;
    const res = job.reservation_json as { rootSketchId?: unknown } | null;
    return res && String(res.rootSketchId ?? '') === rootSketchId;
  }).length;
  const target = Math.min(total, Math.max(0, completed + activeCount));
  const current = Number(rootRow.free_refinements_used ?? 0);
  if (current !== target) {
    const { error: updErr } = await db
      .from('novora_studio_sketches')
      .update({ free_refinements_used: target })
      .eq('sketch_id', rootSketchId)
      .eq('member_id', memberId);
    if (updErr) {
      throw new Error('Unable to sync authoritative free refinement usage.');
    }
  }
  return target;
}

export async function reserveStudioAllowance(
  member: VerifiedStudioMember,
  opts: { isRefinement: boolean; parentAssetId?: string | null; jobId?: string | null },
): Promise<StudioAllowanceReservation> {
  const db = createSupabaseAdminClientOrNull();

  // Check if this qualifies for one of the 3 free refinements on the root sketch.
  if (opts.isRefinement && opts.parentAssetId) {
    const parent = await findStudioSketchByAsset(member.id, opts.parentAssetId);
    if (parent) {
      const rootId = parent.rootSketchId || parent.sketchId;
      if (!db) {
        if (process.env.NODE_ENV === 'production') {
          throw new StudioQuotaError('Studio storage unavailable.', 503, 'STORAGE_UNAVAILABLE');
        }
        const root = devStore().sketches.get(rootId) ?? parent;
        if (root.freeRefinementsUsed < root.freeRefinementsTotal) {
          root.freeRefinementsUsed += 1;
          devStore().sketches.set(root.sketchId, root);
          return {
            kind: 'free_refinement',
            rootSketchId: root.sketchId,
            refinementsTotal: root.freeRefinementsTotal,
            refinementsUsed: root.freeRefinementsUsed,
            refinementsRemaining: root.freeRefinementsTotal - root.freeRefinementsUsed,
            attemptId: null,
            usedFreeToday: false,
            jobId: opts.jobId ?? null,
            refinementAttemptId: randomUUID(),
          };
        }
      } else {
        const { data: rootRow, error: rootErr } = await db
          .from('novora_studio_sketches')
          .select('sketch_id, free_refinements_total, free_refinements_used')
          .eq('sketch_id', rootId)
          .eq('member_id', member.id)
          .maybeSingle();
        if (!rootErr && rootRow) {
          const total = Number(rootRow.free_refinements_total ?? FREE_REFINEMENTS_PER_SKETCH);
          let used = Number(rootRow.free_refinements_used ?? 0);
          if (used >= total) {
            // Self-heal any prior crash-orphaned refinement reservation only when no recent job/sketch exists (<30s).
            const recentCutoff = new Date(Date.now() - 30_000).toISOString();
            const [{ count: recentJobs }, { count: recentSketches }] = await Promise.all([
              db
                .from('novora_studio_sketch_jobs')
                .select('job_id', { count: 'exact', head: true })
                .eq('member_id', member.id)
                .gte('created_at', recentCutoff),
              db
                .from('novora_studio_sketches')
                .select('sketch_id', { count: 'exact', head: true })
                .eq('member_id', member.id)
                .gte('created_at', recentCutoff),
            ]);
            if ((recentJobs ?? 0) === 0 && (recentSketches ?? 0) === 0) {
              const healed = await syncRootFreeRefinementsUsed(db, member.id, rootId).catch(() => null);
              if (healed !== null) used = healed;
            }
          }
          if (used < total) {
            const nextUsed = used + 1;
            const { data: updated, error: updErr } = await db
              .from('novora_studio_sketches')
              .update({ free_refinements_used: nextUsed })
              .eq('sketch_id', rootId)
              .eq('member_id', member.id)
              .eq('free_refinements_used', used)
              .select('sketch_id')
              .maybeSingle();
            if (!updErr && updated?.sketch_id) {
              return {
                kind: 'free_refinement',
                rootSketchId: rootId,
                refinementsTotal: total,
                refinementsUsed: nextUsed,
                refinementsRemaining: total - nextUsed,
                attemptId: null,
                usedFreeToday: false,
                jobId: opts.jobId ?? null,
                refinementAttemptId: randomUUID(),
              };
            }
          }
        }
      }
    }
  }

  const tryReservePaidOrThrow = async (fallbackErr: StudioQuotaError): Promise<StudioAllowanceReservation> => {
    if (db) {
      // 1) Repeatable Studio Packs take priority when available.
      try {
        const packReserved = await reserveStudioPackUnit(
          member.id,
          opts.jobId ?? null,
          resolveStudioPaidCreditEnvironment(),
        );
        if (packReserved) {
          return {
            kind: 'studio_pack',
            rootSketchId: null,
            refinementsTotal: FREE_REFINEMENTS_PER_SKETCH,
            refinementsUsed: 0,
            refinementsRemaining: FREE_REFINEMENTS_PER_SKETCH,
            orderId: packReserved.orderId,
            usageId: packReserved.usageId,
            usedFreeToday: false,
          };
        }
      } catch {
        // Continue cleanly to legacy ledger check.
      }
    }
    if (db && isStudioPaidCreditConsumeEnabled()) {
      try {
        const manager = createStudioPaidCreditManager(createSupabasePaidCreditDriver(db));
        const reserved = await manager.reserveOneCredit(
          member.id,
          resolveStudioPaidCreditEnvironment(),
        );
        if (reserved) {
          return {
            kind: 'paid_credit',
            rootSketchId: null,
            refinementsTotal: FREE_REFINEMENTS_PER_SKETCH,
            refinementsUsed: 0,
            refinementsRemaining: FREE_REFINEMENTS_PER_SKETCH,
            orderId: reserved.orderId,
            attemptId: reserved.attemptId,
            usedFreeToday: false,
          };
        }
      } catch {
        // Fall through to original quota error if paid ledger cannot reserve.
      }
    }
    throw fallbackErr;
  };

  // Enforce 7-day / 3-sketch new-member free trial cap before consuming daily allowance.
  const ownerTest = isStudioOwnerTestMember(member.email);
  if (!ownerTest) {
    const trial = await readStudioMemberTrialStatus(member);
    if (trial && !trial.eligibleToday) {
      if (trial.reason === 'trial_expired') {
        return tryReservePaidOrThrow(
          new StudioQuotaError(
            `Your ${trial.trialDaysTotal}-day new-member free trial has ended.`,
            402,
            'TRIAL_EXPIRED',
          ),
        );
      }
      if (trial.reason === 'trial_cap_reached') {
        return tryReservePaidOrThrow(
          new StudioQuotaError(
            `You have used all ${trial.freeTotalCap} free trial sketches.`,
            402,
            'TRIAL_CAP_REACHED',
          ),
        );
      }
      return tryReservePaidOrThrow(
        new StudioQuotaError('Today’s free sketch has been used.', 402, 'QUOTA_EXCEEDED'),
      );
    }
  }

  // Otherwise consume today's daily free sketch via novora-site's authoritative RPC.
  if (!db) {
    if (process.env.NODE_ENV === 'production') {
      throw new StudioQuotaError('Studio storage unavailable.', 503, 'STORAGE_UNAVAILABLE');
    }
    const key = `${member.id}:${taipeiDateKey()}`;
    if (devStore().dailyUsed.has(key)) {
      throw new StudioQuotaError('Today’s free sketch has been used.', 402, 'QUOTA_EXCEEDED');
    }
    devStore().dailyUsed.add(key);
    return {
      kind: 'daily_free',
      rootSketchId: null,
      refinementsTotal: FREE_REFINEMENTS_PER_SKETCH,
      refinementsUsed: 0,
      refinementsRemaining: FREE_REFINEMENTS_PER_SKETCH,
      attemptId: `dev-${randomUUID()}`,
      usedFreeToday: true,
    };
  }

  const attemptId = await reserveMemberSketch(member.id, ownerTest);
  if (!attemptId) {
    return tryReservePaidOrThrow(
      new StudioQuotaError('Today’s free sketch has been used.', 402, 'QUOTA_EXCEEDED'),
    );
  }
  if (!ownerTest) {
    const { freeTotalCap } = resolveFreeTrialConfig();
    const { count } = await db
      .from('novora_member_daily_sketch')
      .select('attempt_id', { count: 'exact', head: true })
      .eq('member_id', member.id)
      .eq('is_test', false)
      .in('state', ['reserved', 'delivered']);
    if (typeof count === 'number' && count > freeTotalCap) {
      await settleMemberSketch({ attemptId }, 'returned');
      return tryReservePaidOrThrow(
        new StudioQuotaError(
          `You have used all ${freeTotalCap} free trial sketches.`,
          402,
          'TRIAL_CAP_REACHED',
        ),
      );
    }
  }
  return {
    kind: 'daily_free',
    rootSketchId: null,
    refinementsTotal: FREE_REFINEMENTS_PER_SKETCH,
    refinementsUsed: 0,
    refinementsRemaining: FREE_REFINEMENTS_PER_SKETCH,
    attemptId,
    usedFreeToday: true,
  };
}

export async function finalizeStudioAllowance(
  member: VerifiedStudioMember,
  reservation: StudioAllowanceReservation,
  ok: boolean,
): Promise<void> {
  const db = createSupabaseAdminClientOrNull();
  if (reservation.kind === 'free_refinement') {
    if (ok) return;
    if (!db) {
      const attemptKey = reservation.refinementAttemptId;
      if (attemptKey && devStore().settledRefinementAttemptIds.has(attemptKey)) return;
      const root = devStore().sketches.get(reservation.rootSketchId);
      if (root) {
        root.freeRefinementsUsed = Math.max(0, root.freeRefinementsUsed - 1);
      }
      if (attemptKey) devStore().settledRefinementAttemptIds.add(attemptKey);
      return;
    }
    if (reservation.jobId) {
      // Authoritative idempotent sync: recompute completed + active jobs excluding this failed job.
      await syncRootFreeRefinementsUsed(db, member.id, reservation.rootSketchId, {
        excludeJobId: reservation.jobId,
      });
      return;
    }
    const syncKey = reservation.refinementAttemptId;
    if (syncKey && settledSyncRefinements.has(syncKey)) return;
    const [{ data, error: readErr }, { count: completedCount, error: compErr }] = await Promise.all([
      db
        .from('novora_studio_sketches')
        .select('free_refinements_used')
        .eq('sketch_id', reservation.rootSketchId)
        .eq('member_id', member.id)
        .maybeSingle(),
      db
        .from('novora_studio_sketches')
        .select('sketch_id', { count: 'exact', head: true })
        .eq('member_id', member.id)
        .eq('root_sketch_id', reservation.rootSketchId)
        .eq('is_free_refinement', true),
    ]);
    if (readErr || compErr) {
      throw new Error('Unable to inspect refinement allowance for refund.');
    }
    if (data) {
      const currentUsed = Number(data.free_refinements_used ?? 0);
      const floorUsed = Math.max(0, Number(completedCount ?? 0));
      const nextUsed = Math.max(floorUsed, currentUsed - 1);
      if (nextUsed < currentUsed) {
        const { error: updErr } = await db
          .from('novora_studio_sketches')
          .update({ free_refinements_used: nextUsed })
          .eq('sketch_id', reservation.rootSketchId)
          .eq('member_id', member.id)
          .eq('free_refinements_used', currentUsed);
        if (updErr) {
          throw new Error('Unable to refund free refinement allowance.');
        }
      }
      if (syncKey) settledSyncRefinements.add(syncKey);
    }
    return;
  }

  if (reservation.kind === 'studio_pack') {
    await settleStudioPackUnit(reservation.usageId, ok);
    return;
  }

  if (reservation.kind === 'paid_credit') {
    if (!db) return;
    const manager = createStudioPaidCreditManager(createSupabasePaidCreditDriver(db));
    await manager.settleCredit(reservation.attemptId, ok);
    return;
  }

  if (!db) {
    if (!ok) devStore().dailyUsed.delete(`${member.id}:${taipeiDateKey()}`);
    return;
  }
  await settleMemberSketch({ attemptId: reservation.attemptId }, ok ? 'delivered' : 'returned');
}

export async function reconcileOrphanStudioReservations(opts?: {
  memberId?: string;
  staleCutoffIso?: string;
}): Promise<{
  returnedPackUsages: number;
  returnedDailyFree: number;
  returnedPaidCredits: number;
  repairedRefinementRoots: number;
  total: number;
}> {
  const empty = {
    returnedPackUsages: 0,
    returnedDailyFree: 0,
    returnedPaidCredits: 0,
    repairedRefinementRoots: 0,
    total: 0,
  };
  const db = createSupabaseAdminClientOrNull();
  if (!db) return empty;
  const staleCutoffIso = opts?.staleCutoffIso ?? new Date(Date.now() - 210_000).toISOString();
  const recentGraceIso = new Date(Date.now() - 30_000).toISOString();

  try {
    let activeJobsQuery = db
      .from('novora_studio_sketch_jobs')
      .select('job_id, member_id, reservation_kind, reservation_json')
      .in('status', [...ACTIVE_JOB_STATUSES]);
    if (opts?.memberId) activeJobsQuery = activeJobsQuery.eq('member_id', opts.memberId);
    const { data: activeJobs, error: jobsErr } = await activeJobsQuery;
    if (jobsErr) return empty;

    const activeJobIds = new Set<string>();
    const activePackUsageIds = new Set<string>();
    const activeDailyAttemptIds = new Set<string>();
    const activePaidAttemptIds = new Set<string>();
    for (const row of activeJobs ?? []) {
      activeJobIds.add(String(row.job_id));
      const res = row.reservation_json as { usageId?: unknown; attemptId?: unknown } | null;
      if (row.reservation_kind === 'studio_pack' && res?.usageId) {
        activePackUsageIds.add(String(res.usageId));
      } else if (row.reservation_kind === 'daily_free' && res?.attemptId) {
        activeDailyAttemptIds.add(String(res.attemptId));
      } else if (row.reservation_kind === 'paid_credit' && res?.attemptId) {
        activePaidAttemptIds.add(String(res.attemptId));
      }
    }

    let returnedPackUsages = 0;
    let returnedDailyFree = 0;
    let returnedPaidCredits = 0;
    let repairedRefinementRoots = 0;

    // 1) Orphaned Studio Pack usages
    let packQuery = db
      .from('novora_studio_pack_usages')
      .select('usage_id, job_id')
      .eq('state', 'reserved')
      .lt('created_at', staleCutoffIso)
      .limit(100);
    if (opts?.memberId) packQuery = packQuery.eq('member_id', opts.memberId);
    const { data: packRows } = await packQuery;
    for (const row of packRows ?? []) {
      const usageId = String(row.usage_id);
      const jobId = row.job_id ? String(row.job_id) : null;
      if (activePackUsageIds.has(usageId) || (jobId && activeJobIds.has(jobId))) continue;
      const ok = await settleStudioPackUnit(usageId, false).catch(() => false);
      if (ok) returnedPackUsages += 1;
    }

    // 2) Orphaned daily free reservations (strictly brief_id IS NULL so legacy brief flow is never touched)
    let dailyQuery = db
      .from('novora_member_daily_sketch')
      .select('attempt_id')
      .eq('state', 'reserved')
      .is('brief_id', null)
      .lt('created_at', staleCutoffIso)
      .limit(100);
    if (opts?.memberId) dailyQuery = dailyQuery.eq('member_id', opts.memberId);
    const { data: dailyRows } = await dailyQuery;
    for (const row of dailyRows ?? []) {
      const attemptId = String(row.attempt_id);
      if (activeDailyAttemptIds.has(attemptId)) continue;
      try {
        await settleMemberSketch({ attemptId }, 'returned');
        returnedDailyFree += 1;
      } catch {
        // Leave for next sweep.
      }
    }

    // 3) Orphaned legacy paid credit attempts (strictly brief_id IS NULL)
    let allowedOrderIds: Set<string> | null = null;
    if (opts?.memberId) {
      const { data: memberOrders } = await db
        .from('novora_credit_order')
        .select('id')
        .eq('member_id', opts.memberId);
      allowedOrderIds = new Set((memberOrders ?? []).map((o) => String(o.id)));
    }
    const { data: paidRows } = await db
      .from('novora_credit_attempt')
      .select('id, order_id')
      .eq('state', 'reserved')
      .is('brief_id', null)
      .lt('created_at', staleCutoffIso)
      .limit(100);
    if (paidRows?.length) {
      const manager = createStudioPaidCreditManager(createSupabasePaidCreditDriver(db));
      for (const row of paidRows) {
        const attemptId = String(row.id);
        if (allowedOrderIds && !allowedOrderIds.has(String(row.order_id))) continue;
        if (activePaidAttemptIds.has(attemptId)) continue;
        try {
          const settled = await manager.settleCredit(attemptId, false);
          if (settled === 'returned') returnedPaidCredits += 1;
        } catch {
          // Leave for next sweep.
        }
      }
    }

    // 4) Orphaned free-refinement counters (skip members with any activity in the last 30s)
    let rootsQuery = db
      .from('novora_studio_sketches')
      .select('sketch_id, member_id, free_refinements_used')
      .eq('is_free_refinement', false)
      .gt('free_refinements_used', 0)
      .limit(100);
    if (opts?.memberId) rootsQuery = rootsQuery.eq('member_id', opts.memberId);
    const { data: rootRows } = await rootsQuery;
    if (rootRows?.length) {
      const recentMemberIds = new Set<string>();
      const candidateMembers = Array.from(new Set(rootRows.map((r) => String(r.member_id))));
      const [{ data: recentJobs }, { data: recentSketches }] = await Promise.all([
        db
          .from('novora_studio_sketch_jobs')
          .select('member_id')
          .in('member_id', candidateMembers)
          .gte('created_at', recentGraceIso),
        db
          .from('novora_studio_sketches')
          .select('member_id')
          .in('member_id', candidateMembers)
          .gte('created_at', recentGraceIso),
      ]);
      for (const r of recentJobs ?? []) recentMemberIds.add(String(r.member_id));
      for (const r of recentSketches ?? []) recentMemberIds.add(String(r.member_id));

      for (const root of rootRows) {
        const mid = String(root.member_id);
        if (recentMemberIds.has(mid)) continue;
        const prev = Number(root.free_refinements_used ?? 0);
        try {
          const next = await syncRootFreeRefinementsUsed(db, mid, String(root.sketch_id));
          if (next !== null && next < prev) repairedRefinementRoots += 1;
        } catch {
          // Leave for next sweep.
        }
      }
    }

    return {
      returnedPackUsages,
      returnedDailyFree,
      returnedPaidCredits,
      repairedRefinementRoots,
      total: returnedPackUsages + returnedDailyFree + returnedPaidCredits + repairedRefinementRoots,
    };
  } catch {
    return empty;
  }
}

export async function saveStudioAssetBytes(input: {
  memberId: string;
  assetId: string;
  bytes: Buffer;
  mimeType: string;
}): Promise<string> {
  const storagePath = `studio-sketches/${input.memberId}/${input.assetId}.png`;
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') throw new Error('Storage unavailable.');
    devStore().assets.set(input.assetId, {
      bytes: input.bytes,
      mimeType: input.mimeType,
      ownerMemberId: input.memberId,
    });
    return storagePath;
  }
  const { error } = await db.storage
    .from(sketchesBucket())
    .upload(storagePath, input.bytes, { contentType: input.mimeType, upsert: false });
  if (error) throw new Error('Unable to store sketch image securely.');
  return storagePath;
}

export async function readStudioAssetBytes(input: {
  assetId: string;
  memberId?: string | null;
  shareId?: string | null;
}): Promise<{ bytes: Buffer; mimeType: string } | null> {
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') return null;
    const item = devStore().assets.get(input.assetId);
    if (!item) return null;
    if (input.shareId) {
      const share = devStore().shares.get(input.shareId);
      if (share && share.assetId === input.assetId) return { bytes: item.bytes, mimeType: item.mimeType };
      return null;
    }
    if (input.memberId && item.ownerMemberId === input.memberId) {
      return { bytes: item.bytes, mimeType: item.mimeType };
    }
    return null;
  }

  let storagePath: string | null = null;
  if (input.shareId) {
    const { data } = await db
      .from('novora_studio_shares')
      .select('storage_path, asset_id')
      .eq('share_id', input.shareId)
      .eq('asset_id', input.assetId)
      .maybeSingle();
    if (data?.storage_path) storagePath = String(data.storage_path);
  } else if (input.memberId) {
    const { data } = await db
      .from('novora_studio_sketches')
      .select('storage_path')
      .eq('member_id', input.memberId)
      .eq('asset_id', input.assetId)
      .maybeSingle();
    if (data?.storage_path) storagePath = String(data.storage_path);
  }
  if (!storagePath) return null;
  const { data: blob, error } = await db.storage.from(sketchesBucket()).download(storagePath);
  if (error || !blob) return null;
  return { bytes: Buffer.from(await blob.arrayBuffer()), mimeType: 'image/png' };
}

export async function recordStudioSketch(input: {
  memberId: string;
  assetId: string;
  storagePath: string;
  title: string;
  locale: 'en' | 'zh-TW';
  brief: SketchBriefForGuard;
  detailNotes: LocalizedDetailCard;
  usedFreeToday: boolean;
  isFreeRefinement: boolean;
  rootSketchId?: string | null;
  freeRefinementsTotal: number;
  freeRefinementsUsed: number;
  parentAssetId: string | null;
}): Promise<StudioSketchRecord> {
  const sketchId = `SKT-${randomBytes(8).toString('hex').toUpperCase()}`;
  const rootSketchId = input.isFreeRefinement && input.rootSketchId ? input.rootSketchId : sketchId;
  const createdAt = new Date().toISOString();
  const record: StudioSketchRecord = {
    sketchId,
    rootSketchId,
    memberId: input.memberId,
    assetId: input.assetId,
    storagePath: input.storagePath,
    title: input.title,
    locale: input.locale,
    brief: input.brief,
    detailNotes: input.detailNotes,
    usedFreeToday: input.usedFreeToday,
    isFreeRefinement: input.isFreeRefinement,
    freeRefinementsTotal: input.freeRefinementsTotal,
    freeRefinementsUsed: input.isFreeRefinement ? input.freeRefinementsUsed : 0,
    parentAssetId: input.parentAssetId,
    createdAt,
  };
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV !== 'production') {
      devStore().sketches.set(sketchId, record);
    }
    return record;
  }
  const { error } = await db.from('novora_studio_sketches').insert({
    sketch_id: record.sketchId,
    root_sketch_id: record.rootSketchId,
    member_id: record.memberId,
    asset_id: record.assetId,
    storage_path: record.storagePath,
    title: record.title,
    locale: record.locale,
    brief_json: record.brief,
    detail_notes_json: record.detailNotes,
    used_free_today: record.usedFreeToday,
    is_free_refinement: record.isFreeRefinement,
    free_refinements_total: record.freeRefinementsTotal,
    free_refinements_used: record.freeRefinementsUsed,
    parent_asset_id: record.parentAssetId,
  });
  if (error) {
    throw new Error('Unable to record sketch metadata.');
  }
  return record;
}

export async function recordStudioInquiry(
  input: Omit<StudioInquiryRecord, 'inquiryId' | 'createdAt'>,
): Promise<{ inquiry: StudioInquiryRecord; persisted: boolean }> {
  const record: StudioInquiryRecord = {
    ...input,
    inquiryId: `INQ-${randomBytes(5).toString('hex').toUpperCase()}`,
    createdAt: new Date().toISOString(),
  };
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV !== 'production') {
      devStore().inquiries.set(record.inquiryId, record);
      return { inquiry: record, persisted: true };
    }
    return { inquiry: record, persisted: false };
  }
  try {
    const { error } = await db.from('novora_studio_inquiries').insert({
      inquiry_id: record.inquiryId,
      member_id: record.memberId,
      sketch_id: record.sketchId,
      asset_id: record.assetId,
      title: record.title,
      brief_summary: record.briefSummary,
      client_name: record.clientName,
      client_email: record.clientEmail,
      message: record.message,
      locale: record.locale,
      studio_email: record.studioEmail,
      email_status: record.emailStatus,
      resend_message_id: record.resendMessageId,
    });
    if (error) {
      console.error('[novora] recordStudioInquiry insert failed:', error.code ?? error.message);
      return { inquiry: record, persisted: false };
    }
    return { inquiry: record, persisted: true };
  } catch (err) {
    console.error('[novora] recordStudioInquiry exception:', err instanceof Error ? err.message : err);
    return { inquiry: record, persisted: false };
  }
}

export async function createStudioShare(input: {
  ownerMemberId: string;
  assetId: string;
  title: string;
  storyNote?: string;
  locale: 'en' | 'zh-TW';
}): Promise<StudioShareRecord | null> {
  const sketch = await findStudioSketchByAsset(input.ownerMemberId, input.assetId);
  if (!sketch) return null;
  const record: StudioShareRecord = {
    shareId: `NOVORA-S-${randomBytes(8).toString('hex').toUpperCase()}`,
    ownerMemberId: input.ownerMemberId,
    assetId: input.assetId,
    storagePath: sketch.storagePath,
    title: input.title,
    storyNote: input.storyNote ?? null,
    locale: input.locale,
    showPricing: false,
    createdAt: new Date().toISOString(),
    votes: [],
  };
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') return null;
    devStore().shares.set(record.shareId, record);
    return record;
  }
  const { error } = await db.from('novora_studio_shares').insert({
    share_id: record.shareId,
    owner_member_id: record.ownerMemberId,
    asset_id: record.assetId,
    storage_path: record.storagePath,
    title: record.title,
    story_note: record.storyNote,
    locale: record.locale,
    show_pricing: false,
  });
  return error ? null : record;
}

export async function getPublicStudioShare(shareId: string): Promise<{
  shareId: string;
  assetId: string;
  imageUrl: string;
  title: string;
  storyNote: string | null;
  locale: 'en' | 'zh-TW';
  showPricing: false;
  tally: { love: number; tweak: number; question: number; total: number };
  votes: StudioShareVote[];
} | null> {
  if (!/^NOVORA-S-[A-F0-9]{16}$/.test(shareId)) return null;
  const db = createSupabaseAdminClientOrNull();
  let row: {
    shareId: string;
    assetId: string;
    title: string;
    storyNote: string | null;
    locale: 'en' | 'zh-TW';
    votes: StudioShareVote[];
  } | null = null;

  if (!db) {
    if (process.env.NODE_ENV === 'production') return null;
    const found = devStore().shares.get(shareId);
    if (!found) return null;
    row = found;
  } else {
    const { data, error } = await db
      .from('novora_studio_shares')
      .select('share_id, asset_id, title, story_note, locale')
      .eq('share_id', shareId)
      .maybeSingle();
    if (error || !data) return null;
    const { data: voteRows } = await db
      .from('novora_studio_share_votes')
      .select('voter_name, verdict, comment, created_at')
      .eq('share_id', shareId)
      .order('created_at', { ascending: false })
      .limit(50);
    row = {
      shareId: String(data.share_id),
      assetId: String(data.asset_id),
      title: String(data.title),
      storyNote: data.story_note ? String(data.story_note) : null,
      locale: data.locale === 'zh-TW' ? 'zh-TW' : 'en',
      votes: (voteRows ?? []).map((v) => ({
        voterName: String(v.voter_name),
        verdict: v.verdict === 'tweak' ? 'tweak' : v.verdict === 'question' ? 'question' : 'love',
        comment: v.comment ? String(v.comment) : null,
        createdAt: String(v.created_at),
      })),
    };
  }

  const tally = { love: 0, tweak: 0, question: 0, total: row.votes.length };
  for (const v of row.votes) tally[v.verdict] += 1;

  return {
    shareId: row.shareId,
    assetId: row.assetId,
    imageUrl: `/api/studio-assets/${row.assetId}?share=${row.shareId}`,
    title: row.title,
    storyNote: row.storyNote,
    locale: row.locale,
    showPricing: false,
    tally,
    votes: row.votes,
  };
}

export async function addStudioShareVote(
  shareId: string,
  input: { voterName: string; verdict: 'love' | 'tweak' | 'question'; comment?: string },
) {
  if (!/^NOVORA-S-[A-F0-9]{16}$/.test(shareId)) return null;
  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    if (process.env.NODE_ENV === 'production') return null;
    const found = devStore().shares.get(shareId);
    if (!found) return null;
    found.votes.unshift({
      voterName: input.voterName,
      verdict: input.verdict,
      comment: input.comment ?? null,
      createdAt: new Date().toISOString(),
    });
    return getPublicStudioShare(shareId);
  }
  const { error } = await db.from('novora_studio_share_votes').insert({
    share_id: shareId,
    voter_name: input.voterName,
    verdict: input.verdict,
    comment: input.comment ?? null,
  });
  if (error) return null;
  return getPublicStudioShare(shareId);
}
