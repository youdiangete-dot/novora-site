import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import StudioWorkspace from '../../components/StudioWorkspace';
import { getRequestLocale } from '../../lib/i18n/request';
import { localizePath } from '../../lib/i18n/routing';
import { MEMBER_SESSION, membershipEmailAllowed, verifyMemberToken } from '../../lib/server/membership-session';
import { findSketchPlateById, loadSketchbookPlates, type SketchPlate } from '../../lib/studio/sketchbook';
import { isStudioOwnerTestMember, readStudioMemberDailyFreeAvailable } from '../../lib/studio/server-store';
import { findStyleArchetype, STYLE_ARCHETYPES } from '../../lib/studio/style-archetypes';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isTw = locale === 'zh-TW';
  return {
    title: isTw ? '手繪工作室 | NOVORA' : 'Sketch Studio | NOVORA',
    description: isTw
      ? '透過自然對話探索 18 種設計風格，免費繪製專屬珠寶手繪概念稿，每張含 3 次免費微調。'
      : 'Explore 18 design worlds in a calm conversation and illustrate your bespoke jewelry hand sketch with 3 free refinements.',
    alternates: {
      canonical: localizePath('/studio', locale),
      languages: {
        en: '/studio',
        'zh-TW': '/zh-TW/studio',
      },
    },
  };
}

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ mood?: string; style?: string }>;
}) {
  const [{ mood, style }, locale, cookieStore] = await Promise.all([
    searchParams,
    getRequestLocale(),
    cookies(),
  ]);

  let authenticated = false;
  let dailyFreeAvailable: boolean | null = null;
  let memberEmail: string | null = null;
  let unlimitedTest = false;
  const token = cookieStore.get(MEMBER_SESSION)?.value;
  if (token) {
    try {
      const member = await verifyMemberToken(token);
      if (member && membershipEmailAllowed(member.email)) {
        authenticated = true;
        memberEmail = member.email;
        unlimitedTest = isStudioOwnerTestMember(member.email);
        dailyFreeAvailable = await readStudioMemberDailyFreeAvailable(member.id);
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
      initialDailyFreeAvailable={dailyFreeAvailable}
      initialMemberEmail={memberEmail}
      initialUnlimitedTest={unlimitedTest}
      initialMoodPlate={initialMoodPlate}
      stylePreviewPlates={stylePreviewPlates}
      initialStyleId={initialStyle?.id ?? null}
    />
  );
}
