import type { StudioLocale } from './style-archetypes';

export type StudioPackOption = {
  sku: string;
  count: 1 | 3 | 5;
  price: string;
  amountMinor: number;
  label: string;
};

export type StudioMarketPricing = {
  locale: StudioLocale;
  market: 'north_america' | 'taiwan';
  currencyCode: 'USD' | 'TWD';
  currencyLabel: string;
  packs: readonly [StudioPackOption, StudioPackOption, StudioPackOption];
  packsInline: string;
  cadPrice: string;
  cadPriceFrom: string;
  cadAmountMinor: number;
  cadCreditNote: string;
  cadComplexityNote: string;
};

const NORTH_AMERICA_PRICING: StudioMarketPricing = {
  locale: 'en',
  market: 'north_america',
  currencyCode: 'USD',
  currencyLabel: 'USD (US$)',
  packs: [
    { sku: 'studio-pack-1-usd', count: 1, price: 'US$2.99', amountMinor: 299, label: '1 sketch' },
    { sku: 'studio-pack-3-usd', count: 3, price: 'US$6.99', amountMinor: 699, label: '3 sketches' },
    { sku: 'studio-pack-5-usd', count: 5, price: 'US$9.99', amountMinor: 999, label: '5 sketches' },
  ],
  packsInline: 'US$2.99 / US$6.99 / US$9.99',
  cadPrice: 'US$39.90',
  cadPriceFrom: 'From US$39.90',
  cadAmountMinor: 3990,
  cadCreditNote: '100% credited toward your final USD piece',
  cadComplexityNote: 'Final drafting fee confirmed upon studio review, 100% credited toward your final USD piece',
};

const TAIWAN_PRICING: StudioMarketPricing = {
  locale: 'zh-TW',
  market: 'taiwan',
  currencyCode: 'TWD',
  currencyLabel: '新臺幣（NT$）',
  packs: [
    { sku: 'studio-pack-1-twd', count: 1, price: 'NT$99', amountMinor: 99, label: '1 次加購' },
    { sku: 'studio-pack-3-twd', count: 3, price: 'NT$229', amountMinor: 229, label: '3 次加購' },
    { sku: 'studio-pack-5-twd', count: 5, price: 'NT$329', amountMinor: 329, label: '5 次加購' },
  ],
  packsInline: 'NT$99 / NT$229 / NT$329',
  cadPrice: 'NT$1,299',
  cadPriceFrom: 'NT$1,299 起',
  cadAmountMinor: 1299,
  cadCreditNote: '全額折抵最終新臺幣貨款',
  cadComplexityNote: '依結構複雜度由工作室審核確認最終起版費，全額折抵最終新臺幣貨款',
};

export function getStudioPricing(locale: StudioLocale): StudioMarketPricing {
  return locale === 'zh-TW' ? TAIWAN_PRICING : NORTH_AMERICA_PRICING;
}
