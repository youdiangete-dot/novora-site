import { getStudioPricing } from './pricing';

export type StudioPackSkuItem = {
  sku: string;
  currency: 'TWD' | 'USD';
  units: 1 | 3 | 5;
  amountMinor: number;
  amountTwd?: number;
  displayPrice: string;
  itemDesc: string;
};

const TW = getStudioPricing('zh-TW');
const EN = getStudioPricing('en');

export const STUDIO_PACK_CATALOG: readonly StudioPackSkuItem[] = [
  {
    sku: TW.packs[0].sku,
    currency: 'TWD',
    units: TW.packs[0].count,
    amountMinor: TW.packs[0].amountMinor * 100,
    amountTwd: TW.packs[0].amountMinor,
    displayPrice: TW.packs[0].price,
    itemDesc: 'NOVORA 手繪概念稿 1 次',
  },
  {
    sku: TW.packs[1].sku,
    currency: 'TWD',
    units: TW.packs[1].count,
    amountMinor: TW.packs[1].amountMinor * 100,
    amountTwd: TW.packs[1].amountMinor,
    displayPrice: TW.packs[1].price,
    itemDesc: 'NOVORA 手繪概念稿 3 次',
  },
  {
    sku: TW.packs[2].sku,
    currency: 'TWD',
    units: TW.packs[2].count,
    amountMinor: TW.packs[2].amountMinor * 100,
    amountTwd: TW.packs[2].amountMinor,
    displayPrice: TW.packs[2].price,
    itemDesc: 'NOVORA 手繪概念稿 5 次',
  },
  {
    sku: EN.packs[0].sku,
    currency: 'USD',
    units: EN.packs[0].count,
    amountMinor: EN.packs[0].amountMinor,
    displayPrice: EN.packs[0].price,
    itemDesc: 'NOVORA Hand Sketch 1 Pack',
  },
  {
    sku: EN.packs[1].sku,
    currency: 'USD',
    units: EN.packs[1].count,
    amountMinor: EN.packs[1].amountMinor,
    displayPrice: EN.packs[1].price,
    itemDesc: 'NOVORA Hand Sketch 3 Pack',
  },
  {
    sku: EN.packs[2].sku,
    currency: 'USD',
    units: EN.packs[2].count,
    amountMinor: EN.packs[2].amountMinor,
    displayPrice: EN.packs[2].price,
    itemDesc: 'NOVORA Hand Sketch 5 Pack',
  },
];

export function findStudioPackSku(sku: string): StudioPackSkuItem | null {
  return STUDIO_PACK_CATALOG.find((item) => item.sku === sku) ?? null;
}

export function isStudioPackCheckoutEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    env.NOVORA_STUDIO_PACK_CHECKOUT_ENABLED?.trim().toLowerCase() === 'true' &&
      env.NOVORA_MPG_MERCHANT?.trim() &&
      env.NOVORA_MPG_HASHKEY?.trim() &&
      env.NOVORA_MPG_HASHIV?.trim() &&
      env.NOVORA_MPG_SHOP_ORIGIN?.trim() &&
      env.NOVORA_MPG_CALLBACK_ORIGIN?.trim(),
  );
}

export function isStudioPackMemberAllowed(
  email: string,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const raw = env.NOVORA_STUDIO_PACK_ALLOWLIST_EMAILS?.trim();
  if (!raw) return true;
  const normalized = email.trim().toLowerCase();
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.length === 0 ? true : list.includes(normalized);
}
