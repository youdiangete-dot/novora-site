'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { buildStudioMailtoUrl, getStudioCopy, NOVORA_STUDIO_EMAIL } from '../lib/studio/i18n';
import { getStudioPricing } from '../lib/studio/pricing';
import {
  buildBriefFromDesignSpec,
  evaluateSpecReadiness,
  extractDesignSpecFromConversation,
  type StudioSpecCategory,
  type StudioSpecTone,
} from '../lib/studio/design-spec';
import { type SketchPlate } from '../lib/studio/sketchbook';
import { StudioPreDrawCard } from './StudioPreDrawCard';
import CadPrecheckCard from './CadPrecheckCard';
import type { LocalizedDetailCard, SketchBriefForGuard } from '../lib/studio/sketch-guardrails';
import {
  buildStyleStarterMessage,
  resolveSelectedStyles,
  STYLE_ARCHETYPES,
  type StudioLocale,
  type StyleGroup,
} from '../lib/studio/style-archetypes';
import { localizePath } from '../lib/i18n/routing';
import {
  deleteReferenceDraftImage,
  loadReferenceDraftImage,
  saveReferenceDraftImage,
} from '../lib/studio/reference-draft-idb';
import type { StudioFreeTrialStatus } from '../lib/studio/trial-policy';
import styles from './studio-workspace.module.css';

type ChatTurn = { id: string; role: 'user' | 'assistant'; content: string };

type SavedStudioDraft = {
  messages?: ChatTurn[];
  chips?: string[];
  moodPlate?: SketchPlate;
  proposedBrief?: SketchBriefForGuard | null;
  selectedStyleIds?: string[];
  customStyleText?: string;
  lockedCategory?: StudioSpecCategory | null;
  lockedTone?: StudioSpecTone | null;
  quickDetails?: string[];
  hadReferenceImage?: boolean;
  pendingAuthResume?: boolean;
};

type GeneratedSketch = {
  sketchId: string;
  rootSketchId: string;
  assetId: string;
  assetUrl: string;
  title: string;
  brief: SketchBriefForGuard;
  detailNotes?: LocalizedDetailCard;
  refinementsTotal: number;
  refinementsUsed: number;
  refinementsRemaining: number;
  qaSummary?: {
    rulesCheckedCount: number;
    visionAudited: boolean;
    autoRepaired: boolean;
    passed: boolean;
  };
  backupEmailStatus?: 'sent' | 'skipped' | 'unconfigured' | 'failed';
  backupEmailTo?: string | null;
};

export default function StudioWorkspace({
  locale,
  initialAuthenticated,
  initialMemberId = null,
  initialDailyFreeAvailable,
  initialTrialStatus = null,
  initialPaidCreditsAvailable = 0,
  initialPaidCreditsUsable = false,
  initialMemberEmail = null,
  initialUnlimitedTest = false,
  initialRecentSketches = [],
  initialActiveSketchId = null,
  initialOpenCad = false,
  initialReviseOrderId = null,
  initialMoodPlate,
  stylePreviewPlates,
  initialStyleId = null,
}: {
  locale: StudioLocale;
  initialAuthenticated: boolean;
  initialMemberId?: string | null;
  initialDailyFreeAvailable: boolean | null;
  initialTrialStatus?: StudioFreeTrialStatus | null;
  initialPaidCreditsAvailable?: number;
  initialPaidCreditsUsable?: boolean;
  initialMemberEmail?: string | null;
  initialUnlimitedTest?: boolean;
  initialRecentSketches?: GeneratedSketch[];
  initialActiveSketchId?: string | null;
  initialOpenCad?: boolean;
  initialReviseOrderId?: string | null;
  initialMoodPlate: SketchPlate;
  stylePreviewPlates: Record<string, SketchPlate>;
  initialStyleId?: string | null;
}) {
  const router = useRouter();
  const copy = getStudioCopy(locale);
  const pricing = getStudioPricing(locale);
  const entryPackPrice = pricing.packs[0]?.price ?? '';
  const membershipPacksHref = `${localizePath('/membership', locale)}#design-uses`;
  const membershipOrdersHref = `${localizePath('/membership', locale)}#member-orders-title`;
  const [authenticated, setAuthenticated] = useState<boolean>(initialAuthenticated);
  const [memberId, setMemberId] = useState<string | null>(initialMemberId);
  const [unlimitedTest, setUnlimitedTest] = useState<boolean>(initialUnlimitedTest);
  const draftScope = authenticated && memberId ? memberId : 'guest';
  const draftStorageKey = `novora_studio_draft_v1:${locale}:${draftScope}`;
  const guestDraftKey = `novora_studio_draft_v1:${locale}:guest`;
  const [dailyFreeAvailable, setDailyFreeAvailable] = useState<boolean | null>(initialDailyFreeAvailable);
  const [trialStatus, setTrialStatus] = useState<StudioFreeTrialStatus | null>(initialTrialStatus);
  const [paidCreditsAvailable, setPaidCreditsAvailable] = useState<number>(initialPaidCreditsAvailable);
  const [paidCreditsUsable, setPaidCreditsUsable] = useState<boolean>(initialPaidCreditsUsable);
  const [quotaCode, setQuotaCode] = useState<'QUOTA_EXCEEDED' | 'TRIAL_CAP_REACHED' | 'TRIAL_EXPIRED'>('QUOTA_EXCEEDED');
  const [messages, setMessages] = useState<ChatTurn[]>([
    { id: 'welcome', role: 'assistant', content: copy.greeting },
  ]);
  const [input, setInput] = useState('');
  const [chips, setChips] = useState<string[]>(copy.initialChips);
  const [moodPlate, setMoodPlate] = useState<SketchPlate>(initialMoodPlate);
  const [proposedBrief, setProposedBrief] = useState<SketchBriefForGuard | null>(null);
  const [lockedCategory, setLockedCategory] = useState<StudioSpecCategory | null>(null);
  const [lockedTone, setLockedTone] = useState<StudioSpecTone | null>(null);
  const [selectedQuickDetails, setSelectedQuickDetails] = useState<string[]>([]);
  const [refImageDataUrl, setRefImageDataUrl] = useState<string | null>(null);
  const [refImageSentToChat, setRefImageSentToChat] = useState(false);
  const [refRestoreWarning, setRefRestoreWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [showStyles, setShowStyles] = useState(false);
  const [styleGroup, setStyleGroup] = useState<'all' | StyleGroup>('all');
  const [selectedStyleIds, setSelectedStyleIds] = useState<string[]>(initialStyleId ? [initialStyleId] : []);
  const [dismissedStyleIds, setDismissedStyleIds] = useState<string[]>([]);
  const [customStyleText, setCustomStyleText] = useState('');
  const [dismissedCustomStyle, setDismissedCustomStyle] = useState(false);
  const initialSelectedSketch = initialActiveSketchId
    ? initialRecentSketches.find((item) => item.assetId.toLowerCase() === initialActiveSketchId.toLowerCase()) ?? null
    : null;
  const [generating, setGenerating] = useState(false);
  const [genStage, setGenStage] = useState<0 | 1 | 2 | 3>(0);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const jobPollTimerRef = useRef<number | null>(null);
  const pendingIdemKeyRef = useRef<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedSketch | null>(initialSelectedSketch);
  const [recentSketches, setRecentSketches] = useState<GeneratedSketch[]>(initialRecentSketches);
  const [sketchVersions, setSketchVersions] = useState<GeneratedSketch[]>(initialSelectedSketch ? [initialSelectedSketch] : []);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [showRefine, setShowRefine] = useState(false);
  const [confirmPaidRefine, setConfirmPaidRefine] = useState(false);
  const [refineText, setRefineText] = useState('');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [showCadPrecheck, setShowCadPrecheck] = useState(Boolean(initialOpenCad && initialSelectedSketch));
  const [contactEmail, setContactEmail] = useState(initialMemberEmail ?? '');
  const [contactName, setContactName] = useState('');
  const [contactNote, setContactNote] = useState(
    initialOpenCad && initialSelectedSketch
      ? copy.cadPrefillMessage(initialSelectedSketch.title, initialSelectedSketch.sketchId)
      : '',
  );
  const [contactSending, setContactSending] = useState(false);
  const [contactErr, setContactErr] = useState<string | null>(null);
  const [contactDone, setContactDone] = useState<{
    inquiryId: string;
    emailStatus: 'sent' | 'local_recorded';
    studioEmail: string;
    mailtoUrl: string;
  } | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [gate, setGate] = useState<'none' | 'auth' | 'quota'>('none');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [restorableDraft, setRestorableDraft] = useState<SavedStudioDraft | null>(null);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const contactSectionRef = useRef<HTMLDivElement | null>(null);
  const cadPrecheckRef = useRef<HTMLDivElement | null>(null);
  const canvasFrameRef = useRef<HTMLDivElement | null>(null);
  const authGateRef = useRef<HTMLDivElement | null>(null);
  const prevMemberIdRef = useRef<string | null>(initialMemberId);
  const isOpeningTurn = messages.length === 1;

  const progressLabels: [string, string, string, string] = locale === 'zh-TW'
    ? [
        '1/4 鎖定品類與結構邏輯…',
        '2/4 正在親手繪製專屬手繪稿…',
        '3/4 工作室結構與多視圖審稿中…',
        '4/4 蓋印官方落款並備份存檔…',
      ]
    : [
        '1/4 Locking piece geometry & structure…',
        '2/4 Illustrating your bespoke hand sketch…',
        '3/4 Running structural & multi-view QA…',
        '4/4 Stamping letterhead & saving backup…',
      ];
  const generatingLabel = progressLabels[genStage];

  useEffect(() => {
    if (!generating || activeJobId) {
      if (!generating) setGenStage(0);
      return;
    }
    const timer = window.setInterval(() => {
      setGenStage((prev) => (prev < 3 ? ((prev + 1) as 0 | 1 | 2 | 3) : 3));
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [generating, activeJobId]);

  const activeJobStorageKey = `novora_studio_active_job_v1:${locale}:${draftScope}`;
  const pendingIdemStorageKey = `novora_studio_pending_idem_v1:${locale}:${draftScope}`;

  const clearPendingIdempotencyKey = () => {
    pendingIdemKeyRef.current = null;
    try {
      window.sessionStorage.removeItem(pendingIdemStorageKey);
    } catch {
      // Ignore storage errors cleanly.
    }
  };

  const resolvePendingIdempotencyKey = (fingerprint: string): string => {
    const now = Date.now();
    try {
      const raw = window.sessionStorage.getItem(pendingIdemStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { fingerprint?: unknown; key?: unknown; createdAt?: unknown };
        if (
          parsed.fingerprint === fingerprint &&
          typeof parsed.key === 'string' &&
          /^[A-Za-z0-9_.:-]{8,80}$/.test(parsed.key) &&
          typeof parsed.createdAt === 'number' &&
          now - parsed.createdAt < 15 * 60 * 1000
        ) {
          pendingIdemKeyRef.current = parsed.key;
          return parsed.key;
        }
      }
    } catch {
      // Fall through to mint a new key.
    }
    const nextKey = `draw-${now}-${Math.random().toString(36).slice(2, 10)}`;
    pendingIdemKeyRef.current = nextKey;
    try {
      window.sessionStorage.setItem(
        pendingIdemStorageKey,
        JSON.stringify({ fingerprint, key: nextKey, createdAt: now }),
      );
    } catch {
      // Ignore storage errors cleanly.
    }
    return nextKey;
  };

  const applyCompletedSketchPayload = (json: Record<string, unknown>) => {
    if (json.trialStatus) {
      setTrialStatus(json.trialStatus as StudioFreeTrialStatus);
      setDailyFreeAvailable(Boolean((json.trialStatus as StudioFreeTrialStatus).eligibleToday));
    } else if (json.usedFreeToday === true && !unlimitedTest) {
      setDailyFreeAvailable(false);
    }
    if (typeof json.paidCreditsAvailable === 'number') {
      setPaidCreditsAvailable(json.paidCreditsAvailable);
    }
    if (typeof json.paidCreditsUsable === 'boolean') {
      setPaidCreditsUsable(json.paidCreditsUsable);
    }

    const nextSketch: GeneratedSketch = {
      sketchId: String(json.sketchId),
      rootSketchId: String(json.rootSketchId ?? json.sketchId),
      assetId: String(json.assetId),
      assetUrl: String(json.assetUrl),
      title: String(json.title),
      brief: json.brief as SketchBriefForGuard,
      detailNotes: json.detailNotes as LocalizedDetailCard | undefined,
      refinementsTotal: typeof json.refinementsTotal === 'number' ? json.refinementsTotal : 3,
      refinementsUsed: typeof json.refinementsUsed === 'number' ? json.refinementsUsed : 0,
      refinementsRemaining: typeof json.refinementsRemaining === 'number' ? json.refinementsRemaining : 3,
      qaSummary: json.qaSummary as GeneratedSketch['qaSummary'],
      backupEmailStatus: json.backupEmailStatus as GeneratedSketch['backupEmailStatus'],
      backupEmailTo: typeof json.backupEmailTo === 'string' ? json.backupEmailTo : null,
    };
    try {
      window.sessionStorage.removeItem(draftStorageKey);
      window.sessionStorage.removeItem(guestDraftKey);
      window.sessionStorage.removeItem(activeJobStorageKey);
    } catch {
      // Ignore storage errors cleanly.
    }
    void deleteReferenceDraftImage(draftStorageKey);
    void deleteReferenceDraftImage(guestDraftKey);
    setRestorableDraft(null);
    setRefRestoreWarning(null);
    setConfirmPaidRefine(false);
    clearPendingIdempotencyKey();
    setGenerated(nextSketch);
    setBackupNotice(null);
    setBackupError(null);
    window.setTimeout(() => {
      canvasFrameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
    setRecentSketches((prev) => [nextSketch, ...prev.filter((item) => item.sketchId !== nextSketch.sketchId)].slice(0, 8));
    setSketchVersions((prev) => {
      if (!prev.length || prev[0].rootSketchId !== nextSketch.rootSketchId) return [nextSketch];
      return [
        ...prev.map((item) => ({
          ...item,
          refinementsTotal: nextSketch.refinementsTotal,
          refinementsUsed: nextSketch.refinementsUsed,
          refinementsRemaining: nextSketch.refinementsRemaining,
        })),
        nextSketch,
      ];
    });
    setShowRefine(false);
    setRefineText('');
    setContactDone(null);
    setContactErr(null);
  };

  const clearJobPolling = () => {
    if (jobPollTimerRef.current !== null) {
      window.clearTimeout(jobPollTimerRef.current);
      jobPollTimerRef.current = null;
    }
  };

  const pollSketchJob = (jobId: string) => {
    clearJobPolling();
    setActiveJobId(jobId);
    setGenerating(true);
    try {
      window.sessionStorage.setItem(activeJobStorageKey, jobId);
      const url = new URL(window.location.href);
      url.searchParams.set('job', jobId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore URL/storage errors.
    }

    const tick = async () => {
      try {
        const res = await fetch(`/api/studio-sketch/jobs/${encodeURIComponent(jobId)}`, { cache: 'no-store' });
        if (res.status === 404 || res.status === 401) {
          clearJobPolling();
          setActiveJobId(null);
          setGenerating(false);
          try {
            window.sessionStorage.removeItem(activeJobStorageKey);
            const url = new URL(window.location.href);
            if (url.searchParams.has('job')) {
              url.searchParams.delete('job');
              window.history.replaceState({}, '', url.toString());
            }
          } catch {}
          return;
        }
        if (!res.ok) {
          jobPollTimerRef.current = window.setTimeout(() => void tick(), 3000);
          return;
        }
        const job = await res.json();
        if (typeof job.stageIndex === 'number') {
          setGenStage(Math.max(0, Math.min(3, job.stageIndex)) as 0 | 1 | 2 | 3);
        }
        if (job.status === 'completed' && job.result) {
          clearJobPolling();
          setActiveJobId(null);
          setGenerating(false);
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('job');
            const assetId = typeof job.result.assetId === 'string' ? job.result.assetId : null;
            if (assetId) url.searchParams.set('sketch', assetId);
            window.history.replaceState({}, '', url.toString());
          } catch {}
          applyCompletedSketchPayload(job.result as Record<string, unknown>);
          return;
        }
        if (job.status === 'failed') {
          clearJobPolling();
          setActiveJobId(null);
          setGenerating(false);
          clearPendingIdempotencyKey();
          try {
            window.sessionStorage.removeItem(activeJobStorageKey);
            const url = new URL(window.location.href);
            if (url.searchParams.has('job')) {
              url.searchParams.delete('job');
              window.history.replaceState({}, '', url.toString());
            }
          } catch {}
          setErrorMsg(job.errorMessage || copy.genericError);
          return;
        }
        jobPollTimerRef.current = window.setTimeout(() => void tick(), 2500);
      } catch {
        jobPollTimerRef.current = window.setTimeout(() => void tick(), 3500);
      }
    };
    jobPollTimerRef.current = window.setTimeout(() => void tick(), 1200);
  };

  useEffect(() => {
    if (!authenticated || !memberId || initialActiveSketchId) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlJob = params.get('job');
      const storedJob = window.sessionStorage.getItem(activeJobStorageKey);
      const candidate = urlJob || storedJob;
      if (candidate && /^JOB-[A-F0-9]{16}$/.test(candidate)) {
        pollSketchJob(candidate);
        return;
      }
    } catch {
      // Ignore storage errors.
    }
    let cancelled = false;
    fetch('/api/studio-sketch/jobs', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled && data.job?.jobId && /^JOB-[A-F0-9]{16}$/.test(String(data.job.jobId))) {
          pollSketchJob(String(data.job.jobId));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      clearJobPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, memberId, activeJobStorageKey, initialActiveSketchId]);

  // Cross-tab membership session sync + strict isolation when switching accounts.
  useEffect(() => {
    let active = true;
    const syncSession = async () => {
      try {
        const res = await fetch('/api/membership', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const json = await res.json();
        if (!active) return;
        const nextAuth = Boolean(json.authenticated);
        const nextMemberId = nextAuth && typeof json.memberId === 'string' ? json.memberId : null;
        const prevMemberId = prevMemberIdRef.current;

        setAuthenticated(nextAuth);
        setMemberId(nextMemberId);
        if (nextAuth) {
          setGate((prev) => (prev === 'auth' ? 'none' : prev));
          if (typeof json.email === 'string' && !contactEmail) {
            setContactEmail(json.email);
          }
          if (json.allowance) {
            setUnlimitedTest(Boolean(json.allowance.unlimitedTest));
            setPaidCreditsAvailable(typeof json.allowance.creditedDesigns === 'number' ? json.allowance.creditedDesigns : 0);
            setPaidCreditsUsable(Boolean(json.allowance.paidUsable));
            if (json.allowance.trial) {
              setTrialStatus(json.allowance.trial as StudioFreeTrialStatus);
              setDailyFreeAvailable(json.allowance.trial.reason === 'ready');
            } else {
              setDailyFreeAvailable(json.allowance.freeRemaining === 1);
            }
          }
        } else {
          setUnlimitedTest(false);
          setTrialStatus(null);
          setDailyFreeAvailable(null);
          setPaidCreditsAvailable(0);
          setPaidCreditsUsable(false);
        }

        // If the browser switched between two different signed-in accounts, clear in-memory private state.
        if (prevMemberId && nextMemberId !== prevMemberId) {
          setMessages([{ id: 'welcome', role: 'assistant', content: copy.greeting }]);
          setChips(copy.initialChips);
          setProposedBrief(null);
          setLockedCategory(null);
          setLockedTone(null);
          setSelectedQuickDetails([]);
          setRefImageDataUrl(null);
          setRefImageSentToChat(false);
          setGenerated(null);
          setRecentSketches([]);
          setSketchVersions([]);
          setContactDone(null);
          setContactEmail(nextAuth && typeof json.email === 'string' ? json.email : '');
          setRestorableDraft(null);
        }
        prevMemberIdRef.current = nextMemberId;
      } catch {
        // Ignore transient offline errors during focus sync.
      }
    };
    const onFocus = () => { void syncSession(); };
    const onMemberChanged = () => { void syncSession(); };
    window.addEventListener('focus', onFocus);
    window.addEventListener('novora:member-changed', onMemberChanged);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('novora:member-changed', onMemberChanged);
    };
  }, [copy.greeting, copy.initialChips, contactEmail]);

  const buildDraftSnapshot = (pendingAuthResume = false): SavedStudioDraft => ({
    messages,
    chips,
    moodPlate,
    proposedBrief,
    selectedStyleIds,
    customStyleText,
    lockedCategory,
    lockedTone,
    quickDetails: selectedQuickDetails,
    hadReferenceImage: Boolean(refImageDataUrl),
    pendingAuthResume,
  });

  const clearSavedDraft = () => {
    try {
      window.sessionStorage.removeItem(draftStorageKey);
      window.sessionStorage.removeItem(guestDraftKey);
    } catch {
      // Ignore storage errors.
    }
    void deleteReferenceDraftImage(draftStorageKey);
    void deleteReferenceDraftImage(guestDraftKey);
    setRestorableDraft(null);
    setRefRestoreWarning(null);
  };

  const applySavedDraft = (parsed: SavedStudioDraft, keepCurrentMood = false, sourceKey?: string) => {
    if (Array.isArray(parsed.messages) && parsed.messages.length > 1) {
      setMessages(parsed.messages);
    }
    if (Array.isArray(parsed.chips) && parsed.chips.length > 0) {
      setChips(parsed.chips);
    }
    if (!keepCurrentMood && parsed.moodPlate?.src) {
      setMoodPlate(parsed.moodPlate);
    }
    if (parsed.proposedBrief) {
      setProposedBrief(parsed.proposedBrief);
    }
    if (Array.isArray(parsed.selectedStyleIds)) {
      setSelectedStyleIds(parsed.selectedStyleIds);
    }
    if (typeof parsed.customStyleText === 'string') {
      setCustomStyleText(parsed.customStyleText);
    }
    if (parsed.lockedCategory) {
      setLockedCategory(parsed.lockedCategory);
    }
    if (parsed.lockedTone) {
      setLockedTone(parsed.lockedTone);
    }
    if (Array.isArray(parsed.quickDetails)) {
      setSelectedQuickDetails(parsed.quickDetails);
    }
    if (parsed.hadReferenceImage && sourceKey) {
      void loadReferenceDraftImage(sourceKey).then((dataUrl) => {
        if (dataUrl) {
          setRefImageDataUrl(dataUrl);
          setRefImageSentToChat(false);
          setRefRestoreWarning(null);
        } else {
          setRefRestoreWarning(
            locale === 'zh-TW'
              ? '偵測到您登入前曾附上參考圖，但瀏覽器未保留暫存，請重新補傳參考圖後再繪製。'
              : 'Your browser did not retain your attached reference photo across sign-in. Please re-attach it before drawing.',
          );
        }
        if (sourceKey === guestDraftKey && authenticated && memberId) {
          void deleteReferenceDraftImage(guestDraftKey);
        }
      });
    } else if (sourceKey === guestDraftKey && authenticated && memberId) {
      void deleteReferenceDraftImage(guestDraftKey);
    }
    setRestorableDraft(null);
  };

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const hasMoodOrStyle = Boolean(initialStyleId || params.has('mood') || params.has('style'));
      const hasExplicitSketch = Boolean(initialActiveSketchId || params.has('sketch'));
      const wantsResume = params.get('resume') === '1';
      const hasActiveJob = Boolean(params.get('job') || window.sessionStorage.getItem(activeJobStorageKey));
      if (hasMoodOrStyle) {
        window.sessionStorage.removeItem(draftStorageKey);
        void deleteReferenceDraftImage(draftStorageKey);
        setRestorableDraft(null);
        return;
      }
      if (hasExplicitSketch) {
        setRestorableDraft(null);
        return;
      }

      // 1) If just signed in, consume any pending guest draft once and isolate it cleanly.
      if (authenticated && memberId) {
        const rawGuest = window.sessionStorage.getItem(guestDraftKey);
        if (rawGuest) {
          const parsedGuest = JSON.parse(rawGuest) as SavedStudioDraft;
          if ((wantsResume || parsedGuest.pendingAuthResume) && Array.isArray(parsedGuest.messages) && parsedGuest.messages.length > 1) {
            applySavedDraft(parsedGuest, false, guestDraftKey);
            window.sessionStorage.removeItem(guestDraftKey);
            window.sessionStorage.setItem(
              draftStorageKey,
              JSON.stringify({ ...parsedGuest, pendingAuthResume: false }),
            );
            return;
          }
        }
      }

      // 2) Otherwise check this identity's own scoped draft only (never another member's draft).
      const raw = window.sessionStorage.getItem(draftStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedStudioDraft;
        if (Array.isArray(parsed.messages) && parsed.messages.length > 1) {
          if (wantsResume || parsed.pendingAuthResume || hasActiveJob) {
            applySavedDraft(parsed, false, draftStorageKey);
            window.sessionStorage.setItem(
              draftStorageKey,
              JSON.stringify({ ...parsed, pendingAuthResume: false }),
            );
          } else {
            setRestorableDraft(parsed);
          }
        }
      }
    } catch {
      // Ignore unreadable session drafts.
    } finally {
      setDraftHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStorageKey, guestDraftKey, authenticated, memberId, initialStyleId, initialActiveSketchId]);

  useEffect(() => {
    if (!draftHydrated || generated || (messages.length <= 1 && !refImageDataUrl && !lockedCategory && !lockedTone)) return;
    try {
      window.sessionStorage.setItem(draftStorageKey, JSON.stringify(buildDraftSnapshot(false)));
    } catch {
      // Ignore storage quota errors cleanly.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftHydrated, draftStorageKey, generated, messages, chips, moodPlate, proposedBrief, selectedStyleIds, customStyleText, lockedCategory, lockedTone, selectedQuickDetails, refImageDataUrl]);

  const quotaLine = !authenticated
    ? copy.guestNote
    : unlimitedTest || trialStatus?.reason === 'owner_unlimited'
      ? (locale === 'zh-TW'
          ? '專屬測試帳號（不限次）· 每張含 3 次免費微調'
          : 'Owner test account (unlimited) · 3 free refinements each')
      : trialStatus
        ? trialStatus.reason === 'trial_expired'
          ? paidCreditsUsable && paidCreditsAvailable > 0
            ? (locale === 'zh-TW'
                ? `可用付費手繪額度：${paidCreditsAvailable} 次 · 每張含 3 次免費微調`
                : `Paid sketch credits available: ${paidCreditsAvailable} · 3 free refinements each`)
            : copy.signedInTrialExpired(trialStatus.trialDaysTotal)
          : trialStatus.reason === 'trial_cap_reached'
            ? paidCreditsUsable && paidCreditsAvailable > 0
              ? (locale === 'zh-TW'
                  ? `可用付費手繪額度：${paidCreditsAvailable} 次 · 每張含 3 次免費微調`
                  : `Paid sketch credits available: ${paidCreditsAvailable} · 3 free refinements each`)
              : copy.signedInTrialCapReached(trialStatus.freeTotalCap)
            : trialStatus.reason === 'daily_limit'
              ? paidCreditsUsable && paidCreditsAvailable > 0
                ? (locale === 'zh-TW'
                    ? `今日免費已用 · 可用付費額度：${paidCreditsAvailable} 次`
                    : `Daily free used · Paid credits available: ${paidCreditsAvailable}`)
                : copy.signedInDailyUsed(trialStatus.freeRemainingTotal, trialStatus.freeTotalCap)
              : copy.signedInTrialReady(
                  trialStatus.freeRemainingTotal,
                  trialStatus.freeTotalCap,
                  trialStatus.trialDaysRemaining,
                )
        : dailyFreeAvailable
          ? copy.signedInFreeReady
          : paidCreditsUsable && paidCreditsAvailable > 0
            ? (locale === 'zh-TW'
                ? `可用付費手繪額度：${paidCreditsAvailable} 次 · 每張含 3 次免費微調`
                : `Paid sketch credits available: ${paidCreditsAvailable} · 3 free refinements each`)
            : copy.signedInNoFree;

  const initialStyleArchetype = initialStyleId ? resolveSelectedStyles([initialStyleId])[0] ?? null : null;

  const userTexts = messages.filter((m) => m.role === 'user').map((m) => m.content);
  const currentSpec = extractDesignSpecFromConversation({
    userMessages: userTexts,
    selectedStyles: selectedStyleIds,
    customStyle: customStyleText,
    hasReferenceImage: Boolean(refImageDataUrl),
    lockedCategory,
    lockedTone,
    locale,
    dismissedStyles: dismissedStyleIds,
    dismissedCustomStyle,
    proposedBrief,
  });
  const specReadiness = evaluateSpecReadiness(currentSpec, userTexts.length);

  const sendMessage = async (
    textOverride?: string,
    stylesOverride?: string[],
    customStyleOverride?: string,
  ) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    setErrorMsg(null);
    setShowStyles(false);
    setRestorableDraft(null);
    const activeStyleIds = stylesOverride ?? selectedStyleIds;
    const activeCustom = (customStyleOverride ?? customStyleText).trim();
    const nextHistory: ChatTurn[] = [...messages, { id: `u-${Date.now()}`, role: 'user', content }];
    const nextUserTexts = nextHistory.filter((m) => m.role === 'user').map((m) => m.content);
    const nextSpec = extractDesignSpecFromConversation({
      userMessages: nextUserTexts,
      selectedStyles: activeStyleIds,
      customStyle: activeCustom,
      hasReferenceImage: Boolean(refImageDataUrl),
      lockedCategory,
      lockedTone,
      locale,
      dismissedStyles: dismissedStyleIds,
      dismissedCustomStyle,
      proposedBrief,
    });
    const sendRefImgNow = Boolean(refImageDataUrl && !refImageSentToChat);
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    try {
      const res = await fetch('/api/studio-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale,
          messages: nextHistory.map(({ role, content: c }) => ({ role, content: c })),
          hasReferenceImage: Boolean(refImageDataUrl),
          currentSpec: nextSpec,
          ...(sendRefImgNow && refImageDataUrl ? { referenceImage: refImageDataUrl } : {}),
          ...(nextSpec.selectedStyles.length ? { selectedStyles: nextSpec.selectedStyles } : {}),
          ...(nextSpec.customStyle ? { customStyle: nextSpec.customStyle } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || copy.genericError);
      if (sendRefImgNow) setRefImageSentToChat(true);
      setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', content: json.reply }]);
      if (json.moodPlate) setMoodPlate(json.moodPlate);
      if (Array.isArray(json.quickChips) && json.quickChips.length) setChips(json.quickChips);
      if (json.proposedBrief && (lockedCategory || nextSpec.category)) {
        setProposedBrief(lockedCategory ? { ...json.proposedBrief, category: lockedCategory } : json.proposedBrief);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : copy.genericError);
    } finally {
      setSending(false);
    }
  };

  const handleAttach = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg(copy.uploadErrorType);
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg(copy.uploadErrorSize);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRefImageDataUrl(reader.result);
        setRefImageSentToChat(false);
        setRefRestoreWarning(null);
        void saveReferenceDraftImage(draftStorageKey, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const persistDraftForAuthRedirect = () => {
    try {
      window.sessionStorage.setItem(guestDraftKey, JSON.stringify(buildDraftSnapshot(true)));
    } catch {
      // Ignore storage errors cleanly.
    }
    if (refImageDataUrl) {
      void saveReferenceDraftImage(guestDraftKey, refImageDataUrl);
    }
  };

  const runGenerateSketch = async (opts: { isRefine?: boolean; note?: string } = {}) => {
    setErrorMsg(null);
    setGate('none');
    const userText = [userTexts.join(' | '), ...selectedQuickDetails].filter(Boolean).join(' | ');
    if (!opts.isRefine && !specReadiness.ready) {
      setErrorMsg(
        locale === 'zh-TW'
          ? '請先在右側「出圖前靈感要素確認」點選飾品品類並補充風格或靈感方向，再開始繪製。'
          : 'Please confirm your piece type and a style or motif direction in the Pre-Draw card before drawing.',
      );
      return;
    }
    if (!opts.isRefine && !authenticated) {
      persistDraftForAuthRedirect();
      setGate('auth');
      window.setTimeout(() => {
        authGateRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
      return;
    }
    const brief: SketchBriefForGuard = opts.isRefine && generated
      ? generated.brief
      : buildBriefFromDesignSpec({
          locale,
          spec: currentSpec,
          userText,
          proposedBrief,
        });

    setGenerating(true);
    setShareUrl(null);
    setCopiedShare(false);
    let delegatedToAsyncPoller = false;
    try {
      const activeCustomStyle = currentSpec.customStyle || customStyleText.trim();
      const drawFingerprint = JSON.stringify({
        isRefine: Boolean(opts.isRefine && generated),
        parentAssetId: opts.isRefine && generated ? generated.assetId : null,
        note: opts.isRefine ? (opts.note ?? '').trim() : '',
        category: brief.category,
        tone: brief.tone,
        styles: currentSpec.selectedStyles,
        customStyle: activeCustomStyle,
        userText: userText.slice(0, 600),
        hasRef: Boolean(!opts.isRefine && refImageDataUrl),
      });
      // Reuse the same idempotencyKey across network retries/timeouts/refreshes for identical draw intent.
      const idempotencyKey = resolvePendingIdempotencyKey(drawFingerprint);
      const reqBody = JSON.stringify({
        idempotencyKey,
        locale,
        brief,
        ...(currentSpec.selectedStyles.length ? { selectedStyles: currentSpec.selectedStyles } : {}),
        ...(activeCustomStyle ? { customStyle: activeCustomStyle } : {}),
        ...(userText ? { conversationText: userText.slice(0, 1600) } : {}),
        ...(opts.isRefine && generated
          ? { parentAssetId: generated.assetId, refinementNote: opts.note }
          : refImageDataUrl
            ? { referenceImage: refImageDataUrl }
            : {}),
      });

      // Prefer durable async job endpoint so closing tab/network drop never loses the sketch or credit.
      let res = await fetch('/api/studio-sketch/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: reqBody,
      });
      let json = await res.json();

      // Seamless fallback to synchronous endpoint if Stage 2 jobs SQL migration has not been applied yet.
      if (res.status === 503 && json?.code === 'STUDIO_JOBS_SCHEMA_PENDING') {
        res = await fetch('/api/studio-sketch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: reqBody,
        });
        json = await res.json();
      } else if (res.status === 202 && typeof json?.jobId === 'string') {
        delegatedToAsyncPoller = true;
        pollSketchJob(json.jobId);
        return;
      } else if (res.status === 200 && json?.status === 'completed' && json?.result) {
        applyCompletedSketchPayload(json.result as Record<string, unknown>);
        return;
      }

      if (res.status === 401) {
        clearPendingIdempotencyKey();
        persistDraftForAuthRedirect();
        setAuthenticated(false);
        setGate('auth');
        return;
      }
      if (res.status === 402) {
        clearPendingIdempotencyKey();
        const nextCode = json.code === 'TRIAL_CAP_REACHED' || json.code === 'TRIAL_EXPIRED'
          ? json.code
          : 'QUOTA_EXCEEDED';
        setQuotaCode(nextCode);
        setTrialStatus((prev) => {
          if (!prev) return prev;
          if (nextCode === 'TRIAL_EXPIRED') {
            return { ...prev, eligibleToday: false, reason: 'trial_expired', trialDaysRemaining: 0, freeRemainingTotal: 0 };
          }
          if (nextCode === 'TRIAL_CAP_REACHED') {
            return { ...prev, eligibleToday: false, reason: 'trial_cap_reached', freeRemainingTotal: 0 };
          }
          return { ...prev, eligibleToday: false, reason: 'daily_limit', usedToday: true };
        });
        setGate('quota');
        return;
      }
      if (res.status === 400) {
        clearPendingIdempotencyKey();
      }
      if (json.code === 'STUDIO_SCHEMA_PENDING') {
        throw new Error(copy.schemaPendingHint);
      }
      if (!res.ok) throw new Error(json.error || copy.genericError);

      applyCompletedSketchPayload(json as Record<string, unknown>);
    } catch (err) {
      // Do NOT clear pendingIdempotencyKey on network/5xx errors so retrying reuses the exact same job without double-charging.
      // Also probe GET /api/studio-sketch/jobs once in case the request reached the server before the connection dropped.
      try {
        const probeRes = await fetch('/api/studio-sketch/jobs', { cache: 'no-store' });
        if (probeRes.ok) {
          const probeJson = await probeRes.json();
          if (probeJson?.job?.jobId && /^JOB-[A-F0-9]{16}$/.test(String(probeJson.job.jobId))) {
            delegatedToAsyncPoller = true;
            pollSketchJob(String(probeJson.job.jobId));
            return;
          }
        }
      } catch {
        // Ignore offline probe error; persisted idempotency key protects the user's retry.
      }
      setErrorMsg(err instanceof Error ? err.message : copy.genericError);
    } finally {
      if (!delegatedToAsyncPoller) {
        setGenerating(false);
      }
    }
  };

  const handleEmailBackup = async () => {
    if (!generated || backupBusy) return;
    setBackupBusy(true);
    setBackupNotice(null);
    setBackupError(null);
    try {
      const res = await fetch('/api/studio-sketches/backup-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: generated.assetId, locale }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; sentTo?: string; error?: string } | null;
      if (!res.ok || !json?.ok) {
        setBackupError(
          json?.error ||
            (locale === 'zh-TW'
              ? '郵件寄送失敗，請稍後再試或直接下載 PNG。'
              : 'Could not send backup email right now. Please try again or download the PNG.'),
        );
        return;
      }
      const dest = json.sentTo || (locale === 'zh-TW' ? '您的信箱' : 'your email');
      setBackupNotice(
        locale === 'zh-TW'
          ? `✓ 已將 PNG 備份寄出至 ${dest}`
          : `✓ PNG backup emailed to ${dest}`,
      );
    } catch {
      setBackupError(
        locale === 'zh-TW'
          ? '連線異常，請稍後再試或直接下載 PNG。'
          : 'Network error. Please retry or use Download PNG.',
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleShare = async () => {
    if (!generated || sharing) return;
    setSharing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/studio-shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: generated.assetId,
          title: generated.title,
          storyNote: generated.brief.storySummary,
          locale,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || copy.genericError);
      setShareUrl(`${window.location.origin}${localizePath(`/share/${json.share.shareId}`, locale)}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : copy.genericError);
    } finally {
      setSharing(false);
    }
  };

  const handleInquiry = async () => {
    if (!generated || contactSending) return;
    setContactErr(null);
    setContactSending(true);
    try {
      const res = await fetch('/api/studio-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale,
          clientEmail: contactEmail.trim(),
          ...(contactName.trim() ? { clientName: contactName.trim() } : {}),
          message: contactNote.trim(),
          sketchId: generated.sketchId,
          assetId: generated.assetId,
          title: generated.title,
          briefSummary: generated.brief.storySummary,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || copy.genericError);
      setContactDone({
        inquiryId: json.inquiry.inquiryId,
        emailStatus: json.inquiry.emailStatus,
        studioEmail: json.studioEmail,
        mailtoUrl: json.mailtoUrl,
      });
    } catch (err) {
      setContactErr(err instanceof Error ? err.message : copy.genericError);
    } finally {
      setContactSending(false);
    }
  };

  const toggleStyle = (styleId: string) => {
    setDismissedStyleIds((prev) => prev.filter((id) => id !== styleId));
    setSelectedStyleIds((prev) => {
      if (prev.includes(styleId)) return prev.filter((id) => id !== styleId);
      if (prev.length >= 2) return [prev[1], styleId];
      return [...prev, styleId];
    });
    const preview = stylePreviewPlates[styleId];
    if (preview && !generated) setMoodPlate(preview);
  };

  const applySelectedStyles = () => {
    const picked = resolveSelectedStyles(selectedStyleIds);
    const trimmedCustom = customStyleText.trim();
    if (!picked.length && !trimmedCustom) return;
    setDismissedStyleIds((prev) => prev.filter((id) => !selectedStyleIds.includes(id)));
    if (trimmedCustom) setDismissedCustomStyle(false);
    setShowStyles(false);
    void sendMessage(buildStyleStarterMessage(picked, locale, trimmedCustom), picked.map((s) => s.id), trimmedCustom);
  };

  const seedFormalBriefDraft = (sketch: GeneratedSketch) => {
    const mappedPieceType = sketch.brief.category === 'pendant' ? 'necklace' : sketch.brief.category;
    const summaryItems = [
      { label: locale === 'zh-TW' ? '手稿編號' : 'Studio Sketch ID', value: sketch.sketchId },
      { label: locale === 'zh-TW' ? '作品名稱' : 'Piece Title', value: sketch.title },
      ...(sketch.detailNotes?.items ?? []),
    ];
    try {
      window.sessionStorage.setItem(
        'novora_concept_brief',
        JSON.stringify({
          pieceType: mappedPieceType,
          styleDirection: sketch.brief.vibe,
          metalDirection: sketch.brief.tone,
          emotionalStory: sketch.brief.storySummary,
          aiSketchInstruction: [sketch.title, sketch.brief.visualElements, sketch.brief.visualPromptEn].filter(Boolean).join(' | '),
          summaryItems,
        }),
      );
    } catch {
      // Proceed cleanly even if sessionStorage is restricted.
    }
  };

  const openCadHandoff = () => {
    if (!generated) return;
    setShowCadPrecheck(true);
    setContactErr(null);
    window.setTimeout(() => {
      cadPrecheckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const resetAll = () => {
    clearSavedDraft();
    clearPendingIdempotencyKey();
    setMessages([{ id: 'welcome', role: 'assistant', content: copy.greeting }]);
    setChips(copy.initialChips);
    setProposedBrief(null);
    setLockedCategory(null);
    setLockedTone(null);
    setSelectedQuickDetails([]);
    setGenerated(null);
    setSketchVersions([]);
    setBackupNotice(null);
    setBackupError(null);
    setConfirmPaidRefine(false);
    setRefImageDataUrl(null);
    setRefImageSentToChat(false);
    setRefRestoreWarning(null);
    setShowStyles(false);
    setStyleGroup('all');
    setSelectedStyleIds([]);
    setDismissedStyleIds([]);
    setCustomStyleText('');
    setDismissedCustomStyle(false);
    setShareUrl(null);
    setShowCadPrecheck(false);
    setShowContact(false);
    setContactNote('');
    setContactDone(null);
    setContactErr(null);
    setGate('none');
    setErrorMsg(null);
  };

  const displaySrc = generated ? generated.assetUrl : moodPlate.src;
  const displayTitle = generated ? generated.title : (locale === 'zh-TW' ? moodPlate.titleTw : moodPlate.titleEn);

  const isUnlimitedMember = unlimitedTest || trialStatus?.reason === 'owner_unlimited';
  const hasPaidCreditNow = paidCreditsUsable && paidCreditsAvailable > 0;
  const canDrawNow = !authenticated || isUnlimitedMember || dailyFreeAvailable || hasPaidCreditNow;
  const showTopBuyCta = authenticated && !isUnlimitedMember;

  return (
    <div className={styles.page} data-locale={locale}>
      <div className={styles.stageBar}>
        <div className={`${styles.wrap} ${styles.stageBarInner}`}>
          <div className={styles.stageSteps}>
            {copy.stages.map((stage, i) => (
              <span key={stage} className={i === 0 ? styles.stageActive : undefined}>{stage}</span>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <span className={styles.quotaText}>{quotaLine}</span>
            {showTopBuyCta && entryPackPrice ? (
              <Link
                href={membershipPacksHref}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '0.28rem 0.72rem',
                  borderRadius: '999px',
                  border: '1px solid #223c32',
                  background: !canDrawNow ? '#223c32' : '#fffefb',
                  color: !canDrawNow ? '#faf9f7' : '#223c32',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                {locale === 'zh-TW'
                  ? `加購手繪次數（${entryPackPrice} 起）→`
                  : `Add Sketch Credits (from ${entryPackPrice}) →`}
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className={`${styles.wrap} ${styles.layout}`}>
        <section className={styles.dialogCol}>
          <div className={styles.messages}>
            {messages.map((turn) => (
              turn.role === 'assistant' ? (
                <p key={turn.id} className={styles.advisorMsg}>
                  <span className={styles.advisorLabel}>{copy.advisorLabel}</span>
                  {turn.content}
                </p>
              ) : (
                <p key={turn.id} className={styles.clientMsg}>{turn.content}</p>
              )
            ))}

            {isOpeningTurn && restorableDraft && !generated && !generating ? (
              <div className={styles.notice} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
                <span style={{ fontSize: '0.84rem' }}>
                  {locale === 'zh-TW' ? '發現上次未繪製的靈感草稿' : 'You have an unfinished sketch draft from earlier'}
                </span>
                <div className={styles.row} style={{ gap: '0.45rem' }}>
                  <button
                    type="button"
                    className={styles.btnOutline}
                    style={{ padding: '0.35rem 0.85rem', fontSize: '0.78rem' }}
                    onClick={() => applySavedDraft(restorableDraft, false, draftStorageKey)}
                  >
                    {locale === 'zh-TW' ? '恢復草稿' : 'Restore draft'}
                  </button>
                  <button
                    type="button"
                    className={styles.linkBtn}
                    style={{ padding: '0.35rem 0.4rem', fontSize: '0.78rem' }}
                    onClick={clearSavedDraft}
                  >
                    {locale === 'zh-TW' ? '清除' : 'Dismiss'}
                  </button>
                </div>
              </div>
            ) : null}

            {sending ? <p className={styles.thinking}>{copy.thinking}</p> : null}

            {proposedBrief && specReadiness.ready && !generated ? (
              <div className={styles.notice} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
                <div>
                  <strong style={{ display: 'block', marginBottom: '0.2rem' }}>{copy.briefReadyLead}</strong>
                  <span style={{ display: 'block' }}>{proposedBrief.title}</span>
                  <span className={styles.muted}>{copy.preflightGuardNote}</span>
                </div>
                <button type="button" className={styles.btnPrimary} disabled={generating || !specReadiness.ready} onClick={() => void runGenerateSketch()}>
                  {generating ? generatingLabel : copy.generateSketchCta}
                </button>
              </div>
            ) : null}

            {!sending && !generated && (isOpeningTurn || chips.length > 0) ? (
              <div className={styles.chipsRow}>
                {isOpeningTurn && initialStyleArchetype ? (
                  <button
                    type="button"
                    className={`${styles.chip} ${styles.chipSelected}`}
                    onClick={() => setShowStyles(true)}
                  >
                    {copy.selectedStyleBanner(locale === 'zh-TW' ? initialStyleArchetype.labelTw : initialStyleArchetype.labelEn)}
                  </button>
                ) : null}
                {isOpeningTurn ? (
                  <>
                    <button
                      type="button"
                      className={`${styles.chip} ${showStyles ? styles.chipSelected : styles.chipPrimary}`}
                      onClick={() => setShowStyles((s) => !s)}
                    >
                      {copy.exploreStylesChip}
                    </button>
                    <button type="button" className={styles.chip} onClick={() => fileRef.current?.click()}>
                      {copy.uploadIdeaChip}
                    </button>
                    <button type="button" className={styles.chip} onClick={() => composerRef.current?.focus()}>
                      {copy.typeFreelyChip}
                    </button>
                    {chips.map((chip) => (
                      <button key={chip} type="button" className={styles.chip} onClick={() => void sendMessage(chip)}>
                        {chip}
                      </button>
                    ))}
                  </>
                ) : (
                  <>
                    {chips.map((chip) => (
                      <button key={chip} type="button" className={styles.chip} onClick={() => void sendMessage(chip)}>
                        {chip}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`${styles.chip} ${showStyles ? styles.chipSelected : styles.chipPrimary}`}
                      onClick={() => setShowStyles((s) => !s)}
                    >
                      {copy.exploreStylesChip}
                    </button>
                  </>
                )}
              </div>
            ) : null}

            {showStyles && !generated ? (
              <div className={styles.calloutBox}>
                <div>
                  <h3 style={{ fontFamily: 'var(--nv-serif)', fontWeight: 400, margin: '0 0 0.2rem', fontSize: '1.2rem' }}>
                    {copy.styleLibraryTitle}
                  </h3>
                  <p className={styles.muted}>{copy.styleLibrarySub}</p>
                </div>

                <div className={styles.tabs}>
                  {(['all', 'classic', 'trend', 'future', 'culture'] as const).map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      className={`${styles.tab} ${styleGroup === grp ? styles.tabActive : ''}`}
                      onClick={() => setStyleGroup(grp)}
                    >
                      {copy.styleGroups[grp]}
                    </button>
                  ))}
                </div>

                <div className={styles.styleGrid}>
                  {STYLE_ARCHETYPES.filter((item) => styleGroup === 'all' || item.group === styleGroup).map((item) => {
                    const selected = selectedStyleIds.includes(item.id);
                    const preview = stylePreviewPlates[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`${styles.styleTile} ${selected ? styles.styleTileSelected : ''}`}
                        onMouseEnter={() => { if (preview && !generated) setMoodPlate(preview); }}
                        onFocus={() => { if (preview && !generated) setMoodPlate(preview); }}
                        onClick={() => toggleStyle(item.id)}
                      >
                        <span className={styles.styleTitle}>{selected ? '✓ ' : ''}{locale === 'zh-TW' ? item.labelTw : item.labelEn}</span>
                        <span className={styles.styleSub}>{locale === 'zh-TW' ? item.taglineTw : item.taglineEn}</span>
                      </button>
                    );
                  })}
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.82rem' }}>
                  <span>{copy.customStyleLabel}</span>
                  <input
                    type="text"
                    className={styles.input}
                    maxLength={120}
                    placeholder={copy.customStylePlaceholder}
                    value={customStyleText}
                    onChange={(e) => {
                      setCustomStyleText(e.target.value);
                      if (e.target.value.trim()) setDismissedCustomStyle(false);
                    }}
                  />
                </label>

                <div className={styles.row} style={{ justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--nv-rule)', paddingTop: '0.6rem' }}>
                  <span className={styles.muted}>{copy.styleSelectedCount(selectedStyleIds.length)}</span>
                  <div className={styles.row}>
                    {selectedStyleIds.length > 0 || customStyleText.trim().length > 0 ? (
                      <button type="button" className={styles.btnOutline} onClick={() => { setSelectedStyleIds([]); setCustomStyleText(''); }}>
                        {copy.styleClearBtn}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      disabled={(selectedStyleIds.length === 0 && !customStyleText.trim()) || sending}
                      onClick={applySelectedStyles}
                    >
                      {copy.styleApplyCta}
                    </button>
                    <button type="button" className={styles.btnOutline} onClick={() => setShowStyles(false)}>
                      {copy.close}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {gate === 'auth' ? (
              <div ref={authGateRef} className={styles.calloutBox}>
                <strong style={{ fontFamily: 'var(--nv-serif)', fontWeight: 400, fontSize: '1.2rem' }}>{copy.authPromptTitle}</strong>
                <p className={styles.muted}>{copy.authPromptBody}</p>
                <Link href={localizePath('/membership', locale)} className={styles.btnPrimary} style={{ alignSelf: 'flex-start' }}>
                  {copy.authPromptCta}
                </Link>
              </div>
            ) : null}

            {gate === 'quota' ? (
              <div className={styles.calloutBox}>
                <strong style={{ fontFamily: 'var(--nv-serif)', fontWeight: 400, fontSize: '1.2rem' }}>
                  {quotaCode === 'TRIAL_CAP_REACHED'
                    ? copy.trialCapPromptTitle
                    : quotaCode === 'TRIAL_EXPIRED'
                      ? copy.trialExpiredPromptTitle
                      : copy.quotaPromptTitle}
                </strong>
                <p className={styles.muted}>
                  {quotaCode === 'TRIAL_CAP_REACHED'
                    ? copy.trialCapPromptBody
                    : quotaCode === 'TRIAL_EXPIRED'
                      ? copy.trialExpiredPromptBody
                      : copy.quotaPromptBody}
                </p>
                <Link href={localizePath('/membership', locale)} className={styles.btnPrimary} style={{ alignSelf: 'flex-start' }}>
                  {copy.quotaPromptCta}
                </Link>
              </div>
            ) : null}

            {refRestoreWarning ? <p className={styles.error}>{refRestoreWarning}</p> : null}
            {errorMsg ? <p className={styles.error}>{errorMsg}</p> : null}
          </div>

          <div className={styles.composer}>
            {refImageDataUrl ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', paddingBottom: '0.5rem', borderBottom: '1px solid var(--nv-rule)' }}>
                <img src={refImageDataUrl} alt={copy.inspirationLabel} style={{ width: '48px', height: '48px', objectFit: 'cover', border: '1px solid var(--nv-rule)' }} />
                <span className={specReadiness.missingCategory ? styles.error : styles.muted} style={{ flex: 1, padding: specReadiness.missingCategory ? '0.35rem 0.65rem' : 0, fontSize: specReadiness.missingCategory ? '0.82rem' : undefined }}>
                  {specReadiness.missingCategory
                    ? (locale === 'zh-TW'
                        ? '已附參考圖 — 請先在右側「1. 飾品品類（必選）」點選或輸入想做的品類'
                        : 'Photo attached — please pick or type your required Piece Type on the right')
                    : copy.inspirationLabel}
                </span>
                <button type="button" className={styles.linkBtn} onClick={() => { setRefImageDataUrl(null); setRefRestoreWarning(null); void deleteReferenceDraftImage(draftStorageKey); }}>{copy.removePhoto}</button>
              </div>
            ) : null}
            <textarea
              ref={composerRef}
              placeholder={copy.placeholder}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
            />
            <div className={styles.composerBar}>
              <div className={styles.row} style={{ gap: '0.9rem' }}>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => handleAttach(e.target.files?.[0])} />
                <button type="button" className={styles.linkBtn} onClick={() => fileRef.current?.click()}>{copy.attachPhoto}</button>
                {!generated ? (
                  <button type="button" className={styles.linkBtn} onClick={() => setShowStyles((s) => !s)}>{copy.styleLibraryLink}</button>
                ) : null}
                <button type="button" className={styles.linkBtn} onClick={resetAll}>{copy.resetConversation}</button>
              </div>
              <div className={styles.row}>
                <button type="button" className={styles.btnPrimary} disabled={!input.trim() || sending} onClick={() => void sendMessage()}>
                  {copy.send}
                </button>
              </div>
            </div>
          </div>
        </section>

        <aside className={styles.canvasCol}>
          {!generated ? (
            <>
              <StudioPreDrawCard
                locale={locale}
                authenticated={authenticated}
                canDrawNow={canDrawNow}
                dailyFreeAvailable={dailyFreeAvailable}
                paidCreditsAvailable={paidCreditsAvailable}
                paidCreditsUsable={paidCreditsUsable}
                unlimitedTest={isUnlimitedMember}
                trialStatus={trialStatus}
                membershipPacksHref={membershipPacksHref}
                membershipOrdersHref={membershipOrdersHref}
                entryPackPrice={entryPackPrice}
                spec={currentSpec}
                readiness={specReadiness}
                generating={generating}
                generatingLabel={generatingLabel}
                selectedQuickDetails={selectedQuickDetails}
                onSelectCategory={(cat) => {
                  if (cat !== lockedCategory) setSelectedQuickDetails([]);
                  setLockedCategory(cat);
                }}
                onSelectTone={(tone) => setLockedTone(tone)}
                onToggleQuickDetail={(label) => {
                  setSelectedQuickDetails((prev) =>
                    prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
                  );
                }}
                onRemoveStyle={(styleId) => {
                  setSelectedStyleIds((prev) => prev.filter((id) => id !== styleId));
                  setDismissedStyleIds((prev) => (prev.includes(styleId) ? prev : [...prev, styleId]));
                }}
                onClearCustomStyle={() => {
                  setCustomStyleText('');
                  setDismissedCustomStyle(true);
                }}
                onOpenStyles={() => setShowStyles(true)}
                onDraw={() => void runGenerateSketch()}
              />

              <div className={styles.sampleCard}>
                <div className={styles.frameSample} onClick={() => dialogRef.current?.showModal()} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dialogRef.current?.showModal(); } }}>
                  <span className={styles.frameBadgeSample}>
                    {locale === 'zh-TW' ? '參考樣本 · 非您的專屬手繪稿' : 'Studio Sample · Not Your Sketch'}
                  </span>
                  <div className={styles.frameInner}>
                    <img src={displaySrc} alt={displayTitle} />
                    {generating ? <div className={styles.overlay}>{generatingLabel}</div> : null}
                  </div>
                </div>
                <div className={styles.caption}>
                  <span>{copy.ambientLabel}</span>
                  <span>{copy.enlargeHint}</span>
                </div>
                <p className={styles.plateTitle} style={{ fontSize: '1.08rem' }}>{displayTitle}</p>
                <p className={styles.sampleHelper}>
                  {locale === 'zh-TW'
                    ? '此圖僅為畫室既有風格示意；確認上方「出圖前靈感要素」並登入後，點擊按鈕才會為您繪製專屬手繪稿。'
                    : 'Existing studio sample for mood only — confirm the elements above and sign in to generate your bespoke sketch.'}
                </p>
              </div>
            </>
          ) : (
            <>
              <div ref={canvasFrameRef} className={styles.frame} onClick={() => dialogRef.current?.showModal()} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dialogRef.current?.showModal(); } }}>
                <span className={styles.frameBadgeBespoke}>
                  {locale === 'zh-TW' ? '✓ 您的專屬手繪稿' : '✓ Your Bespoke Sketch'}
                </span>
                <div className={styles.frameInner}>
                  <img src={displaySrc} alt={displayTitle} />
                  {generating ? <div className={styles.overlay}>{generatingLabel}</div> : null}
                </div>
              </div>

              <div className={styles.caption}>
                <span>{copy.bespokeLabel}</span>
                <span>{copy.enlargeHint}</span>
              </div>
              <p className={styles.plateTitle}>{displayTitle}</p>
            </>
          )}

          {generated?.qaSummary?.passed ? (
            <p className={styles.verified}>
              ✓ {generated.qaSummary.autoRepaired ? copy.qaAutoRepairedBadge : copy.qaVerifiedBadge}
            </p>
          ) : null}

          {generated?.detailNotes?.items?.length ? (
            <div className={styles.detailCard}>
              <strong className={styles.detailHeading}>{generated.detailNotes.heading}</strong>
              {generated.detailNotes.items.map((row) => (
                <div key={row.label} className={styles.detailRow}>
                  <span style={{ color: 'var(--nv-muted)', marginRight: '0.45rem' }}>{row.label} ·</span>
                  <span>{row.value}</span>
                </div>
              ))}
            </div>
          ) : null}

          {generated && sketchVersions.length > 1 ? (
            <div className={styles.chipsRow}>
              {sketchVersions.map((ver, idx) => (
                <button
                  key={ver.sketchId}
                  type="button"
                  className={`${styles.chip} ${ver.sketchId === generated.sketchId ? styles.chipSelected : ''}`}
                  onClick={() => {
                    setGenerated(ver);
                    setShareUrl(null);
                    setBackupNotice(null);
                    setBackupError(null);
                    setContactDone(null);
                    setContactErr(null);
                  }}
                >
                  {copy.versionLabel(idx + 1)}
                </button>
              ))}
            </div>
          ) : null}

          {generated ? (
            <div className={styles.actions}>
              {generated.backupEmailStatus === 'sent' && generated.backupEmailTo && !backupNotice ? (
                <p className={styles.verified}>
                  {locale === 'zh-TW'
                    ? `✓ 已自動將此張手繪稿 PNG 寄至 ${generated.backupEmailTo}（若未見信件請查看垃圾郵件匣，亦可於會員中心畫廊隨時下載）`
                    : `✓ Full-res PNG backup emailed to ${generated.backupEmailTo} (check spam if not seen; also saved in your Membership gallery)`}
                </p>
              ) : (generated.backupEmailStatus === 'failed' || generated.backupEmailStatus === 'unconfigured') && !backupNotice && !backupError ? (
                <div
                  role="alert"
                  style={{
                    border: '1px solid rgba(140, 61, 45, 0.35)',
                    background: '#fbf2ef',
                    borderRadius: 10,
                    padding: '0.68rem 0.85rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                  }}
                >
                  <span style={{ fontSize: '0.82rem', color: '#8c3d2d', fontWeight: 600 }}>
                    {locale === 'zh-TW'
                      ? '自動寄送手繪稿備份信未完成，圖檔已安全保存於會員中心畫廊。'
                      : 'Automatic backup email did not complete. Your sketch is safely saved in your Membership gallery.'}
                  </span>
                  <button
                    type="button"
                    className={styles.btnPrimary}
                    style={{ alignSelf: 'flex-start', padding: '0.42rem 0.88rem', fontSize: '0.8rem' }}
                    disabled={backupBusy}
                    onClick={() => void handleEmailBackup()}
                  >
                    {backupBusy
                      ? (locale === 'zh-TW' ? '補寄中…' : 'Resending…')
                      : (locale === 'zh-TW' ? '立即補寄手繪稿至信箱' : 'Resend PNG Backup Email Now')}
                  </button>
                </div>
              ) : null}
              <button type="button" className={styles.btnPrimary} onClick={openCadHandoff}>
                {copy.proceedCadCta}
              </button>
              <p className={styles.muted}>{copy.proceedCadSub}</p>
              <button
                type="button"
                className={styles.btnOutline}
                onClick={() => {
                  seedFormalBriefDraft(generated);
                  router.push(localizePath('/design/brief', locale));
                }}
              >
                {copy.openFormalBriefCta}
              </button>

              <div className={styles.row}>
                <button type="button" className={styles.btnOutline} onClick={() => setShowRefine((s) => !s)}>
                  {generated.refinementsRemaining > 0 ? copy.refineCtaWithFree(generated.refinementsRemaining) : copy.refineCtaPaid}
                </button>
                <button type="button" className={styles.btnOutline} disabled={sharing} onClick={() => void handleShare()}>
                  {sharing ? copy.sharingBusy : copy.shareCta}
                </button>
              </div>

              <div className={styles.row}>
                <a
                  href={`/api/studio-assets/${generated.assetId}?download=1`}
                  download
                  className={styles.btnOutline}
                >
                  {locale === 'zh-TW' ? '下載 PNG' : 'Download PNG'}
                </a>
                <button
                  type="button"
                  className={styles.btnOutline}
                  disabled={backupBusy}
                  onClick={() => void handleEmailBackup()}
                >
                  {backupBusy
                    ? (locale === 'zh-TW' ? '寄送中…' : 'Sending…')
                    : (locale === 'zh-TW' ? '寄送郵件備份' : 'Email PNG backup')}
                </button>
              </div>
              {backupNotice ? <p role="status" className={styles.verified}>{backupNotice}</p> : null}
              {backupError ? <p role="alert" className={styles.error}>{backupError}</p> : null}

              {showRefine ? (
                <div className={styles.calloutBox}>
                  <textarea rows={3} className={styles.input} placeholder={copy.refinePlaceholder} value={refineText} onChange={(e) => { setRefineText(e.target.value); setConfirmPaidRefine(false); }} />
                  <p className={styles.muted}>
                    {generated.refinementsRemaining > 0
                      ? copy.refineFreeHelper(generated.refinementsRemaining, generated.refinementsTotal)
                      : copy.refinePaidHelper(generated.refinementsTotal)}
                  </p>
                  {confirmPaidRefine && generated.refinementsRemaining <= 0 ? (
                    <div className={styles.notice} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <strong style={{ fontSize: '0.88rem' }}>
                        {locale === 'zh-TW'
                          ? `本稿 ${generated.refinementsTotal} 次免費微調已用畢，繼續重繪將消耗 1 次新的手繪額度（並附贈 3 次免費微調）。確定繼續嗎？`
                          : `All ${generated.refinementsTotal} free refinements for this sketch are used. Redrawing will consume 1 new sketch credit (with 3 fresh free refinements). Continue?`}
                      </strong>
                      <div className={styles.row}>
                        <button
                          type="button"
                          className={styles.btnPrimary}
                          disabled={generating}
                          onClick={() => {
                            setConfirmPaidRefine(false);
                            void runGenerateSketch({ isRefine: true, note: refineText.trim() });
                          }}
                        >
                          {locale === 'zh-TW' ? '確定消耗 1 次額度並重繪' : 'Confirm & Use 1 Credit'}
                        </button>
                        <button type="button" className={styles.btnOutline} onClick={() => setConfirmPaidRefine(false)}>
                          {locale === 'zh-TW' ? '先取消' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      disabled={!refineText.trim() || generating}
                      onClick={() => {
                        if (generated.refinementsRemaining <= 0) {
                          setConfirmPaidRefine(true);
                          return;
                        }
                        void runGenerateSketch({ isRefine: true, note: refineText.trim() });
                      }}
                    >
                      {generating ? generatingLabel : copy.refineSubmit}
                    </button>
                  )}
                </div>
              ) : null}

              {shareUrl ? (
                <div className={styles.notice} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <strong>{copy.shareReadyTitle}</strong>
                  <input type="text" readOnly value={shareUrl} className={styles.input} />
                  <div className={styles.row}>
                    <button type="button" className={styles.btnOutline} onClick={() => { void navigator.clipboard?.writeText(shareUrl); setCopiedShare(true); }}>
                      {copiedShare ? copy.shareCopied : copy.shareCopy}
                    </button>
                    <a href={shareUrl} target="_blank" rel="noopener noreferrer" className={styles.btnOutline}>{copy.shareOpen}</a>
                  </div>
                </div>
              ) : null}

              <button type="button" className={styles.btnOutline} onClick={() => { setShowContact((s) => !s); setContactErr(null); }}>
                {copy.contactStudioCta}
              </button>

              {showContact ? (
                <div ref={contactSectionRef} className={styles.calloutBox}>
                  <strong style={{ fontFamily: 'var(--nv-serif)', fontWeight: 400, fontSize: '1.08rem' }}>{copy.contactStudioTitle}</strong>
                  <p className={styles.muted}>{copy.contactStudioSub}</p>
                  <p style={{ margin: 0, fontSize: '0.8rem' }}>{copy.contactDirectHint(NOVORA_STUDIO_EMAIL)}</p>
                  <div className={styles.row}>
                    <a
                      href={buildStudioMailtoUrl({ locale, title: generated.title, sketchId: generated.sketchId, summary: generated.brief.storySummary, note: contactNote.trim() || undefined })}
                      className={styles.btnOutline}
                    >
                      {copy.contactOpenMailApp}
                    </a>
                    <button type="button" className={styles.btnOutline} onClick={() => { void navigator.clipboard?.writeText(NOVORA_STUDIO_EMAIL); setCopiedEmail(true); window.setTimeout(() => setCopiedEmail(false), 2000); }}>
                      {copiedEmail ? copy.contactCopiedEmail : copy.contactCopyEmail}
                    </button>
                  </div>
                  {contactDone ? (
                    <div className={styles.notice} style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <span>{contactDone.emailStatus === 'sent' ? copy.contactSuccessSent(contactDone.inquiryId, contactDone.studioEmail) : copy.contactSuccessRecorded(contactDone.inquiryId, contactDone.studioEmail)}</span>
                      <a href={contactDone.mailtoUrl} className={styles.linkBtn} style={{ alignSelf: 'flex-start' }}>{copy.contactOpenMailApp} →</a>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid var(--nv-rule)', paddingTop: '0.5rem' }}>
                      <input type="email" className={styles.input} placeholder={copy.contactEmailLabel} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
                      <input type="text" className={styles.input} placeholder={copy.contactNameLabel} value={contactName} onChange={(e) => setContactName(e.target.value)} />
                      <textarea rows={3} className={styles.input} placeholder={copy.contactMessagePlaceholder} value={contactNote} onChange={(e) => setContactNote(e.target.value)} />
                      {contactErr ? <p className={styles.error}>{contactErr}</p> : null}
                      <button type="button" className={styles.btnPrimary} disabled={contactSending || !contactEmail.trim() || contactNote.trim().length < 3} onClick={() => void handleInquiry()}>
                        {contactSending ? copy.contactSending : copy.contactSendBtn}
                      </button>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {recentSketches.length > 0 ? (
            <div className={styles.detailCard} style={{ gap: '0.45rem' }}>
              <strong className={styles.detailHeading}>
                {locale === 'zh-TW' ? '近期手繪紀錄' : 'Recent Sketches'}
              </strong>
              <div className={styles.chipsRow}>
                {recentSketches.map((item) => (
                  <button
                    key={item.sketchId}
                    type="button"
                    className={`${styles.chip} ${styles.preDrawChip} ${generated?.sketchId === item.sketchId ? styles.chipSelected : ''}`}
                    onClick={() => {
                      setGenerated(item);
                      setSketchVersions([item]);
                      setShareUrl(null);
                      setBackupNotice(null);
                      setBackupError(null);
                      setShowCadPrecheck(false);
                      setContactDone(null);
                      setContactErr(null);
                    }}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      {showCadPrecheck && generated ? (
        <div
          ref={cadPrecheckRef}
          className={styles.wrap}
          style={{ paddingTop: '0.75rem', paddingBottom: '2.5rem' }}
        >
          <CadPrecheckCard
            key={`cad-${generated.assetId}-${locale}`}
            locale={locale}
            mode="studio"
            reviseOrderId={initialReviseOrderId}
            initialBrief={
              generated.brief.conversationText || (!userTexts.length && !selectedQuickDetails.length)
                ? generated.brief
                : {
                    ...generated.brief,
                    conversationText: [userTexts.join('\n'), ...selectedQuickDetails]
                      .filter(Boolean)
                      .join('\n')
                      .slice(0, 1600),
                  }
            }
            initialDetailNotes={generated.detailNotes ?? null}
            sketchId={generated.sketchId}
            assetId={generated.assetId}
            sketchTitle={generated.title}
            sketchAssetUrl={generated.assetUrl}
            initialMemberEmail={initialMemberEmail}
            onClose={() => setShowCadPrecheck(false)}
          />
        </div>
      ) : null}

      <dialog ref={dialogRef} className={styles.dialog} onCancel={() => dialogRef.current?.close()}>
        <div className={styles.dialogHead}>
          <span style={{ fontFamily: 'var(--nv-serif)' }}>{displayTitle}</span>
          <button type="button" className={styles.btnOutline} onClick={() => dialogRef.current?.close()}>{copy.close}</button>
        </div>
        <div style={{ padding: '1rem' }}>
          <img src={displaySrc} alt={displayTitle} />
        </div>
      </dialog>
    </div>
  );
}
