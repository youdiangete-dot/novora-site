import type { Metadata } from 'next';
import { Cormorant_Garamond, Klee_One, LXGW_WenKai_TC, Marck_Script, Noto_Serif_TC } from 'next/font/google';
import SiteHeader from '../components/SiteHeader';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-atelier-serif',
  display: 'swap',
});
const notoSerifTc = Noto_Serif_TC({
  weight: ['400', '500', '600'],
  preload: false,
  variable: '--font-tc-serif',
  display: 'swap',
});
const lxgwWenKaiTc = LXGW_WenKai_TC({
  weight: ['400', '700'],
  preload: false,
  variable: '--font-hand-script',
  display: 'swap',
});
const marckScript = Marck_Script({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-atelier-script',
  display: 'swap',
});
const kleeOne = Klee_One({
  weight: ['400', '600'],
  preload: false,
  variable: '--font-klee-one',
  display: 'swap',
});
import { I18nProvider } from '../lib/i18n/client';
import {
  getOpenGraphAlternateLocales,
  OPEN_GRAPH_LOCALES,
} from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { getRequestLocale } from '../lib/i18n/request';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const copy = getDictionary(locale).metadata.root;

  return {
    metadataBase: new URL('https://www.novora.design'),
    title: {
      default: copy.titleDefault,
      template: copy.titleTemplate,
    },
    description: copy.description,
    applicationName: copy.applicationName,
    openGraph: {
      siteName: 'NOVORA',
      locale: OPEN_GRAPH_LOCALES[locale],
      alternateLocale: getOpenGraphAlternateLocales(locale),
      type: 'website',
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getRequestLocale();
  const dictionary = getDictionary(locale);

  return (
    <html lang={locale} className={`${cormorant.variable} ${notoSerifTc.variable} ${lxgwWenKaiTc.variable} ${marckScript.variable} ${kleeOne.variable}`}>
      <body>
        <I18nProvider locale={locale} dictionary={dictionary}>
          <SiteHeader />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
