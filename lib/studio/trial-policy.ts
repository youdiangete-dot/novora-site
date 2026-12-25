export const DEFAULT_STUDIO_CHAT_MODEL = 'gpt-4.1-mini';
export const DEFAULT_SKETCH_QA_MODEL = 'gpt-4.1';
export const STUDIO_FREE_TRIAL_DAYS = 7;
export const STUDIO_FREE_TRIAL_MAX_SKETCHES = 3;

const MS_PER_DAY = 86_400_000;

export type StudioFreeTrialReason =
  | 'ready'
  | 'owner_unlimited'
  | 'daily_limit'
  | 'trial_cap_reached'
  | 'trial_expired';

export type StudioFreeTrialStatus = {
  eligibleToday: boolean;
  reason: StudioFreeTrialReason;
  trialDaysTotal: number;
  trialDaysRemaining: number;
  freeTotalCap: number;
  freeUsedCount: number;
  freeRemainingTotal: number;
  usedToday: boolean;
};

function parseClampedInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(max, parsed);
}

/**
 * Resolves the model for Stage 1 conversational guidance (`studio-chat`).
 * Intentionally does NOT fall back to `OPENAI_MODEL` so global overrides
 * (e.g. `gpt-4.1` for Vision QA) do not inflate conversational chat costs.
 */
export function resolveStudioChatModel(
  env: Record<string, string | undefined> = process.env,
): string {
  return env.NOVORA_STUDIO_MODEL?.trim() || DEFAULT_STUDIO_CHAT_MODEL;
}

export function resolveFreeTrialConfig(
  env: Record<string, string | undefined> = process.env,
): { trialDaysTotal: number; freeTotalCap: number } {
  return {
    trialDaysTotal: parseClampedInt(env.NOVORA_FREE_TRIAL_DAYS, STUDIO_FREE_TRIAL_DAYS, 1, 365),
    freeTotalCap: parseClampedInt(env.NOVORA_FREE_TRIAL_MAX_SKETCHES, STUDIO_FREE_TRIAL_MAX_SKETCHES, 1, 100),
  };
}

export function evaluateFreeTrialStatus(input: {
  memberCreatedAt?: string | null;
  usedFreeDaysCount: number;
  usedFreeToday: boolean;
  isOwnerTest?: boolean;
  nowMs?: number;
  trialDaysTotal?: number;
  freeTotalCap?: number;
}): StudioFreeTrialStatus {
  const trialDaysTotal = Math.max(1, Math.floor(input.trialDaysTotal ?? STUDIO_FREE_TRIAL_DAYS));
  const freeTotalCap = Math.max(1, Math.floor(input.freeTotalCap ?? STUDIO_FREE_TRIAL_MAX_SKETCHES));
  const freeUsedCount = Math.max(0, Math.floor(input.usedFreeDaysCount));
  const usedToday = Boolean(input.usedFreeToday);
  const nowMs = input.nowMs ?? Date.now();

  if (input.isOwnerTest) {
    return {
      eligibleToday: true,
      reason: 'owner_unlimited',
      trialDaysTotal,
      trialDaysRemaining: trialDaysTotal,
      freeTotalCap,
      freeUsedCount,
      freeRemainingTotal: freeTotalCap,
      usedToday,
    };
  }

  let trialDaysRemaining = trialDaysTotal;
  let expired = false;
  const createdMs = input.memberCreatedAt ? Date.parse(input.memberCreatedAt) : Number.NaN;
  if (Number.isFinite(createdMs)) {
    const windowMs = trialDaysTotal * MS_PER_DAY;
    const elapsedMs = Math.max(0, nowMs - createdMs);
    const remainingMs = windowMs - elapsedMs;
    if (remainingMs <= 0) {
      expired = true;
      trialDaysRemaining = 0;
    } else {
      trialDaysRemaining = Math.min(trialDaysTotal, Math.max(1, Math.ceil(remainingMs / MS_PER_DAY)));
    }
  }

  if (expired) {
    return {
      eligibleToday: false,
      reason: 'trial_expired',
      trialDaysTotal,
      trialDaysRemaining: 0,
      freeTotalCap,
      freeUsedCount,
      freeRemainingTotal: 0,
      usedToday,
    };
  }

  const freeRemainingTotal = Math.max(0, freeTotalCap - freeUsedCount);
  if (freeRemainingTotal <= 0) {
    return {
      eligibleToday: false,
      reason: 'trial_cap_reached',
      trialDaysTotal,
      trialDaysRemaining,
      freeTotalCap,
      freeUsedCount,
      freeRemainingTotal: 0,
      usedToday,
    };
  }

  if (usedToday) {
    return {
      eligibleToday: false,
      reason: 'daily_limit',
      trialDaysTotal,
      trialDaysRemaining,
      freeTotalCap,
      freeUsedCount,
      freeRemainingTotal,
      usedToday: true,
    };
  }

  return {
    eligibleToday: true,
    reason: 'ready',
    trialDaysTotal,
    trialDaysRemaining,
    freeTotalCap,
    freeUsedCount,
    freeRemainingTotal,
    usedToday: false,
  };
}
