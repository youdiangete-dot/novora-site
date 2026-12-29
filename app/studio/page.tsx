import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import StudioWorkspace from '../../components/StudioWorkspace';
import { getRequestLocale } from '../../lib/i18n/request';
import { localizePath } from '../../lib/i18n/routing';
import { MEMBER_SESSION, membershipEmailAllowed, verifyMemberToken } from '../../lib/server/membership-session';
import { findSketchPlateById, loadSketchbookPlates, type SketchPlate } from '../../lib/studio/sketchbook';
import {
  findStudioSketchByAsset,
  isStudioOwnerTestMember,
  listMemberStudioSketches,
  readStudioMemberPaidCredits,
  readStudioMemberTrialStatus,
} from '../../lib/studio/server-store';
import { reconcileStaleStudioJobsForMember } from '../../lib/studio/sketch-jobs';
import type { StudioFreeTrialStatus } from '../../lib/studio/trial-policy';
import { findStyleArchetype, STYLE_ARCHETYPES } from '../../lib/studio/style-archetypes';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isTw = locale === 'zh-TW';
  const title = isTw ? '手繪工作室 | NOVORA' : 'Sketch Studio | NOVORA';
  const description = isTw
    ? '透過自然對話探索 18 種設計風格；新會員註冊 7 天內享最多 3 份免費專屬珠寶手繪稿，每張含 3 次免費微調。'
    : 'Explore 18 design worlds in a calm conversation. New members enjoy up to 3 free bespoke jewelry hand sketches within 7 days, each with 3 free refinements.';
  const canonical = localizePath('/studio', locale);
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        en: '/studio',
        'zh-TW': '/zh-TW/studio',
      },
    },
    openGraph: {
      siteName: 'NOVORA',
      type: 'website',
      title,
      description,
      url: canonical,
    },
  };
}

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ mood?: string; style?: string; sketch?: string; action?: string; reviseOrder?: string }>;
}) {
  const [{ mood, style, sketch, action, reviseOrder }, locale, cookieStore] = await Promise.all([
    searchParams,
    getRequestLocale(),
    cookies(),
  ]);

  let authenticated = false;
  let memberId: string | null = null;
  let dailyFreeAvailable: boolean | null = null;
  let trialStatus: StudioFreeTrialStatus | null = null;
  let memberEmail: string | null = null;
  let unlimitedTest = false;
  let initialRecentSketches: Array<{
    sketchId: string;
    rootSketchId: string;
    assetId: string;
    assetUrl: string;
    title: string;
    brief: import('../../lib/studio/sketch-guardrails').SketchBriefForGuard;
    detailNotes?: import('../../lib/studio/sketch-guardrails').LocalizedDetailCard;
    refinementsTotal: number;
    refinementsUsed: number;
    refinementsRemaining: number;
  }> = [];
  let initialPaidCreditsAvailable = 0;
  let initialPaidCreditsUsable = false;
  let initialActiveSketchId: string | null = null;
  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const token = cookieStore.get(MEMBER_SESSION)?.value;
  if (token) {
    try {
      const member = await verifyMemberToken(token);
      if (member && membershipEmailAllowed(member.email)) {
        authenticated = true;
        memberId = member.id;
        memberEmail = member.email;
        unlimitedTest = isStudioOwnerTestMember(member.email);
        await reconcileStaleStudioJobsForMember(member).catch(() => 0);
        const [status, paidCredits, saved] = await Promise.all([
          readStudioMemberTrialStatus(member),
          readStudioMemberPaidCredits(member.id),
          listMemberStudioSketches(member.id, 8),
        ]);
        trialStatus = status;
        initialPaidCreditsAvailable = paidCredits.available;
        initialPaidCreditsUsable = paidCredits.usable;
        dailyFreeAvailable = status?.eligibleToday ?? null;
        initialRecentSketches = saved.map((item) => ({
          sketchId: item.sketchId,
          rootSketchId: item.rootSketchId,
          assetId: item.assetId,
          assetUrl: `/api/studio-assets/${item.assetId}`,
          title: item.title,
          brief: item.brief,
          detailNotes: item.detailNotes ?? undefined,
          refinementsTotal: item.freeRefinementsTotal,
          refinementsUsed: item.freeRefinementsUsed,
          refinementsRemaining: Math.max(0, item.freeRefinementsTotal - item.freeRefinementsUsed),
        }));
        if (sketch && UUID_PATTERN.test(sketch)) {
          const existing = initialRecentSketches.find((item) => item.assetId.toLowerCase() === sketch.toLowerCase());
          if (existing) {
            initialActiveSketchId = existing.assetId;
          } else {
            const older = await findStudioSketchByAsset(member.id, sketch);
            if (older) {
              initialRecentSketches = [
                {
                  sketchId: older.sketchId,
                  rootSketchId: older.rootSketchId,
                  assetId: older.assetId,
                  assetUrl: `/api/studio-assets/${older.assetId}`,
                  title: older.title,
                  brief: older.brief,
                  detailNotes: older.detailNotes ?? undefined,
                  refinementsTotal: older.freeRefinementsTotal,
                  refinementsUsed: older.freeRefinementsUsed,
                  refinementsRemaining: Math.max(0, older.freeRefinementsTotal - older.freeRefinementsUsed),
                },
                ...initialRecentSketches,
              ];
              initialActiveSketchId = older.assetId;
            }
          }
        }
      }
    } catch {
      authenticated = false;
    }
  }

  const plates = loadSketchbookPlates();
  const stylePreviewPlates: Record<string, SketchPlate> = {};
  for (const item of STYLE_ARCHETYPES) {
    stylePreviewPlates[item.id] = plates.find((p) => p.id === item.previewPlateId) ?? plates[0];
  }
  const initialStyle = findStyleArchetype(style);
  const initialMoodPlate =
    (initialStyle ? stylePreviewPlates[initialStyle.id] : undefined) ??
    plates.find((p) => p.id === mood) ??
    findSketchPlateById(mood) ??
    plates[0];

  return (
    <StudioWorkspace
      locale={locale === 'zh-TW' ? 'zh-TW' : 'en'}
      initialAuthenticated={authenticated}
      initialMemberId={memberId}
      initialDailyFreeAvailable={dailyFreeAvailable}
      initialTrialStatus={trialStatus}
      initialPaidCreditsAvailable={initialPaidCreditsAvailable}
      initialPaidCreditsUsable={initialPaidCreditsUsable}
      initialMemberEmail={memberEmail}
      initialUnlimitedTest={unlimitedTest}
      initialRecentSketches={initialRecentSketches}
      initialActiveSketchId={initialActiveSketchId}
      initialOpenCad={action === 'cad'}
      initialReviseOrderId={reviseOrder && UUID_PATTERN.test(reviseOrder) ? reviseOrder : null}
      initialMoodPlate={initialMoodPlate}
      stylePreviewPlates={stylePreviewPlates}
      initialStyleId={initialStyle?.id ?? null}
    />
  );
}
