import type { Metadata } from 'next';
import { NovoraHome } from '../components/NovoraHome';
import {
  getOpenGraphAlternateLocales,
  OPEN_GRAPH_LOCALES,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from '../lib/i18n/config';
import { getRequestI18n } from '../lib/i18n/request';
import { localizePath } from '../lib/i18n/routing';
import { loadSketchbookPlates } from '../lib/studio/sketchbook';

const homeLanguageAlternates = Object.fromEntries(
  SUPPORTED_LOCALES.map((locale) => [locale, localizePath('/', locale)]),
) as Record<SupportedLocale, string>;

export async function generateMetadata(): Promise<Metadata> {
  const { dictionary, locale } = await getRequestI18n();
  const copy = dictionary.metadata.home;
  const canonicalPath = localizePath('/', locale);
  const previewImage = {
    url: '/novora/novora-wordmark.png',
    width: 1448,
    height: 415,
    alt: copy.previewImageAlt,
  };

  return {
    title: copy.title,
    description: copy.description,
    alternates: {
      canonical: canonicalPath,
      languages: homeLanguageAlternates,
    },
    openGraph: {
      siteName: 'NOVORA',
      type: 'website',
      title: `${copy.title} | NOVORA`,
      description: copy.description,
      url: canonicalPath,
      locale: OPEN_GRAPH_LOCALES[locale],
      alternateLocale: getOpenGraphAlternateLocales(locale),
      images: [previewImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${copy.title} | NOVORA`,
      description: copy.description,
      images: [previewImage],
    },
  };
}

export default async function HomePage() {
  const { locale } = await getRequestI18n();
  return (
    <NovoraHome
      locale={locale === 'zh-TW' ? 'zh-TW' : 'en'}
      plates={loadSketchbookPlates()}
      wordmarkSrc="/novora/novora-wordmark.png"
    />
  );
}
