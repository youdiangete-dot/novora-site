import { randomUUID } from 'node:crypto';
import {
  auditPromptSelfConsistency,
  buildGuardedSketchPrompt,
  compileSketchBlueprint,
  resolveCanonicalBrief,
  type LocalizedDetailCard,
  type SketchBriefForGuard,
} from './sketch-guardrails';
import {
  auditSketchImageStructure,
  evaluateSketchReleaseGate,
  shouldAutoRepairSketch,
} from './sketch-qa';
import { stampNovoraLetterheadOnSketch } from './brand-stamp';
import { maskEmailAddress, sendStudioSketchBackupEmail } from './sketch-backup-email';
import { OPENAI_FIRST_PREVIEW_MODEL } from '../server/ai-sketch/openai-first-preview-provider';
import {
  deleteStudioAssetBestEffort,
  deleteStudioSketchBestEffort,
  finalizeStudioAllowance,
  readStudioAssetBytes,
  readStudioMemberPaidCredits,
  readStudioMemberTrialStatus,
  recordStudioSketch,
  saveStudioAssetBytes,
  type StudioAllowanceReservation,
  type VerifiedStudioMember,
} from './server-store';
import type { StudioFreeTrialStatus } from './trial-policy';

export type SketchGenerationPayload = {
  locale: 'en' | 'zh-TW';
  brief: SketchBriefForGuard;
  selectedStyles?: string[];
  customStyle?: string;
  conversationText?: string;
  parentAssetId: string | null;
  refinementNote: string;
  isRefinement: boolean;
};

export type SketchGenerationResult = {
  sketchId: string;
  rootSketchId: string;
  assetId: string;
  assetUrl: string;
  title: string;
  brief: SketchBriefForGuard;
  detailNotes: LocalizedDetailCard;
  usedFreeToday: boolean;
  usedPaidCredit: boolean;
  paidCreditsAvailable: number;
  paidCreditsUsable: boolean;
  usedFreeRefinement: boolean;
  refinementsTotal: number;
  refinementsUsed: number;
  refinementsRemaining: number;
  trialStatus: StudioFreeTrialStatus | null;
  backupEmailStatus: 'sent' | 'skipped' | 'unconfigured' | 'failed';
  backupEmailTo: string | null;
  qaSummary: {
    topology: string;
    rulesCheckedCount: number;
    metalPurityLock: string | null;
    visionAudited: boolean;
    autoRepaired: boolean;
    passed: boolean;
  };
};

export type SketchGenerationOutcome =
  | { ok: true; data: SketchGenerationResult }
  | {
      ok: false;
      status: 422 | 502 | 503;
      code: 'SKETCH_QA_REJECTED' | 'GENERATION_FAILED' | 'IMAGE_UNCONFIGURED';
      reason?: string;
      error: string;
      refunded: boolean;
    };

export function decodeSketchDataUrl(url: string): Blob | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(url);
  if (!match) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length === 0 || bytes.length > 4 * 1024 * 1024) return null;
  return new Blob([new Uint8Array(bytes)], { type: match[1].toLowerCase() });
}

export async function callOpenAiImage(input: {
  prompt: string;
  editBlob: Blob | null;
  model: string;
  quality: 'low' | 'medium' | 'high';
  baseUrl: string;
  apiKey: string;
  signal?: AbortSignal;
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

  const timeout = AbortSignal.timeout(75_000);
  const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers,
    body,
    signal,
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

export async function runGuardedSketchGeneration(input: {
  member: VerifiedStudioMember;
  reservation: StudioAllowanceReservation;
  payload: SketchGenerationPayload;
  editBlob?: Blob | null;
  signal?: AbortSignal;
  preallocatedAssetId?: string;
  onBeforeSave?: (assetId: string) => Promise<void> | void;
  onStageChange?: (stage: 'generating' | 'qa' | 'stamping', stageIndex: number) => Promise<void> | void;
  skipFinalizeOnFailure?: boolean;
}): Promise<SketchGenerationOutcome> {
  const { member, reservation, payload } = input;
  const { locale, brief, selectedStyles, customStyle, conversationText, parentAssetId, refinementNote, isRefinement } = payload;

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    let refunded = false;
    if (!input.skipFinalizeOnFailure) {
      try {
        await finalizeStudioAllowance(member, reservation, false);
        refunded = true;
      } catch {
        refunded = false;
      }
    }
    return {
      ok: false,
      status: 503,
      code: 'IMAGE_UNCONFIGURED',
      error: 'Image studio service is not configured yet.',
      refunded,
    };
  }

  const mergedConversationText = [conversationText ?? brief.conversationText, refinementNote]
    .filter((s): s is string => Boolean(s && s.trim()))
    .join('\n')
    .slice(0, 1600) || undefined;

  const canonical = resolveCanonicalBrief({
    locale,
    brief,
    selectedStyles,
    customStyle,
    conversationText: mergedConversationText,
  });
  const effectiveBrief = canonical.brief;

  let uploadedStoragePath: string | null = null;
  let recordedSketchId: string | null = null;
  let allowanceSettled = false;

  try {
    let editBlob: Blob | null = input.editBlob ?? null;
    if (!editBlob && parentAssetId) {
      const prev = await readStudioAssetBytes({ assetId: parentAssetId, memberId: member.id });
      if (prev) editBlob = new Blob([new Uint8Array(prev.bytes)], { type: prev.mimeType });
    }

    const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = process.env.NOVORA_SKETCH_MODEL?.trim() || OPENAI_FIRST_PREVIEW_MODEL;
    const rawQuality = process.env.NOVORA_SKETCH_QUALITY?.trim().toLowerCase();
    const quality: 'low' | 'medium' | 'high' =
      rawQuality === 'low' || rawQuality === 'medium' || rawQuality === 'high' ? rawQuality : 'medium';

    const blueprint = compileSketchBlueprint({
      locale,
      brief: effectiveBrief,
      refinementNote: refinementNote || undefined,
    });
    const initialPrompt = buildGuardedSketchPrompt({
      locale,
      brief: effectiveBrief,
      refinementNote: refinementNote || undefined,
      isRefinement,
      hasReferenceImage: Boolean(!isRefinement && editBlob),
      blueprint,
    });
    auditPromptSelfConsistency(initialPrompt, blueprint);

    await input.onStageChange?.('generating', 1);
    let finalBytes = await callOpenAiImage({
      prompt: initialPrompt,
      editBlob,
      model,
      quality,
      baseUrl,
      apiKey,
      signal: input.signal,
    });
    let autoRepaired = false;

    await input.onStageChange?.('qa', 2);
    const qa1 = await auditSketchImageStructure({
      imageBytes: finalBytes,
      mimeType: 'image/png',
      blueprint,
      locale,
      timeoutMs: 20_000,
      signal: input.signal,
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
          signal: input.signal,
        });
        autoRepaired = true;
        finalQa = await auditSketchImageStructure({
          imageBytes: finalBytes,
          mimeType: 'image/png',
          blueprint,
          locale,
          timeoutMs: 20_000,
          signal: input.signal,
        });
      } catch {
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
      let refunded = false;
      if (!input.skipFinalizeOnFailure) {
        try {
          await finalizeStudioAllowance(member, reservation, false);
          refunded = true;
        } catch {
          refunded = false;
        }
      }
      return {
        ok: false,
        status: 422,
        code: 'SKETCH_QA_REJECTED',
        reason: rejectReason,
        refunded,
        error: locale === 'zh-TW'
          ? (refunded
              ? '本次手繪稿未通過結構邏輯審稿，系統未保存或寄出不合格圖檔，並已自動退回您的額度。請微調描述後重新繪製。'
              : '本次手繪稿未通過結構邏輯審稿，系統未保存或寄出不合格圖檔；額度退回正在背景重試中，請稍候再查看。')
          : (refunded
              ? 'This sketch did not pass structural quality inspection. Nothing was saved or emailed, and your credit was refunded — please adjust your description slightly and try again.'
              : 'This sketch did not pass structural quality inspection. Nothing was saved or emailed; your credit refund is being retried automatically.'),
      };
    }

    await input.onStageChange?.('stamping', 3);
    finalBytes = await stampNovoraLetterheadOnSketch(finalBytes);

    const assetId = input.preallocatedAssetId || randomUUID();
    await input.onBeforeSave?.(assetId);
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
        timeoutMs: 25_000,
      });
      backupEmailStatus = backup.status;
      if (backup.status === 'sent') {
        backupEmailTo = maskEmailAddress(member.email);
      }
    } catch {
      backupEmailStatus = 'failed';
    }

    return {
      ok: true,
      data: {
        sketchId: sketch.sketchId,
        rootSketchId: sketch.rootSketchId,
        assetId,
        assetUrl: `/api/studio-assets/${assetId}`,
        title: sketch.title,
        brief: effectiveBrief,
        detailNotes: blueprint.localizedDetailCard,
        usedFreeToday: reservation.usedFreeToday,
        usedPaidCredit: reservation.kind === 'paid_credit' || reservation.kind === 'studio_pack',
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
    };
  } catch {
    let refunded = false;
    if (!allowanceSettled && !input.skipFinalizeOnFailure) {
      try {
        await finalizeStudioAllowance(member, reservation, false);
        refunded = true;
      } catch {
        refunded = false;
      }
    }
    if (!allowanceSettled && recordedSketchId) {
      await deleteStudioSketchBestEffort(recordedSketchId);
    }
    if (!allowanceSettled && uploadedStoragePath) {
      await deleteStudioAssetBestEffort(uploadedStoragePath);
    }
    return {
      ok: false,
      status: 502,
      code: 'GENERATION_FAILED',
      refunded,
      error: locale === 'zh-TW'
        ? (refunded
            ? '手繪稿繪製失敗，額度已自動退回，請稍後再試。'
            : '手繪稿繪製失敗；額度退回正在背景重試中，請稍候再查看餘額。')
        : (refunded
            ? 'Could not illustrate your sketch right now. Your allowance has been refunded — please try again.'
            : 'Could not illustrate your sketch right now; your credit refund is being retried automatically.'),
    };
  }
}
