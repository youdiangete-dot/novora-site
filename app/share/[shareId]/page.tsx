import type { Metadata } from 'next';
import Link from 'next/link';
import StudioShareClient from '../../../components/StudioShareClient';
import { getRequestLocale } from '../../../lib/i18n/request';
import { localizePath } from '../../../lib/i18n/routing';
import { getStudioCopy } from '../../../lib/studio/i18n';
import { getPublicStudioShare } from '../../../lib/studio/server-store';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function StudioSharePage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const [{ shareId }, localeRaw] = await Promise.all([params, getRequestLocale()]);
  const locale = localeRaw === 'zh-TW' ? 'zh-TW' : 'en';
  const share = await getPublicStudioShare(shareId);
  if (!share) {
    const copy = getStudioCopy(locale).share;
    return (
      <main style={{ maxWidth: '40rem', margin: '4rem auto', padding: '0 1.5rem' }}>
        <h1>{copy.notFoundTitle}</h1>
        <p style={{ margin: '0.75rem 0 1.5rem' }}>{copy.notFoundBody}</p>
        <Link href={localizePath('/studio', locale)} className="btn">{copy.backHome}</Link>
      </main>
    );
  }
  return <StudioShareClient locale={locale} initialShare={share} />;
}
