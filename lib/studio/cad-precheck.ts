import { getStudioPricing } from './pricing';
import type { LocalizedDetailCard, SketchBriefForGuard } from './sketch-guardrails';
import type { StudioLocale } from './style-archetypes';

export type CadCategory = 'ring' | 'pendant' | 'bracelet' | 'earring' | 'custom';
export type CadMetalId =
  | '14k_yellow'
  | '18k_yellow'
  | '14k_white'
  | '18k_white'
  | '14k_rose'
  | '18k_rose'
  | 'pt950'
  | 's925';
export type CadFinishId = 'mirror' | 'satin' | 'matte' | 'hammered' | 'oxidized' | 'twotone';
export type CadStoneSource = 'lab_diamond' | 'natural_diamond' | 'sapphire' | 'emerald' | 'pearl';
export type CadStoneLogic = 'solitaire' | 'center_plus_accent' | 'continuous_line';
export type CadAccentStyle = 'shoulder_pave' | 'halo' | 'trilogy' | 'none';
export type CadLineRows = 'single' | 'double';
export type CadLineCoverage = 'full' | 'half';
export type CadCutId =
  | 'round'
  | 'oval'
  | 'princess'
  | 'marquise'
  | 'pear'
  | 'emerald'
  | 'radiant'
  | 'cushion'
  | 'custom_cut';
export type CadSettingId =
  | '4prong'
  | '6prong'
  | 'vprong'
  | 'bezel_full'
  | 'bezel_half'
  | 'channel'
  | 'pave'
  | 'hidden_halo';
export type CadPearlTypeId = 'akoya' | 'south_sea_gold' | 'tahitian' | 'freshwater';
export type CadPearlShapeId = 'round' | 'drop' | 'baroque' | 'button';
export type CadPearlMountId = 'peg_cup' | 'cradle' | 'bezel_collar' | 'full_drill';
export type CadBandId = 'flat' | 'dome' | 'comfort' | 'knife' | 'split';
export type CadBandWidth = '1.5-1.8mm' | '2.0-2.5mm' | '3.0-5.0mm' | '6.0-8.0mm' | '8.0mm+';
export type CadHeightId = 'low' | 'mid' | 'high';
export type CadRingStacking = 'solo' | 'flush';
export type CadPendantSize = '8mm' | '15mm' | '22mm+';
export type CadPendantOrient = 'vertical' | 'horizontal';
export type CadBailId = 'visible' | 'hidden' | 'fixed' | 'slide';
export type CadChainId = 'cable' | 'chopin' | 'box' | 'snake' | 'tennis';
export type CadChainThickness = '1.0mm' | '1.3mm' | '1.8mm+';
export type CadChainLen = '40+5cm' | '45cm' | '50+5cm' | '60cm';
export type CadBraceletStyle = 'tennis' | 'link' | 'bangle';
export type CadBangleShape = 'oval' | 'round';
export type CadClaspId =
  | 'hidden_box'
  | 'lobster'
  | 'spring_ring'
  | 'toggle'
  | 'slider'
  | 'hinge'
  | 'open_cuff'
  | 'none';
export type CadClaspStones = 'set' | 'plain' | 'none';
export type CadEarPair = 'matching' | 'asymmetric' | 'single';
export type CadEarBackId =
  | 'post_clutch'
  | 'disc_back'
  | 'screw_back'
  | 'hinged'
  | 'leverback'
  | 'clip'
  | 'external_sourced';
export type CadEarSize = '5-7mm' | '8-12mm' | '15-25mm' | '30mm+';
export type CadCustomBackId = 'brooch_pin' | 'lapel_clutch' | 'cufflink_t' | 'magnet';
export type CadEngravingMode = 'none' | 'custom' | 'brand';
export type CadEngravingFont = 'serif' | 'sans' | 'script';

export type CadDelegateKey =
  | 'metal'
  | 'finish'
  | 'stoneConfig'
  | 'cut'
  | 'stoneSize'
  | 'setting'
  | 'pearlShape'
  | 'pearlSize'
  | 'pearlMount'
  | 'ringSize'
  | 'band'
  | 'height'
  | 'pendantDims'
  | 'bail'
  | 'chain'
  | 'clasp'
  | 'wrist'
  | 'claspStones'
  | 'earConfig'
  | 'earBack'
  | 'customDims'
  | 'customBack'
  | 'engraving';

export type CadSlotKey = 'category' | CadDelegateKey;
export type CadConfirmSource = 'user' | 'sketch';

export type CadOptionItem<T extends string = string> = {
  id: T;
  img: string;
  zh: string;
  en: string;
  tipZh: string;
  tipEn: string;
};

export type CadMetalOption = {
  id: CadMetalId;
  zh: string;
  en: string;
  noteZh: string;
  noteEn: string;
  swatch: string;
};

export type CadPrecheckState = {
  locale: StudioLocale;
  category: CadCategory;
  metal: CadMetalId;
  finish: CadFinishId;
  hasStones: boolean;
  stoneSource: CadStoneSource;
  stoneLogic: CadStoneLogic;
  accentStyle: CadAccentStyle;
  lineRows: CadLineRows;
  lineCoverage: CadLineCoverage;
  cut: CadCutId;
  customCutName: string;
  stoneSizeMode: 'preset' | 'custom';
  stoneScaleIdx: number;
  customStoneCt: string;
  customStoneMm: string;
  setting: CadSettingId;
  pearlType: CadPearlTypeId;
  pearlShape: CadPearlShapeId;
  pearlMmIdx: number;
  pearlMount: CadPearlMountId;
  band: CadBandId;
  bandWidth: CadBandWidth;
  ringSizeIdx: number;
  height: CadHeightId;
  ringStacking: CadRingStacking;
  pendantSize: CadPendantSize;
  pendantOrient: CadPendantOrient;
  bail: CadBailId;
  chainIncluded: boolean;
  chain: CadChainId;
  chainThickness: CadChainThickness;
  chainLen: CadChainLen;
  customChainSpec: string;
  customChainLen: string;
  wristCm: number;
  wristFitAdd: number;
  bangleInnerMm: number;
  bangleShape: CadBangleShape;
  braceletStyle: CadBraceletStyle;
  clasp: CadClaspId;
  claspStones: CadClaspStones;
  earPair: CadEarPair;
  earBack: CadEarBackId;
  earSizeMm: CadEarSize;
  customDim: string;
  customBack: CadCustomBackId;
  engravingMode: CadEngravingMode;
  engravingText: string;
  engravingPos: string;
  engravingFont: CadEngravingFont;
  preservedSketchRequirements: string[];
  productionConcernNote: string;
  delegated: Partial<Record<CadDelegateKey, boolean>>;
  confirmedFields: Partial<Record<CadSlotKey, CadConfirmSource>>;
};

export type CadSpecRow = {
  slotKey: CadSlotKey;
  label: string;
  value: string;
  source?: CadConfirmSource;
};

export type CadConflictResolution = {
  id: string;
  title: string;
  impactTag: string;
  description: string;
  patch: Partial<CadPrecheckState> & { delegateKeys?: CadDelegateKey[] };
};

export type CadPrecheckIssues = {
  blocking: string[];
  advisories: string[];
  studioAutoNotes: string[];
  resolutions: CadConflictResolution[];
};

export type CadOriginalSketchContext = {
  storySummary?: string | null;
  visualElements?: string | null;
  detailNotesSummary?: string | null;
  conversationText?: string | null;
};

export type CadPrecheckSnapshot = {
  specVersion: 'cad_precheck_snapshot_v2';
  locale: StudioLocale;
  currency: 'TWD' | 'USD';
  cadFee: string;
  cadCreditNote: string;
  category: CadCategory;
  delegatedKeys: CadDelegateKey[];
  metalId: CadMetalId | null;
  metalPurity: '14K' | '18K' | 'PT950' | 'S925' | null;
  finish: CadFinishId | null;
  disallowedLowKaratBlocked: readonly ['9K', '10K'];
  hasStones: boolean | null;
  stoneSource: CadStoneSource | 'none' | null;
  stoneLogic: CadStoneLogic | null;
  accentStyle: CadAccentStyle | null;
  lineRows: CadLineRows | null;
  lineCoverage: CadLineCoverage | null;
  cut: CadCutId | null;
  customCutName: string | null;
  stoneCt: number | null;
  stoneMm: number | null;
  setting: CadSettingId | null;
  pearlType: CadPearlTypeId | null;
  pearlShape: CadPearlShapeId | null;
  pearlMm: number | null;
  pearlMount: CadPearlMountId | null;
  ringSizeHk: number | null;
  band: CadBandId | null;
  bandWidth: CadBandWidth | null;
  height: CadHeightId | null;
  ringStacking: CadRingStacking | null;
  pendantSize: CadPendantSize | null;
  pendantOrient: CadPendantOrient | null;
  bail: CadBailId | null;
  chainIncluded: boolean | null;
  chain: CadChainId | null;
  chainThickness: CadChainThickness | null;
  chainLen: CadChainLen | null;
  customChainSpec: string | null;
  customChainLen: string | null;
  braceletStyle: CadBraceletStyle | null;
  wristCm: number | null;
  wristFitAdd: number | null;
  bangleInnerMm: number | null;
  bangleShape: CadBangleShape | null;
  clasp: CadClaspId | null;
  claspStones: CadClaspStones | null;
  earPair: CadEarPair | null;
  earSizeMm: CadEarSize | null;
  earBack: CadEarBackId | null;
  customDim: string | null;
  customBack: CadCustomBackId | null;
  engravingMode: CadEngravingMode | null;
  engravingPos: string | null;
  engravingFont: CadEngravingFont | null;
  engravingText: string | null;
  preservedSketchRequirements: string[];
  confirmed: CadSpecRow[];
  delegated: CadSpecRow[];
  productionConcernNote: string | null;
};

export const CAD_ATELIER_BASE = '/novora/cad-atelier';
export const HAND_SCALE_BASE_URL = `${CAD_ATELIER_BASE}/hand_scale_base.webp`;

export const HAND_SCALE_META = {
  cxPct: 38.42,
  cyPct: 60.78,
  fingerWidthPct: 12.13,
  aspect: 1.1109,
} as const;

export const CUT_ASPECTS: Record<CadCutId, number> = {
  round: 1.031,
  oval: 1.357,
  princess: 1.031,
  marquise: 1.773,
  pear: 1.44,
  emerald: 1.35,
  radiant: 1.317,
  cushion: 1.074,
  custom_cut: 1.155,
};

export const CUT_WIDTH_FACTORS: Record<CadCutId, number> = {
  round: 1,
  princess: 0.94,
  cushion: 0.96,
  oval: 0.8,
  emerald: 0.78,
  radiant: 0.78,
  pear: 0.78,
  marquise: 0.62,
  custom_cut: 0.92,
};

export const PEARL_WIDTH_FACTORS: Record<CadPearlShapeId, number> = {
  round: 1,
  drop: 0.78,
  baroque: 0.9,
  button: 1.0,
};

export const CAD_HERO_PLATES: Record<CadCategory, string> = {
  ring: '/novora/sketchbook/plate-01-water-in-motion-ring.jpg',
  pendant: '/novora/sketchbook/plate-06-wolf-tooth-pendant.jpg',
  bracelet: '/novora/sketchbook/plate-08-pear-diamond-line-bracelet.jpg',
  earring: '/novora/sketchbook/plate-14-art-deco-drop-earrings.jpg',
  custom: '/novora/sketchbook/plate-12-modern-bold-geometric-pendant.jpg',
};

export const SPECIALTY_CUT_PRESETS: readonly { zh: string; en: string }[] = [
  { zh: '苯環切割（六角形）', en: 'Benzene / Hexagon Cut' },
  { zh: '風箏切割', en: 'Kite Cut' },
  { zh: '盾形切割', en: 'Shield Cut' },
  { zh: '阿斯切', en: 'Asscher Cut' },
  { zh: '長梯方', en: 'Baguette' },
  { zh: '心形切割', en: 'Heart Cut' },
];

export const BAND_WIDTH_OPTIONS: readonly CadBandWidth[] = [
  '1.5-1.8mm',
  '2.0-2.5mm',
  '3.0-5.0mm',
  '6.0-8.0mm',
  '8.0mm+',
];

export function getCadTileUrl(imgKey: string): string {
  const filename = imgKey === 'chain_tennis' ? 'clasp_hidden' : imgKey;
  return `${CAD_ATELIER_BASE}/${filename}.webp`;
}

export function getCutOverlayUrl(cut: CadCutId): string {
  if (cut === 'custom_cut') return `${CAD_ATELIER_BASE}/cut_emerald_ov.webp`;
  return `${CAD_ATELIER_BASE}/cut_${cut}_ov.webp`;
}

export function getPearlOverlayUrl(shape: CadPearlShapeId): string {
  return `${CAD_ATELIER_BASE}/pearl_${shape}_ov.webp`;
}

export const POINTED_OR_CUSTOM_CUTS: ReadonlySet<CadCutId> = new Set([
  'pear',
  'marquise',
  'princess',
  'custom_cut',
]);
export const BRACELET_CLASP_IDS: ReadonlySet<CadClaspId> = new Set([
  'hidden_box',
  'lobster',
  'spring_ring',
  'toggle',
  'slider',
]);
export const BANGLE_CLOSURE_IDS: ReadonlySet<CadClaspId> = new Set(['hinge', 'open_cuff', 'none']);
export const GOLD_WARM_METALS: ReadonlySet<CadMetalId> = new Set([
  '14k_yellow',
  '18k_yellow',
  '14k_rose',
  '18k_rose',
]);

export const CAD_CATEGORIES: readonly { id: CadCategory; zh: string; en: string }[] = [
  { id: 'ring', zh: '戒指', en: 'Ring' },
  { id: 'pendant', zh: '吊墜項鍊', en: 'Pendant' },
  { id: 'bracelet', zh: '手鍊手鐲', en: 'Bracelet' },
  { id: 'earring', zh: '耳飾', en: 'Earrings' },
  { id: 'custom', zh: '客製異形件', en: 'Custom' },
];

export const RING_SIZES = [
  { hk: 10, us: 5, eu: 49, mm: 15.7 },
  { hk: 11, us: 5.5, eu: 50.5, mm: 16.1 },
  { hk: 12, us: 6, eu: 52, mm: 16.5 },
  { hk: 13, us: 6.5, eu: 53, mm: 16.9 },
  { hk: 14, us: 7, eu: 54.5, mm: 17.3 },
  { hk: 15, us: 7.5, eu: 55.5, mm: 17.7 },
  { hk: 16, us: 8, eu: 57, mm: 18.1 },
  { hk: 17, us: 8.5, eu: 58, mm: 18.5 },
  { hk: 18, us: 9, eu: 59.5, mm: 18.9 },
  { hk: 20, us: 9.5, eu: 61, mm: 19.4 },
  { hk: 21, us: 10, eu: 62, mm: 19.8 },
] as const;

export const STONE_SCALES = [
  { ct: '0.10', mm: 3.0, zh: '精細排鑽', en: 'Fine melee' },
  { ct: '0.20', mm: 3.8, zh: '細緻排鑽／小單石', en: 'Petite solitaire / line' },
  { ct: '0.30', mm: 4.3, zh: '日常微光', en: 'Whisper sparkle' },
  { ct: '0.50', mm: 5.1, zh: '經典耐看', en: 'Quiet classic' },
  { ct: '0.70', mm: 5.7, zh: '優雅平衡', en: 'Graceful balance' },
  { ct: '1.00', mm: 6.5, zh: '主石黃金比', en: 'Atelier signature' },
  { ct: '1.50', mm: 7.3, zh: '醒目焦點', en: 'Luminous statement' },
  { ct: '2.00', mm: 8.1, zh: '奢華視覺', en: 'Grand solitaire' },
  { ct: '3.00', mm: 9.3, zh: '典藏焦點', en: 'Collector solitaire' },
  { ct: '5.00', mm: 11.1, zh: '高珠氣場', en: 'High-jewelry statement' },
  { ct: '10.00', mm: 14.0, zh: '殿堂級主石', en: 'Grand collector piece' },
] as const;

export const PEARL_TYPES: readonly { id: CadPearlTypeId; zh: string; en: string }[] = [
  { id: 'akoya', zh: 'Akoya 溫潤白', en: 'Akoya White' },
  { id: 'south_sea_gold', zh: '南洋濃金', en: 'Golden South Sea' },
  { id: 'tahitian', zh: '大溪地孔雀綠黑', en: 'Tahitian Dark' },
  { id: 'freshwater', zh: '淡水柔和粉紫', en: 'Freshwater Blush' },
];

export const PEARL_SHAPES: readonly CadOptionItem<CadPearlShapeId>[] = [
  { id: 'round', img: 'pearl_round', zh: '正圓珠', en: 'Round Pearl', tipZh: '飽滿圓潤 · 經典百搭', tipEn: 'Classic symmetrical sphere' },
  { id: 'drop', img: 'pearl_drop', zh: '水滴珠', en: 'Drop / Teardrop', tipZh: '垂墜靈動 · 顯頸修長', tipEn: 'Graceful elongated drape' },
  { id: 'baroque', img: 'pearl_baroque', zh: '巴洛克異形珠', en: 'Baroque Organic', tipZh: '獨一無二 · 雕塑光感', tipEn: 'One-of-a-kind organic luster' },
  { id: 'button', img: 'pearl_button', zh: '鈕扣扁圓珠', en: 'Button Dome', tipZh: '貼合皮膚 · 適合耳釘', tipEn: 'Low seated profile for studs' },
];

export const PEARL_SCALES = [
  { mm: 6.5, zh: '細緻日常', en: 'Delicate everyday' },
  { mm: 8.0, zh: '經典優雅', en: 'Classic poise' },
  { mm: 9.5, zh: '存在感焦點', en: 'Graceful presence' },
  { mm: 11.0, zh: '大氣南洋感', en: 'Statement South Sea' },
  { mm: 13.0, zh: '收藏級焦點', en: 'Collector centerpiece' },
] as const;

export const PEARL_MOUNTS: readonly CadOptionItem<CadPearlMountId>[] = [
  { id: 'peg_cup', img: 'pmount_peg', zh: '珠針托盤（半孔）', en: 'Peg & Saucer Cup', tipZh: '最經典穩固 · 隱蔽貼合', tipEn: 'Classic half-drilled pin' },
  { id: 'cradle', img: 'pmount_cradle', zh: '輕盈爪托環抱', en: '4-Prong Cradle', tipZh: '無須深孔 · 視覺輕透', tipEn: 'Delicate open cradle prongs' },
  { id: 'bezel_collar', img: 'pmount_bezel', zh: '金邊半包托', en: 'Partial Bezel Rim', tipZh: '現代雕塑 · 保護珠腰', tipEn: 'Architectural equatorial rim' },
  { id: 'full_drill', img: 'pmount_drill', zh: '通孔貫穿滑動', en: 'Pass-Through Chain', tipZh: '無托極簡 · 自由滑動', tipEn: 'Floating full-drilled pearl' },
];

export const METALS: readonly CadMetalOption[] = [
  { id: '14k_yellow', zh: '14K 黃金', en: '14K Yellow Gold', noteZh: '日常耐磨 · 暖金溫潤', noteEn: 'Durable warm everyday gold', swatch: 'linear-gradient(135deg,#f0da9f,#c9a252)' },
  { id: '18k_yellow', zh: '18K 黃金', en: '18K Yellow Gold', noteZh: '含金量高 · 色澤醇厚', noteEn: 'Richer 75% pure gold glow', swatch: 'linear-gradient(135deg,#f2d384,#bf8f32)' },
  { id: '14k_white', zh: '14K 白金', en: '14K White Gold', noteZh: '冷冽俐落 · 耐刮易護', noteEn: 'Crisp modern bright white', swatch: 'linear-gradient(135deg,#f3f4f5,#c9cccf)' },
  { id: '18k_white', zh: '18K 白金', en: '18K White Gold', noteZh: '高珠常用 · 冷白基底', noteEn: 'Fine atelier white gold', swatch: 'linear-gradient(135deg,#f8f9fa,#cfd3d6)' },
  { id: '14k_rose', zh: '14K 玫瑰金', en: '14K Rose Gold', noteZh: '日常耐磨 · 柔和粉金', noteEn: 'Durable soft blush gold', swatch: 'linear-gradient(135deg,#f3d4c4,#cf957e)' },
  { id: '18k_rose', zh: '18K 玫瑰金', en: '18K Rose Gold', noteZh: '柔和襯膚 · 復古浪漫', noteEn: 'Soft blush romantic hue', swatch: 'linear-gradient(135deg,#f0cbb8,#c78c74)' },
  { id: 'pt950', zh: 'PT950 鉑金', en: 'PT950 Platinum', noteZh: '天然純白 · 永不褪色', noteEn: 'Naturally white heirloom', swatch: 'linear-gradient(135deg,#e5e7ea,#b0b5ba)' },
  { id: 's925', zh: 'S925 純銀', en: 'S925 Sterling Silver', noteZh: '適合重工雕花暗銀', noteEn: 'Carved & oxidized silver', swatch: 'linear-gradient(135deg,#d9dbde,#95989c)' },
];

export const FINISHES: readonly CadOptionItem<CadFinishId>[] = [
  { id: 'mirror', img: 'fin_mirror', zh: '鏡面拋光', en: 'Mirror Polish', tipZh: '最亮眼 · 清澈反光', tipEn: 'Brightest liquid sheen' },
  { id: 'satin', img: 'fin_satin', zh: '絲綢拉絲', en: 'Satin Brushed', tipZh: '柔細絲紋 · 不顯刮痕', tipEn: 'Soft directional silk sheen' },
  { id: 'matte', img: 'fin_matte', zh: '細膩磨砂', en: 'Matte Frosted', tipZh: '溫潤霧面 · 靜奢氣息', tipEn: 'Velvety quiet texture' },
  { id: 'hammered', img: 'fin_hammered', zh: '手工錘紋', en: 'Hand-Hammered', tipZh: '粼粼波光 · 手作肌理', tipEn: 'Artisan faceted light' },
  { id: 'oxidized', img: 'fin_oxidized', zh: '做舊暗銀／黑銠', en: 'Oxidized / Black Rhodium', tipZh: '立體雕影 · 哥德廢土', tipEn: 'Deep vintage relief contrast' },
  { id: 'twotone', img: 'fin_twotone', zh: '雙色拼接', en: 'Two-Tone Atelier', tipZh: '冷白與暖金層次對比', tipEn: 'White center, warm gold rims' },
];

export const CUTS: readonly CadOptionItem<CadCutId>[] = [
  { id: 'round', img: 'cut_round', zh: '圓形明亮', en: 'Round Brilliant', tipZh: '火彩最強 · 恆久經典', tipEn: 'Maximum fire & timeless' },
  { id: 'oval', img: 'cut_oval', zh: '橢圓形', en: 'Oval', tipZh: '顯指修長 · 視覺顯大', tipEn: 'Elongates & looks larger' },
  { id: 'princess', img: 'cut_princess', zh: '公主方', en: 'Princess Square', tipZh: '俐落幾何 · 現代感強', tipEn: 'Crisp modern geometry' },
  { id: 'marquise', img: 'cut_marquise', zh: '馬眼形', en: 'Marquise', tipZh: '修長優雅 · 面積最顯大', tipEn: 'Sleek dramatic length' },
  { id: 'pear', img: 'cut_pear', zh: '水滴形', en: 'Pear / Teardrop', tipZh: '柔美靈動 · 線條流暢', tipEn: 'Romantic graceful taper' },
  { id: 'emerald', img: 'cut_emerald', zh: '祖母綠切', en: 'Emerald Step', tipZh: '階梯冰感 · 高級冷靜', tipEn: 'Hall-of-mirrors poise' },
  { id: 'radiant', img: 'cut_radiant', zh: '雷迪恩切', en: 'Radiant', tipZh: '方中帶閃 · 不怕撞角', tipEn: 'Cropped corners, bright fire' },
  { id: 'cushion', img: 'cut_cushion', zh: '枕形', en: 'Cushion', tipZh: '圓潤復古 · 溫柔澎感', tipEn: 'Soft pillowy vintage glow' },
  { id: 'custom_cut', img: 'cut_custom', zh: '特殊／苯環切割', en: 'Specialty / Benzene Cut', tipZh: '苯環六角・風箏・盾形・自訂', tipEn: 'Hexagon, kite, shield or bespoke' },
];

export const SETTINGS: readonly CadOptionItem<CadSettingId>[] = [
  { id: '4prong', img: 'set_4prong', zh: '經典四爪', en: '4-Prong Basket', tipZh: '進光最多 · 輕盈通透', tipEn: 'Airy open gallery light' },
  { id: '6prong', img: 'set_6prong', zh: '經典六爪', en: '6-Prong Crown', tipZh: '圓潤皇冠 · 最為穩固', tipEn: 'Classic secure round crown' },
  { id: 'vprong', img: 'set_vprong', zh: 'V 爪護尖', en: 'V-Prong / Claw', tipZh: '限尖角／特殊切割', tipEn: 'Pointed & specialty cuts' },
  { id: 'bezel_full', img: 'set_bezel_full', zh: '全包鑲', en: 'Full Bezel', tipZh: '最為穩固 · 絕不勾毛衣', tipEn: 'Zero snag, sleek security' },
  { id: 'bezel_half', img: 'set_bezel_half', zh: '半包鑲', en: 'Half Bezel', tipZh: '現代留白 · 側面通透', tipEn: 'Open sides, clean frame' },
  { id: 'channel', img: 'set_channel', zh: '軌道夾鑲', en: 'Channel Set', tipZh: '邊緣平整 · 排鑽俐落', tipEn: 'Flush smooth stone ribbon' },
  { id: 'pave', img: 'set_pave', zh: '微釘密鑲', en: 'Micro-Pavé', tipZh: '限 ≤ 0.20 ct（≤ 3.8 mm）', tipEn: 'Max 0.20 ct (≤ 3.8 mm)' },
  { id: 'hidden_halo', img: 'set_hidden_halo', zh: '隱藏光環', en: 'Hidden Halo', tipZh: '戒指專屬 · 側面碎鑽', tipEn: 'Ring gallery sparkle' },
];

export const BANDS: readonly CadOptionItem<CadBandId>[] = [
  { id: 'flat', img: 'band_flat', zh: '平直現代', en: 'Flat Modern', tipZh: '建築感俐落切邊', tipEn: 'Crisp squared architectural edge' },
  { id: 'dome', img: 'band_dome', zh: '柔和弧面', en: 'Soft Dome', tipZh: '溫潤貼合 · 百搭經典', tipEn: 'Gentle rounded classic curve' },
  { id: 'comfort', img: 'band_comfort', zh: '舒適內弧', en: 'Comfort Fit', tipZh: '內壁圓滑 · 久戴不勒手', tipEn: 'Domed interior, effortless slide' },
  { id: 'knife', img: 'band_knife', zh: '鋒利刀鋒', en: 'Knife Edge', tipZh: '精緻中脊 · 更顯纖細', tipEn: 'Refined center ridge slims band' },
  { id: 'split', img: 'band_split', zh: '分叉碎鑽臂', en: 'Split Pavé Shank', tipZh: '優雅包覆主石顯存在感', tipEn: 'Forked luminous shoulders' },
];

export const HEIGHTS: readonly CadOptionItem<CadHeightId>[] = [
  { id: 'low', img: 'ht_low', zh: '貼指低托', en: 'Low Flush', tipZh: '不易磕碰 · 日常最安心', tipEn: 'Low profile, everyday ease' },
  { id: 'mid', img: 'ht_mid', zh: '平衡中托', en: 'Medium Balanced', tipZh: '立體通透與舒適兼具', tipEn: 'Balanced height & light' },
  { id: 'high', img: 'ht_high', zh: '皇冠高托', en: 'High Cathedral', tipZh: '可無縫疊戴直臂婚戒', tipEn: 'Stacks flush beside bands' },
];

export const BAILS: readonly CadOptionItem<CadBailId>[] = [
  { id: 'visible', img: 'bail_visible', zh: '外露瓜子扣', en: 'Classic Bail', tipZh: '方便換鏈 · 靈動垂掛', tipEn: 'Easy chain swap, graceful swing' },
  { id: 'hidden', img: 'bail_hidden', zh: '隱藏背面孔', en: 'Hidden Rear Bail', tipZh: '正面純淨只見寶石墜飾', tipEn: 'Pure floating front silhouette' },
  { id: 'fixed', img: 'bail_fixed', zh: '固定雙側連', en: 'Fixed Dual-Link', tipZh: '居鎖骨正中 · 絕不翻轉', tipEn: 'Stays upright and centered' },
  { id: 'slide', img: 'bail_slide', zh: '滑動穿鏈', en: 'Sliding Bezel', tipZh: '隨動作自然滑動貼合', tipEn: 'Fluid natural collarbone drape' },
];

export const CHAINS: readonly CadOptionItem<CadChainId>[] = [
  { id: 'cable', img: 'chain_cable', zh: 'O 字鏈', en: 'Cable Link', tipZh: '最經典透亮 · 百搭', tipEn: 'Open airy everyday links' },
  { id: 'chopin', img: 'chain_chopin', zh: '肖邦鏈', en: 'Chopin / Rolo', tipZh: '圓潤結實 · 襯重墜飾', tipEn: 'Substantial rounded links' },
  { id: 'box', img: 'chain_box', zh: '盒子鏈', en: 'Venetian Box', tipZh: '現代幾何 · 不易打結', tipEn: 'Crisp tangle-resistant cubes' },
  { id: 'snake', img: 'chain_snake', zh: '蛇骨鏈', en: 'Liquid Snake', tipZh: '絲滑服貼 · 自帶光澤', tipEn: 'Fluid ribbon shimmer' },
  { id: 'tennis', img: 'chain_tennis', zh: '滿鑽網球鏈', en: 'Tennis Line', tipZh: '連續排鑽 · 華麗焦點', tipEn: 'Continuous uniform diamonds' },
];

export const CLASPS: readonly CadOptionItem<CadClaspId>[] = [
  { id: 'hidden_box', img: 'clasp_hidden', zh: '隱藏盒扣＋保險', en: 'Hidden Box + Safety', tipZh: '8 字安全扣 · 網球首選', tipEn: 'Seamless figure-8 safety latch' },
  { id: 'lobster', img: 'clasp_lobster', zh: '龍蝦扣', en: 'Lobster Clasp', tipZh: '單手好扣 · 耐用穩固', tipEn: 'Reliable everyday closure' },
  { id: 'spring_ring', img: 'clasp_spring', zh: '彈簧扣', en: 'Spring Ring', tipZh: '輕巧精緻 · 纖細鏈款', tipEn: 'Delicate low-profile ring' },
  { id: 'toggle', img: 'clasp_toggle', zh: 'T 字扣', en: 'Toggle T-Bar', tipZh: '復古造型 · 扣環即亮點', tipEn: 'Ornamental front clasp' },
  { id: 'slider', img: 'clasp_slider', zh: '抽拉調節扣', en: 'Bolo Slider', tipZh: '免量手圍 · 自由伸縮', tipEn: 'Smooth adjustable fit' },
  { id: 'hinge', img: 'clasp_hinge', zh: '手鐲彈簧鉸鏈', en: 'Hinged Bangle', tipZh: '橢圓貼腕 · 單手開合', tipEn: 'Discreet side hinge snap' },
  { id: 'open_cuff', img: 'clasp_cuff', zh: '半開口 C 形鐲', en: 'Open C-Cuff', tipZh: '免扣穿戴 · 雕塑線條', tipEn: 'Sculptural slip-on gap' },
  { id: 'none', img: 'clasp_none', zh: '無扣件（閉口圈）', en: 'Closed Bangle', tipZh: '完整無縫 · 限推入式手鐲', tipEn: 'Seamless solid bangle only' },
];

export const EAR_BACKS: readonly CadOptionItem<CadEarBackId>[] = [
  { id: 'post_clutch', img: 'ear_butterfly', zh: '直針＋蝴蝶耳迫', en: 'Butterfly Clutch', tipZh: '穿脫最快 · 日常經典', tipEn: 'Classic quick everyday back' },
  { id: 'disc_back', img: 'ear_disc', zh: '飛碟防垂耳迫', en: 'La Poussette Disc', tipZh: '托穩耳垂 · 重耳飾防垂', tipEn: 'Wide stabilizing comfort disc' },
  { id: 'screw_back', img: 'ear_screw', zh: '螺絲防掉耳迫', en: 'Threaded Screw Back', tipZh: '高價值鑽飾 · 最防遺失', tipEn: 'Ultra-secure threaded lock' },
  { id: 'hinged', img: 'ear_huggie', zh: '貼耳彈簧扣', en: 'Hinged Huggie', tipZh: '免耳迫 · 睡覺不扎耳後', tipEn: 'Integrated click-in closure' },
  { id: 'leverback', img: 'ear_leverback', zh: '槓桿防掉耳鉤', en: 'French Leverback', tipZh: '垂墜優雅 · 自動閉合', tipEn: 'Graceful locking drop hook' },
  { id: 'clip', img: 'ear_clip', zh: '無耳洞耳夾', en: 'Clip-On (No Pierce)', tipZh: '免穿耳洞 · 舒適襯墊', tipEn: 'Cushioned non-pierced fit' },
  { id: 'external_sourced', img: 'ear_external', zh: '外採／客供耳迫', en: 'Externally Sourced Back', tipZh: '指定外採款或客供耳迫', tipEn: 'Sourced specialty or client-supplied' },
];

export const CUSTOM_BACKS: readonly CadOptionItem<CadCustomBackId>[] = [
  { id: 'brooch_pin', img: 'back_pin', zh: '安全旋轉別針', en: 'Safety Brooch Pin', tipZh: '胸針／帽飾穩固防脫', tipEn: 'Rotating safety C-catch' },
  { id: 'lapel_clutch', img: 'back_lapel', zh: '領針蝴蝶扣', en: 'Lapel Tack Clutch', tipZh: '西裝領針／細緻徽章', tipEn: 'Neat flat tack backing' },
  { id: 'cufflink_t', img: 'back_cufflink', zh: '袖口 T 字活桿', en: 'Cufflink Whaleback', tipZh: '襯衫袖口經典翻轉', tipEn: 'Classic swivel T-bar' },
  { id: 'magnet', img: 'back_magnet', zh: '雙磁吸背扣', en: 'Twin Magnetic Clasp', tipZh: '不傷絲綢針織面料', tipEn: 'Zero pinholes on fine fabric' },
];

const VALID_CATEGORIES: ReadonlySet<string> = new Set(['ring', 'pendant', 'bracelet', 'earring', 'custom']);
const VALID_PURITIES: ReadonlySet<string> = new Set(['14K', '18K', 'PT950', 'S925']);
const VALID_DELEGATE_KEYS: ReadonlySet<string> = new Set([
  'metal',
  'finish',
  'stoneConfig',
  'cut',
  'stoneSize',
  'setting',
  'pearlShape',
  'pearlSize',
  'pearlMount',
  'ringSize',
  'band',
  'height',
  'pendantDims',
  'bail',
  'chain',
  'clasp',
  'wrist',
  'claspStones',
  'earConfig',
  'earBack',
  'customDims',
  'customBack',
  'engraving',
]);
const RECEIPT_PATTERN = /^CAD-[A-Z0-9]{8}$/;

const BAND_MAX_MM: Record<CadBandWidth, number> = {
  '1.5-1.8mm': 1.8,
  '2.0-2.5mm': 2.5,
  '3.0-5.0mm': 5.0,
  '6.0-8.0mm': 8.0,
  '8.0mm+': 16.0,
};

const t = (locale: StudioLocale, zh: string, en: string) => (locale === 'zh-TW' ? zh : en);

function normalizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 120);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= 16) break;
  }
  return out;
}

export function resolveActiveStoneMetrics(
  state: Pick<
    CadPrecheckState,
    'stoneSizeMode' | 'stoneScaleIdx' | 'customStoneCt' | 'customStoneMm'
  >,
): { ct: number | null; mm: number | null; valid: boolean } {
  if (state.stoneSizeMode === 'preset') {
    const preset = STONE_SCALES[state.stoneScaleIdx] ?? STONE_SCALES[5];
    return { ct: Number(preset.ct), mm: preset.mm, valid: true };
  }
  const rawCt = state.customStoneCt.trim();
  const rawMm = state.customStoneMm.trim();
  const parsedCt = rawCt === '' ? NaN : Number(rawCt);
  const parsedMm = rawMm === '' ? NaN : Number(rawMm);

  const hasCt = Number.isFinite(parsedCt) && parsedCt > 0;
  const hasMm = Number.isFinite(parsedMm) && parsedMm > 0;
  if (!hasCt && !hasMm) return { ct: null, mm: null, valid: false };

  const ct = hasCt ? Math.round(parsedCt * 100) / 100 : null;
  const mm = hasMm
    ? Math.round(parsedMm * 10) / 10
    : Math.round(6.5 * Math.cbrt(parsedCt) * 10) / 10;

  if (ct !== null && (ct < 0.05 || ct > 20.0)) return { ct, mm, valid: false };
  if (mm < 1.0 || mm > 25.0) return { ct, mm, valid: false };
  return { ct, mm, valid: true };
}

export function getAllowedSettings(
  state: Pick<CadPrecheckState, 'stoneLogic' | 'category' | 'cut'>,
): CadOptionItem<CadSettingId>[] {
  if (state.stoneLogic === 'continuous_line') {
    return SETTINGS.filter((s) =>
      (['4prong', 'bezel_full', 'channel', 'pave'] as const).includes(
        s.id as '4prong' | 'bezel_full' | 'channel' | 'pave',
      ),
    );
  }
  return SETTINGS.filter((s) => {
    if (s.id === 'channel' || s.id === 'pave') return false;
    if (s.id === 'hidden_halo' && state.category !== 'ring') return false;
    if (s.id === 'vprong' && !POINTED_OR_CUSTOM_CUTS.has(state.cut)) return false;
    return true;
  });
}

export function getAllowedPearlMounts(
  state: Pick<CadPrecheckState, 'category'>,
): CadOptionItem<CadPearlMountId>[] {
  if (state.category === 'ring' || state.category === 'earring') {
    return PEARL_MOUNTS.filter((m) => m.id !== 'full_drill');
  }
  return [...PEARL_MOUNTS];
}

export function getAllowedClasps(
  state: Pick<CadPrecheckState, 'category' | 'braceletStyle'>,
): CadOptionItem<CadClaspId>[] {
  if (state.category === 'bracelet' && state.braceletStyle === 'bangle') {
    return CLASPS.filter((c) => BANGLE_CLOSURE_IDS.has(c.id));
  }
  return CLASPS.filter((c) => BRACELET_CLASP_IDS.has(c.id));
}

export function getEngravingPosOptions(
  category: CadCategory,
  locale: StudioLocale,
): Array<[string, string]> {
  if (category === 'ring') {
    return [
      ['inner', t(locale, '戒圈內壁', 'Inner band')],
      ['outer', t(locale, '戒臂外側（僅光面）', 'Outer band (smooth)')],
    ];
  }
  if (category === 'pendant') {
    return [
      ['back', t(locale, '吊墜背面', 'Pendant back')],
      ['bail_tag', t(locale, '尾鏈小牌', 'Chain tag')],
    ];
  }
  if (category === 'bracelet') {
    return [
      ['clasp_back', t(locale, '扣頭背面（180° 翻面）', 'Clasp underside')],
      ['inner', t(locale, '手鐲內圈', 'Inner bangle wall')],
    ];
  }
  if (category === 'earring') {
    return [['back', t(locale, '耳背／主體背面', 'Rear body / disc')]];
  }
  return [['back', t(locale, '背面平滑處', 'Flat rear surface')]];
}

const STONE_CHILD_KEYS: readonly CadDelegateKey[] = [
  'cut',
  'stoneSize',
  'setting',
  'pearlShape',
  'pearlSize',
  'pearlMount',
];

export function getRequiredSlotKeys(
  state: Pick<
    CadPrecheckState,
    'category' | 'hasStones' | 'stoneSource' | 'chainIncluded' | 'braceletStyle' | 'delegated'
  > & {
    confirmedFields?: Partial<Record<CadSlotKey, CadConfirmSource>>;
    preservedStoneChildren?: CadDelegateKey[];
  },
): CadSlotKey[] {
  const slots: CadSlotKey[] = ['category', 'metal', 'finish', 'stoneConfig'];
  if (!state.delegated.stoneConfig && state.hasStones) {
    if (state.stoneSource === 'pearl') {
      slots.push('pearlShape', 'pearlSize', 'pearlMount');
    } else {
      slots.push('cut', 'stoneSize', 'setting');
    }
  } else if (state.delegated.stoneConfig) {
    if (state.preservedStoneChildren?.length) {
      for (const child of state.preservedStoneChildren) {
        if (!slots.includes(child)) slots.push(child);
      }
    } else if (state.confirmedFields) {
      for (const child of STONE_CHILD_KEYS) {
        if (state.confirmedFields[child] && !state.delegated[child] && !slots.includes(child)) {
          slots.push(child);
        }
      }
    }
  }
  if (state.category === 'ring') {
    slots.push('ringSize', 'band');
    if (state.hasStones || state.delegated.stoneConfig) {
      slots.push('height');
    }
  } else if (state.category === 'pendant') {
    slots.push('pendantDims', 'bail');
    if (state.chainIncluded) {
      slots.push('chain', 'clasp');
    }
  } else if (state.category === 'bracelet') {
    slots.push('wrist', 'clasp');
    if (state.braceletStyle !== 'bangle') slots.push('claspStones');
  } else if (state.category === 'earring') {
    slots.push('earConfig', 'earBack');
  } else {
    slots.push('customDims', 'customBack');
  }
  slots.push('engraving');
  return slots;
}

export function sanitizeCadPrecheckState(input: CadPrecheckState): CadPrecheckState {
  const next: CadPrecheckState = {
    ...input,
    delegated: { ...input.delegated },
    confirmedFields: { ...input.confirmedFields },
    preservedSketchRequirements: normalizeStringList(input.preservedSketchRequirements),
  };
  if (next.setting === 'vprong' && !POINTED_OR_CUSTOM_CUTS.has(next.cut)) {
    next.setting = '4prong';
  }
  const allowedSettings = getAllowedSettings(next);
  if (!allowedSettings.some((s) => s.id === next.setting)) {
    next.setting = allowedSettings[0]?.id ?? '4prong';
  }
  const allowedPearlMounts = getAllowedPearlMounts(next);
  if (!allowedPearlMounts.some((m) => m.id === next.pearlMount)) {
    next.pearlMount = 'peg_cup';
  }
  if (next.category === 'bracelet') {
    if (next.braceletStyle === 'bangle') {
      if (!BANGLE_CLOSURE_IDS.has(next.clasp)) next.clasp = 'hinge';
      next.claspStones = 'none';
    } else {
      if (!BRACELET_CLASP_IDS.has(next.clasp)) {
        next.clasp = next.braceletStyle === 'tennis' ? 'hidden_box' : 'lobster';
      }
      if (next.claspStones === 'none') next.claspStones = 'set';
    }
  } else if (next.category === 'pendant') {
    if (!BRACELET_CLASP_IDS.has(next.clasp)) next.clasp = 'lobster';
  }
  const engOpts = getEngravingPosOptions(next.category, next.locale);
  if (!engOpts.some(([v]) => v === next.engravingPos)) {
    next.engravingPos = engOpts[0][0];
  }
  return next;
}

// One-click delegation of all remaining unconfirmed craft items — NEVER locks arbitrary defaults or erases confirmed child specs.
export function delegateAllPendingCraft(input: CadPrecheckState): CadPrecheckState {
  const next: CadPrecheckState = {
    ...input,
    delegated: { ...input.delegated },
    confirmedFields: { ...input.confirmedFields },
  };
  if (!next.confirmedFields.category) {
    next.confirmedFields.category = 'user';
  }
  const required = getRequiredSlotKeys(next);
  for (const key of required) {
    if (key === 'category') continue;
    if (next.confirmedFields[key]) continue;
    next.delegated[key] = true;
    if (key === 'stoneConfig') {
      for (const child of STONE_CHILD_KEYS) {
        if (!next.confirmedFields[child]) {
          delete next.delegated[child];
        } else {
          next.delegated[child] = false;
        }
      }
    }
  }
  // Ensure any child slots still unconfirmed if parent wasn't pending get swept too
  for (const key of getRequiredSlotKeys(next)) {
    if (key === 'category') continue;
    if (!next.confirmedFields[key] && !next.delegated[key]) {
      next.delegated[key] = true;
    }
  }
  return next;
}

// Test/internal helper to mark all displayed values explicitly confirmed (NOT exposed as a bulk default CTA in customer UI).
export function confirmAllDisplayedDefaults(input: CadPrecheckState): CadPrecheckState {
  const next: CadPrecheckState = {
    ...input,
    delegated: { ...input.delegated },
    confirmedFields: { ...input.confirmedFields },
  };
  for (const key of getRequiredSlotKeys(next)) {
    if (key !== 'category' && next.delegated[key]) continue;
    if (!next.confirmedFields[key]) {
      next.confirmedFields[key] = 'user';
    }
  }
  return next;
}

const REVISION_SPLIT_RE = /(?=(?:改為|改成|改用|換成|换成|調整為|调整为|改做|改刻|改選|改选|反而|instead\s+of|switch(?:ed)?\s+to|change(?:d)?\s+to))/i;
const NEGATION_BEFORE_RE = /(?:取消|不要|不用|去掉|移除|免去|不加|無需|无需|不想要|不做|改掉|不鑲|不镶|無|无|\bno\s+|\bwithout\s+|\bremove\s+|\bcancel\s+|\bdrop\s+)$/i;
const CRAFT_REQUIREMENT_CUE_RE = /外採|外采|客供|自備|自备|自帶|自带|齊平|齐平|平齊|平齐|底尖|配石|佈局|布局|十字架|六石|鑲鑽|镶钻|盒扣|鏈號|链号|型號|型号|三段|調節|调节|不頂|不顶|貼耳|贴耳|不勾|不勒|舒適|舒适|鏤空|镂空|實心|实心|掏空|壁厚|間距|间距|活節|活节|關節|关节|耳迫|耳堵|\b0\d{2,3}\b/i;

function isMatchNegated(clause: string, re: RegExp): boolean {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const scanner = new RegExp(re.source, flags);
  let m: RegExpExecArray | null;
  while ((m = scanner.exec(clause)) !== null) {
    const prefix = clause.slice(Math.max(0, m.index - 8), m.index);
    if (NEGATION_BEFORE_RE.test(prefix)) return true;
    if (m[0].length === 0) break;
  }
  return false;
}

function hasPositiveMatch(clause: string, re: RegExp): boolean {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const scanner = new RegExp(re.source, flags);
  let m: RegExpExecArray | null;
  while ((m = scanner.exec(clause)) !== null) {
    const prefix = clause.slice(Math.max(0, m.index - 8), m.index);
    if (!NEGATION_BEFORE_RE.test(prefix)) return true;
    if (m[0].length === 0) break;
  }
  return false;
}

function stripSupersededRevisionPrefix(rawClause: string): string {
  const c = rawClause.trim();
  const zhPivot = c.match(/(?:改為|改成|改用|換成|换成|調整為|调整为|改做|改刻|改選|改选)\s*(.+)$/);
  if (zhPivot && zhPivot[1].trim()) {
    return zhPivot[1].trim();
  }
  const zhBarePivot = c.match(/^.{0,18}?改(?!變|变|良|善|進|进|造|裝|装|款|版|寫|写|口|掉|動|动|刻|為|成|用|做|選|选)\s*(.+)$/);
  if (zhBarePivot && zhBarePivot[1].trim()) {
    return zhBarePivot[1].trim();
  }
  const enInstead = c.match(/^(.+?)\s+instead\s+of\s+.+$/i);
  if (enInstead && enInstead[1].trim()) {
    return enInstead[1].trim();
  }
  const enFromTo = c.match(/\b(?:switch(?:ed)?|change(?:d)?)\s+(?:from\s+.+?\s+)?to\s+(.+)$/i);
  if (enFromTo && enFromTo[1].trim()) {
    return enFromTo[1].trim();
  }
  return c;
}

function splitIntoClauses(source: string): string[] {
  const out: string[] = [];
  const sentences = source.split(/[\r\n。！？!?；;]+/);
  for (const sent of sentences) {
    const parts = sent.split(/[，,]+/);
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const pivotPieces = trimmed
        .replace(/^(?:原本|原先|之前|先前)[^改換换]{1,18}(?=(?:改|換|换))/, '')
        .split(REVISION_SPLIT_RE);
      for (const piece of pivotPieces) {
        const clean = piece.trim();
        if (clean) out.push(clean);
      }
    }
  }
  return out;
}

function extractOrderedClauses(
  brief: SketchBriefForGuard | null,
  detailNotes: LocalizedDetailCard | null,
): { clauses: string[]; verbatimClientClauses: string[] } {
  const detailText = [
    ...(detailNotes?.items ?? []).map((i) => `${i.label}: ${i.value}`),
    ...(detailNotes?.callouts ?? []),
  ].join('\n');
  // Chronological oldest -> newest so later revisions override older specs.
  const orderedSources = [
    detailText,
    brief?.title ?? '',
    brief?.visualPromptEn ?? '',
    brief?.visualElements ?? '',
    brief?.storySummary ?? '',
    brief?.conversationText ?? '',
  ];
  const clauses: string[] = [];
  for (const src of orderedSources) {
    if (!src.trim()) continue;
    clauses.push(...splitIntoClauses(src));
  }
  const verbatimClientClauses: string[] = [];
  for (const src of [brief?.storySummary ?? '', brief?.conversationText ?? '']) {
    if (!src.trim()) continue;
    for (const sent of src.split(/[\r\n。！？!?；;]+/)) {
      for (const part of sent.split(/[，,]+/)) {
        const cleaned = part.trim();
        if (cleaned.length >= 4 && cleaned.length <= 110) {
          verbatimClientClauses.push(cleaned);
        }
      }
    }
  }
  return { clauses, verbatimClientClauses };
}

export function createDefaultCadPrecheckState(opts?: {
  locale?: StudioLocale;
  brief?: SketchBriefForGuard | null;
  detailNotes?: LocalizedDetailCard | null;
  mode?: 'studio' | 'standalone';
}): CadPrecheckState {
  const locale: StudioLocale = opts?.locale === 'en' ? 'en' : 'zh-TW';
  const brief = opts?.brief ?? null;
  const detailNotes = opts?.detailNotes ?? null;
  const isStudioMode = opts?.mode === 'studio' || Boolean(brief);

  const { clauses: rawClauses, verbatimClientClauses } = extractOrderedClauses(brief, detailNotes);
  const activeClauses = rawClauses.map(stripSupersededRevisionPrefix).filter(Boolean);
  const detailText = [
    ...(detailNotes?.items ?? []).map((i) => `${i.label}: ${i.value}`),
    ...(detailNotes?.callouts ?? []),
  ].join(' ');
  const hay = [
    brief?.title,
    brief?.visualPromptEn,
    brief?.visualElements,
    brief?.storySummary,
    brief?.conversationText,
    detailText,
  ]
    .filter(Boolean)
    .join('\n');

  const confirmedFields: Partial<Record<CadSlotKey, CadConfirmSource>> = {};
  const preserved: string[] = [];
  const pushReq = (note: string) => {
    const clean = note.trim();
    if (clean && !preserved.includes(clean)) preserved.push(clean);
  };

  let category: CadCategory = 'ring';
  if (brief?.category && VALID_CATEGORIES.has(brief.category)) {
    category = brief.category;
    if (isStudioMode) confirmedFields.category = 'sketch';
  }

  // Strictly only 14K / 18K / PT950 / S925 (never 9K / 10K) — tone provides initial hint, clauses override chronologically.
  let metal: CadMetalId = '14k_yellow';
  if (brief?.tone === 'rose_gold') {
    metal = '18k_rose';
    if (isStudioMode) confirmedFields.metal = 'sketch';
  } else if (brief?.tone === 'cool_white') {
    metal = '14k_white';
    if (isStudioMode) confirmedFields.metal = 'sketch';
  }

  let finish: CadFinishId = 'mirror';
  let hasStones = true;
  let stoneSource: CadStoneSource = 'lab_diamond';
  let braceletStyle: CadBraceletStyle = 'tennis';
  let stoneLogic: CadStoneLogic = 'solitaire';
  let accentStyle: CadAccentStyle = 'shoulder_pave';
  let explicitStoneLogic = false;
  let lineRows: CadLineRows = 'single';
  let lineCoverage: CadLineCoverage = 'full';
  let cut: CadCutId = 'round';
  let customCutName = '';
  let stoneSizeMode: 'preset' | 'custom' = 'preset';
  let stoneScaleIdx = 5;
  let customStoneCt = '';
  let customStoneMm = '';
  let setting: CadSettingId = category === 'ring' ? 'hidden_halo' : '4prong';
  let explicitSetting = false;
  let pearlType: CadPearlTypeId = 'akoya';
  let pearlShape: CadPearlShapeId = 'round';
  let pearlMmIdx = 1;
  let pearlMount: CadPearlMountId = 'peg_cup';
  let ringSizeIdx = 2;
  let band: CadBandId = 'comfort';
  let bandWidth: CadBandWidth = '2.0-2.5mm';
  let explicitBandWidth = false;
  let height: CadHeightId = 'mid';
  let ringStacking: CadRingStacking = 'solo';
  let bail: CadBailId = 'hidden';
  let chainIncluded = true;
  let chain: CadChainId = 'cable';
  let chainLen: CadChainLen = '40+5cm';
  let customChainSpec = '';
  let customChainLen = '';
  let wristCm = 15.0;
  let wristFitAdd = 1.5;
  let bangleInnerMm = 56;
  let bangleShape: CadBangleShape = 'oval';
  let clasp: CadClaspId = category === 'bracelet' ? 'hidden_box' : 'lobster';
  let explicitClasp = false;
  let claspStones: CadClaspStones = 'set';
  let earBack: CadEarBackId = 'screw_back';
  let customDim = '32 × 22 mm';
  let customBack: CadCustomBackId = 'brooch_pin';
  let engravingMode: CadEngravingMode = 'none';
  let engravingText = '';
  let engravingPos = category === 'ring' ? 'inner' : 'back';

  const applyStoneCtValue = (parsedCt: number) => {
    if (!Number.isFinite(parsedCt) || parsedCt < 0.05 || parsedCt > 20) return;
    const presetIdx = STONE_SCALES.findIndex((p) => Math.abs(Number(p.ct) - parsedCt) < 0.005);
    if (presetIdx >= 0) {
      stoneScaleIdx = presetIdx;
      stoneSizeMode = 'preset';
      customStoneCt = '';
      customStoneMm = '';
    } else {
      stoneSizeMode = 'custom';
      customStoneCt = String(Math.round(parsedCt * 100) / 100);
      customStoneMm = String(Math.round(6.5 * Math.cbrt(parsedCt) * 10) / 10);
    }
    if (isStudioMode) confirmedFields.stoneSize = 'sketch';
  };

  for (let ci = 0; ci < activeClauses.length; ci += 1) {
    const clause = activeClauses[ci];
    const clauseRaw = rawClauses[ci] ?? clause;
    const cLow = clause.toLowerCase();
    const isPivotTail = /^(?:改為|改成|改用|換成|换成|調整為|调整为|改做|改刻|改選|改选|switch|change)/i.test(clauseRaw);
    const has14k = /\b14k\b/i.test(clause);
    const has18k = /\b18k\b/i.test(clause);

    // Metal (last mention wins)
    const hasYellowGold = hasPositiveMatch(clause, /黃金|黄金|yellow\s*gold/i);
    if (hasPositiveMatch(clause, /玫瑰金|rose\s*gold/i)) {
      metal = has14k && !has18k ? '14k_rose' : '18k_rose';
      if (isStudioMode) confirmedFields.metal = 'sketch';
    } else if (hasPositiveMatch(clause, /\bpt\s*950\b|鉑金|铂金|platinum/i)) {
      metal = 'pt950';
      if (isStudioMode) confirmedFields.metal = 'sketch';
    } else if (hasPositiveMatch(clause, /\bs?925\b|純銀|纯银|sterling\s*silver/i)) {
      metal = 's925';
      if (isStudioMode) confirmedFields.metal = 'sketch';
    } else if (hasPositiveMatch(clause, /白金|white\s*gold/i)) {
      metal = has18k ? '18k_white' : '14k_white';
      if (isStudioMode) confirmedFields.metal = 'sketch';
    } else if (hasYellowGold) {
      metal = has18k ? '18k_yellow' : '14k_yellow';
      if (isStudioMode) confirmedFields.metal = 'sketch';
    } else if (has14k || has18k) {
      if (has14k && !has18k && (metal === '18k_white' || metal === '18k_rose' || metal === '18k_yellow')) {
        metal = metal === '18k_white' ? '14k_white' : metal === '18k_rose' ? '14k_rose' : '14k_yellow';
      } else if (has18k && !has14k && (metal === '14k_white' || metal === '14k_rose' || metal === '14k_yellow')) {
        metal = metal === '14k_white' ? '18k_white' : metal === '14k_rose' ? '18k_rose' : '18k_yellow';
      } else {
        metal = has18k ? '18k_yellow' : '14k_yellow';
      }
      if (isStudioMode) confirmedFields.metal = 'sketch';
    }

    // Finish (last mention wins)
    if (hasPositiveMatch(clause, /暗銀|暗银|做舊|做旧|氧化|黑銠|黑铑|oxidiz|antique|gothic|廢土|废土/i)) {
      finish = 'oxidized';
      if (isStudioMode) confirmedFields.finish = 'sketch';
    } else if (hasPositiveMatch(clause, /拉絲|拉丝|satin|brushed/i)) {
      finish = 'satin';
      if (isStudioMode) confirmedFields.finish = 'sketch';
    } else if (hasPositiveMatch(clause, /磨砂|霧面|雾面|matte|frosted/i)) {
      finish = 'matte';
      if (isStudioMode) confirmedFields.finish = 'sketch';
    } else if (hasPositiveMatch(clause, /錘紋|锤纹|hammered/i)) {
      finish = 'hammered';
      if (isStudioMode) confirmedFields.finish = 'sketch';
    } else if (hasPositiveMatch(clause, /雙色|双色|two[\s-]*tone/i)) {
      finish = 'twotone';
      if (isStudioMode) confirmedFields.finish = 'sketch';
    } else if (hasPositiveMatch(clause, /鏡面|镜面|mirror\s*polish/i)) {
      finish = 'mirror';
      if (isStudioMode) confirmedFields.finish = 'sketch';
    }

    // Bracelet style
    if (/手鐲|手镯|bangle|cuff/i.test(clause)) {
      braceletStyle = 'bangle';
    } else if (/鍊條|鏈條|链条|link|motif|十字架|十字|藤蔓/i.test(clause)) {
      braceletStyle = 'link';
    } else if (/網球|网球|tennis/i.test(clause) && category === 'bracelet') {
      braceletStyle = 'tennis';
    }

    // Stone presence / plain band
    const clauseNoCut = clause.replace(
      /祖母綠切(?:割|工)?|祖母绿切(?:割|工)?|emerald[\s-]*(?:cut|step)/gi,
      ' ',
    );
    const clauseHasStoneCue = /鑽石|钻石|培育鑽|培育钻|天然鑽|天然钻|主石|排鑽|排钻|微鑲|微镶|藍寶石|蓝宝石|祖母綠|祖母绿|珍珠|akoya|南洋|大溪地|\bdiamonds?\b|\bsapphire\b|\bpearl\b|\d+(?:\.\d+)?\s*(?:ct|克拉)/i.test(clauseNoCut);
    const clauseHasAccentOrLineCue = /排鑽|排钻|排戒|滿鑽|满钻|滿鑲|满镶|滿圈|满圈|微鑲|微镶|配鑽|配钻|配石|副石|eternity|tennis|pav[eé]/i.test(clauseNoCut);
    const noCenterStoneCue = /無主石|无主石|不要主石|沒主石|没主石|沒有主石|没有主石|no\s*center\s*stone/i.test(clause);
    const explicitNoStones = /素金|無鑲石|无镶石|無鑽|无钻|無寶石|无宝石|不要寶石|不要宝石|不鑲石|不镶石|不鑲鑽|不镶钻|純金屬|纯金属|plain\s*metal|no\s*stones|no\s*gem(?:stone)?s?|all[\s-]*metal|solid\s*metal/i.test(clause);
    const isPlainBand =
      /素圈|素戒|光圈|素面(?:婚)?戒|plain\s*band/i.test(clause) && !clauseHasStoneCue;
    if (explicitNoStones || isPlainBand || (noCenterStoneCue && !clauseHasAccentOrLineCue && !/\d+(?:\.\d+)?\s*(?:ct|克拉)/i.test(clauseNoCut))) {
      hasStones = false;
      if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
    } else if (noCenterStoneCue && (clauseHasAccentOrLineCue || /\d+(?:\.\d+)?\s*(?:ct|克拉)/i.test(clauseNoCut))) {
      hasStones = true;
      stoneLogic = 'continuous_line';
      explicitStoneLogic = true;
      if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
    } else if (clauseHasStoneCue && !isMatchNegated(clause, /鑽石|钻石|主石|寶石|宝石|stones?/i)) {
      hasStones = true;
    }

    // Stone source (strip emerald-cut first)
    if (hasStones) {
      const mentionsDiamond = /鑽石|钻石|培育鑽|培育钻|天然鑽|天然钻|\bdiamonds?\b/i.test(clause);
      const explicitEmeraldGem = /祖母綠(?:主石|寶石|宝石|彩寶|彩宝)|emerald\s*(?:gem|stone|center)/i.test(clauseNoCut);
      if (hasPositiveMatch(clauseNoCut, /珍珠|akoya|南洋|大溪地|pearl/i)) {
        stoneSource = 'pearl';
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      } else if (hasPositiveMatch(clauseNoCut, /藍寶石|蓝宝石|sapphire/i)) {
        stoneSource = 'sapphire';
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      } else if (explicitEmeraldGem || (!mentionsDiamond && hasPositiveMatch(clauseNoCut, /祖母綠|祖母绿|\bemerald\b/i))) {
        stoneSource = 'emerald';
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      } else if (hasPositiveMatch(clauseNoCut, /天然鑽|天然钻|natural\s*diamond/i)) {
        stoneSource = 'natural_diamond';
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      } else if (hasPositiveMatch(clauseNoCut, /培育鑽|培育钻|lab[\s-]*grown|lab[\s-]*diamond|\bdiamonds?\b/i)) {
        stoneSource = 'lab_diamond';
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      }
    }

    // Negation handling for halo / accent stones BEFORE positive logic matches
    const haloNegated =
      /圍鑲|围镶|光環|光环|halo/i.test(clause) &&
      isMatchNegated(clause, /圍鑲|围镶|光環|光环|halo/i);
    const accentNegated =
      /配鑽|配钻|配石|副石|側石|侧石|accent|side\s*stone/i.test(clause) &&
      isMatchNegated(clause, /配鑽|配钻|配石|副石|側石|侧石|accent|side\s*stone/i);
    const hasSixStoneCross =
      /十字架?[^。\n]{0,8}[六6][石顆颗]|[六6][石顆颗][^。\n]{0,8}十字架?|six[\s-]*stone\s*cross/i.test(clause);
    const hasCrossAccent =
      /十字架?[^。\n]{0,10}配石|配石[^。\n]{0,10}十字架?|十字架.{0,8}副石/i.test(clause);
    const hasDelegatedAccentSize =
      /配石(?:尺寸|大小)?(?:委託|委托|交給|交给|請|请|由)設計師|配石由設計師|accent\s*size\s*(?:by|delegated)/i.test(clause);

    if (haloNegated) {
      accentStyle = 'none';
      if (stoneLogic === 'center_plus_accent' && !hasSixStoneCross && !hasCrossAccent) {
        stoneLogic = 'solitaire';
        explicitStoneLogic = true;
      }
      if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
    }
    if (accentNegated) {
      stoneLogic = 'solitaire';
      accentStyle = 'none';
      explicitStoneLogic = true;
      if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
    }

    if (hasStones && stoneSource !== 'pearl') {
      if (hasPositiveMatch(cLow, /網球|网球|排鑽|排钻|排戒|滿鑽|满钻|滿鑲|满镶|滿圈|满圈|全圈|半圈|雙排|双排|兩排|两排|eternity|tennis|continuous\s*line|double[\s-]*row|half[\s-]*(?:band|eternity)|full[\s-]*(?:band|eternity)/i)) {
        stoneLogic = 'continuous_line';
        explicitStoneLogic = true;
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      } else if (
        hasSixStoneCross ||
        hasCrossAccent ||
        (!haloNegated && hasPositiveMatch(cLow, /光環|光环|圍鑲|围镶|halo/i)) ||
        (!accentNegated && hasPositiveMatch(cLow, /配鑽|配钻|配石|三石|accent|trilogy|side\s*stone/i))
      ) {
        stoneLogic = 'center_plus_accent';
        explicitStoneLogic = true;
        if (!haloNegated && hasPositiveMatch(cLow, /光環|光环|圍鑲|围镶|halo/i)) {
          accentStyle = 'halo';
        } else if (hasPositiveMatch(cLow, /三石|trilogy/i)) {
          accentStyle = 'trilogy';
        } else {
          accentStyle = 'shoulder_pave';
        }
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      } else if (hasPositiveMatch(cLow, /單主石|单主石|單石|单石|solitaire/i)) {
        stoneLogic = 'solitaire';
        accentStyle = 'none';
        explicitStoneLogic = true;
        if (isStudioMode) confirmedFields.stoneConfig = 'sketch';
      }

      if (hasPositiveMatch(clause, /雙排|双排|兩排|两排|double[\s-]*row|two[\s-]*row/i)) {
        lineRows = 'double';
      } else if (hasPositiveMatch(clause, /單排|单排|single[\s-]*row/i)) {
        lineRows = 'single';
      }

      if (hasPositiveMatch(clause, /半圈|半鑲|半镶|half[\s-]*(?:band|eternity|circle)/i)) {
        lineCoverage = 'half';
      } else if (hasPositiveMatch(clause, /全圈|滿圈|满圈|full[\s-]*(?:band|eternity|circle)/i)) {
        lineCoverage = 'full';
      }
    }

    if (hasSixStoneCross) {
      pushReq(t(locale, '十字架六石佈局（請依原手稿排列）', 'Six-stone cross layout (follow approved sketch)'));
    }
    if (hasDelegatedAccentSize) {
      pushReq(t(locale, '配石尺寸委託 NOVORA 設計師配置', 'Accent stone dimensions delegated to NOVORA designer'));
    }

    // Cut (last non-negated mention wins)
    if (hasStones && stoneSource !== 'pearl') {
      if (hasPositiveMatch(clause, /苯環|苯环|六角|六邊形|六边形|benzene|hexagon/i)) {
        cut = 'custom_cut';
        customCutName = locale === 'zh-TW' ? '苯環切割（六角形）' : 'Benzene / Hexagon Cut';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /風箏切|风筝切|\bkite\s*cut\b/i)) {
        cut = 'custom_cut';
        customCutName = locale === 'zh-TW' ? '風箏切割' : 'Kite Cut';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /盾形切|盾形|\bshield\s*cut\b/i)) {
        cut = 'custom_cut';
        customCutName = locale === 'zh-TW' ? '盾形切割' : 'Shield Cut';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /祖母綠切|祖母绿切|emerald[\s-]*(?:cut|step)/i)) {
        cut = 'emerald';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /馬眼|马眼|marquise/i)) {
        cut = 'marquise';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /水滴|梨形|\bpear\b|teardrop/i)) {
        cut = 'pear';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /橢圓|椭圆|\boval\b/i)) {
        cut = 'oval';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /公主方|princess/i)) {
        cut = 'princess';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /雷迪恩|radiant/i)) {
        cut = 'radiant';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /枕形|cushion/i)) {
        cut = 'cushion';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      } else if (hasPositiveMatch(clause, /圓形明亮|圆形明亮|圓形|圆形|round\s*brilliant|\bround\b/i)) {
        cut = 'round';
        customCutName = '';
        if (isStudioMode) confirmedFields.cut = 'sketch';
      }
    }

    // Stone size (scan all ct/fen mentions; last non-negated mention wins)
    if (hasStones && stoneSource !== 'pearl') {
      const ctRe = /(\d+(?:\.\d+)?)\s*(?:ct|克拉|卡拉)/gi;
      let cm: RegExpExecArray | null;
      while ((cm = ctRe.exec(clause)) !== null) {
        const prefix = clause.slice(Math.max(0, cm.index - 8), cm.index);
        if (!NEGATION_BEFORE_RE.test(prefix)) {
          applyStoneCtValue(Number(cm[1]));
        }
      }
      const fenRe = /(\d+(?:\.\d+)?)\s*分/g;
      let fm: RegExpExecArray | null;
      while ((fm = fenRe.exec(clause)) !== null) {
        const prefix = clause.slice(Math.max(0, fm.index - 8), fm.index);
        if (!NEGATION_BEFORE_RE.test(prefix)) {
          applyStoneCtValue(Number(fm[1]) / 100);
        }
      }
    }

    // Setting (last non-negated mention wins)
    if (hasStones && stoneSource !== 'pearl') {
      if (hasPositiveMatch(clause, /微鑲|微镶|微釘|微钉|密鑲|密镶|pav[eé]/i)) {
        setting = 'pave';
        explicitSetting = true;
      } else if (hasPositiveMatch(clause, /軌道|轨道|夾鑲|夹镶|channel/i)) {
        setting = 'channel';
        explicitSetting = true;
      } else if (hasPositiveMatch(clause, /全包|包鑲|包镶|full\s*bezel/i)) {
        setting = 'bezel_full';
        explicitSetting = true;
      } else if (hasPositiveMatch(clause, /半包|half\s*bezel/i)) {
        setting = 'bezel_half';
        explicitSetting = true;
      } else if (hasPositiveMatch(clause, /v[\s-]*爪|v[\s-]*prong/i)) {
        setting = 'vprong';
        explicitSetting = true;
      } else if (hasPositiveMatch(clause, /[六6]\s*爪|6[\s-]*prong/i)) {
        setting = '6prong';
        explicitSetting = true;
      } else if (hasPositiveMatch(clause, /[四4]\s*爪|4[\s-]*prong/i)) {
        setting = '4prong';
        explicitSetting = true;
      } else if (hasPositiveMatch(clause, /隱藏光環|隐藏光环|hidden\s*halo/i)) {
        setting = 'hidden_halo';
        explicitSetting = true;
      }
      if (explicitSetting && isStudioMode && /微鑲|微镶|微釘|微钉|密鑲|密镶|pav[eé]|軌道|轨道|夾鑲|夹镶|channel|全包|包鑲|包镶|bezel|v[\s-]*爪|v[\s-]*prong|[六6]\s*爪|6[\s-]*prong|[四4]\s*爪|4[\s-]*prong|隱藏光環|隐藏光环|hidden\s*halo/i.test(clause)) {
        confirmedFields.setting = 'sketch';
      }
    }

    // Pearl attributes (last mention wins)
    if (hasStones && stoneSource === 'pearl') {
      if (hasPositiveMatch(clause, /南洋(?:濃|浓)?金|golden\s*south\s*sea/i)) {
        pearlType = 'south_sea_gold';
      } else if (hasPositiveMatch(clause, /大溪地|孔雀綠黑|孔雀绿黑|tahitian/i)) {
        pearlType = 'tahitian';
      } else if (hasPositiveMatch(clause, /淡水|freshwater/i)) {
        pearlType = 'freshwater';
      } else if (hasPositiveMatch(clause, /akoya/i)) {
        pearlType = 'akoya';
      }

      let matchedPearlShape = false;
      if (hasPositiveMatch(clause, /巴洛克|異形珠|异形珠|baroque/i)) {
        pearlShape = 'baroque';
        matchedPearlShape = true;
      } else if (hasPositiveMatch(clause, /水滴珠|淚滴珠|泪滴珠|drop\s*pearl|teardrop/i)) {
        pearlShape = 'drop';
        matchedPearlShape = true;
      } else if (hasPositiveMatch(clause, /鈕扣珠|钮扣珠|扁圓珠|扁圆珠|button\s*pearl/i)) {
        pearlShape = 'button';
        matchedPearlShape = true;
      } else if (hasPositiveMatch(clause, /正圓珠|正圆珠|round\s*pearl/i)) {
        pearlShape = 'round';
        matchedPearlShape = true;
      }
      if (matchedPearlShape && isStudioMode) confirmedFields.pearlShape = 'sketch';

      const preferredPearlMmMatch = clause.match(/(\d+(?:\.\d+)?)\s*mm\s*(?:珠徑|珠径|珍珠|直徑|直径)/i);
      const anyPearlMmMatches = [...clause.matchAll(/(\d+(?:\.\d+)?)\s*mm/gi)];
      const candidateMm = preferredPearlMmMatch
        ? Number(preferredPearlMmMatch[1])
        : anyPearlMmMatches
            .map((m) => Number(m[1]))
            .find((val) => Number.isFinite(val) && val >= 4 && val <= 20);
      if (typeof candidateMm === 'number' && Number.isFinite(candidateMm) && candidateMm >= 4 && candidateMm <= 20) {
        let bestIdx = 0;
        let bestDiff = Infinity;
        PEARL_SCALES.forEach((entry, idx) => {
          const diff = Math.abs(entry.mm - candidateMm);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestIdx = idx;
          }
        });
        pearlMmIdx = bestIdx;
        if (isStudioMode) confirmedFields.pearlSize = 'sketch';
      }

      let matchedPearlMount = false;
      if (hasPositiveMatch(clause, /通孔貫穿|通孔贯穿|貫穿滑動|贯穿滑动|full[\s-]*drill|pass[\s-]*through/i)) {
        pearlMount = 'full_drill';
        matchedPearlMount = true;
      } else if (hasPositiveMatch(clause, /珠針托盤|珠针托盘|半孔|peg\s*&?\s*cup/i)) {
        pearlMount = 'peg_cup';
        matchedPearlMount = true;
      } else if (hasPositiveMatch(clause, /爪托環抱|爪托环抱|cradle/i)) {
        pearlMount = 'cradle';
        matchedPearlMount = true;
      } else if (hasPositiveMatch(clause, /金邊半包|金边半包|partial\s*bezel|bezel\s*collar/i)) {
        pearlMount = 'bezel_collar';
        matchedPearlMount = true;
      }
      if (matchedPearlMount && isStudioMode) confirmedFields.pearlMount = 'sketch';
    }

    // Ring size (scan all HK/US/EU mentions; last mention wins)
    if (category === 'ring') {
      const sizeMatches = [...clause.matchAll(/(?:(港圍|港围|港碼|港码|香港圍|香港围|戒圍|戒围|\bHK\s*#?)|(\bUS\s*#?)|(\bEU\s*#?))\s*(\d+(?:\.\d+)?)/gi)];
      for (const sm of sizeMatches) {
        const key = sm[1] ? 'hk' : sm[2] ? 'us' : 'eu';
        const target = Number(sm[4]);
        if (Number.isFinite(target) && target > 0) {
          let bestIdx = 0;
          let bestDiff = Infinity;
          RING_SIZES.forEach((entry, idx) => {
            const diff = Math.abs(entry[key] - target);
            if (diff < bestDiff) {
              bestDiff = diff;
              bestIdx = idx;
            }
          });
          ringSizeIdx = bestIdx;
          if (isStudioMode) confirmedFields.ringSize = 'sketch';
        }
      }
    }

    // Ring band profile & comfort note
    if (/舒服|舒適|舒适|久戴不勒|comfort\s*fit/i.test(clause)) {
      band = 'comfort';
      if (isStudioMode && category === 'ring') confirmedFields.band = 'sketch';
      pushReq(t(locale, '佩戴優先：舒適貼合不勒手', 'Comfort priority: smooth ergonomic wear'));
    } else if (hasPositiveMatch(clause, /分叉|分臂|split\s*shank/i)) {
      band = 'split';
      if (isStudioMode && category === 'ring') confirmedFields.band = 'sketch';
    } else if (hasPositiveMatch(clause, /刀鋒|刀锋|knife\s*edge/i)) {
      band = 'knife';
      if (isStudioMode && category === 'ring') confirmedFields.band = 'sketch';
    } else if (hasPositiveMatch(clause, /平直現代|平直戒臂|flat\s*band/i)) {
      band = 'flat';
      if (isStudioMode && category === 'ring') confirmedFields.band = 'sketch';
    } else if (hasPositiveMatch(clause, /弧面戒臂|soft\s*dome/i)) {
      band = 'dome';
      if (isStudioMode && category === 'ring') confirmedFields.band = 'sketch';
    }

    const bwMatch = clause.match(
      /(\d+(?:\.\d+)?)\s*(?:[-–~到至]\s*(\d+(?:\.\d+)?))?\s*mm\s*(?:寬|宽|戒臂|band)/i,
    );
    if (bwMatch) {
      explicitBandWidth = true;
      const val = Number(bwMatch[2] ?? bwMatch[1]);
      if (val <= 1.8) bandWidth = '1.5-1.8mm';
      else if (val <= 2.5) bandWidth = '2.0-2.5mm';
      else if (val <= 5.0) bandWidth = '3.0-5.0mm';
      else if (val <= 8.0) bandWidth = '6.0-8.0mm';
      else bandWidth = '8.0mm+';
      if (isStudioMode && category === 'ring') confirmedFields.band = 'sketch';
    }

    // Ring height & stacking
    if (category === 'ring') {
      let matchedHeight = false;
      if (hasPositiveMatch(clause, /皇冠高托|高托|cathedral|high\s*crown/i)) {
        height = 'high';
        matchedHeight = true;
      } else if (hasPositiveMatch(clause, /貼指低托|低托|low\s*flush/i)) {
        height = 'low';
        matchedHeight = true;
      } else if (hasPositiveMatch(clause, /平衡中托|中托|medium\s*balanced/i)) {
        height = 'mid';
        matchedHeight = true;
      }
      if (hasPositiveMatch(clause, /無縫疊戴|无缝叠戴|疊戴婚戒|叠戴婚戒|flush\s*stack/i)) {
        ringStacking = 'flush';
        matchedHeight = true;
      }
      if (matchedHeight && isStudioMode) confirmedFields.height = 'sketch';
    }

    // Pendant bail & order-agnostic chain model code
    if (category === 'pendant') {
      let matchedBail = false;
      if (hasPositiveMatch(clause, /隱藏背面孔|隐藏背面孔|隱藏背孔|隐藏背孔|背面隱藏孔|背面隐藏孔|hidden\s*(?:rear\s*)?bail/i)) {
        bail = 'hidden';
        matchedBail = true;
      } else if (hasPositiveMatch(clause, /外露瓜子扣|瓜子扣|classic\s*bail/i)) {
        bail = 'visible';
        matchedBail = true;
      } else if (hasPositiveMatch(clause, /固定雙側連|固定双侧连|雙側固定|双侧固定|fixed\s*dual/i)) {
        bail = 'fixed';
        matchedBail = true;
      } else if (hasPositiveMatch(clause, /滑動穿鏈|滑动穿链|滑動墜|滑动坠|sliding\s*bezel/i)) {
        bail = 'slide';
        matchedBail = true;
      }
      if (matchedBail && isStudioMode) confirmedFields.bail = 'sketch';

      if (/不要配鏈|不要配链|不含配鏈|不含配链|單買吊墜|单买吊坠|僅單墜|仅单坠|單墜|单坠|pendant\s*only|no\s*chain/i.test(clause)) {
        chainIncluded = false;
        if (isStudioMode) confirmedFields.pendantDims = 'sketch';
      } else if (/配鏈|配链|含鏈|含链|項鍊|项链|細鏈|细链|鏈號|链号|\b0\d{2,3}\b.*(?:鏈|链|chain)|(?:鏈|链|chain).*\b0\d{2,3}\b/i.test(clause)) {
        chainIncluded = true;
      }

      const hasChainCtx = /鏈|链|chain|型|號|号|款/i.test(clause);
      const chainCodeMatch = hasChainCtx ? clause.match(/\b(0\d{2,3})\b/) : null;
      if (chainCodeMatch) {
        chainIncluded = true;
        customChainSpec =
          locale === 'zh-TW' ? `${chainCodeMatch[1]} 鏈` : `${chainCodeMatch[1]} chain`;
        if (isStudioMode) confirmedFields.chain = 'sketch';
        pushReq(t(locale, `指定鏈型編號：${customChainSpec}`, `Specified chain model: ${chainCodeMatch[1]}`));
      } else if (hasPositiveMatch(clause, /肖邦鏈|肖邦链|rolo/i)) {
        chain = 'chopin';
        if (isStudioMode) confirmedFields.chain = 'sketch';
      } else if (hasPositiveMatch(clause, /盒子鏈|盒子链|box\s*chain/i)) {
        chain = 'box';
        if (isStudioMode) confirmedFields.chain = 'sketch';
      } else if (hasPositiveMatch(clause, /蛇骨鏈|蛇骨链|snake\s*chain/i)) {
        chain = 'snake';
        if (isStudioMode) confirmedFields.chain = 'sketch';
      }

      const multiLenMatch = clause.match(/(\d+(?:\.\d+)?(?:\s*[/／、]\s*\d+(?:\.\d+)?){1,3})\s*cm/i);
      if (multiLenMatch) {
        const normalized = multiLenMatch[1]
          .split(/[/／、]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .join(' / ');
        customChainLen = `${normalized} cm`;
        if (isStudioMode) confirmedFields.chain = 'sketch';
        pushReq(t(locale, `三段／多段調節鏈長：${customChainLen}`, `Multi-stop chain lengths: ${customChainLen}`));
      } else if (/\b45\s*cm\b/i.test(clause)) {
        chainLen = '45cm';
        if (isStudioMode) confirmedFields.chain = 'sketch';
      } else if (/\b60\s*cm\b/i.test(clause)) {
        chainLen = '60cm';
        if (isStudioMode) confirmedFields.chain = 'sketch';
      }
    }

    // Bracelet wrist / bangle dimensions
    if (category === 'bracelet') {
      if (braceletStyle === 'bangle') {
        const innerMatch = clause.match(/(?:內徑|内径|鐲徑|镯径|inner\s*diameter)\s*(\d+(?:\.\d+)?)\s*mm/i);
        if (innerMatch) {
          const mmVal = Math.round(Number(innerMatch[1]));
          if (Number.isFinite(mmVal)) {
            bangleInnerMm = Math.max(52, Math.min(64, mmVal));
            if (isStudioMode) confirmedFields.wrist = 'sketch';
          }
        }
        if (/橢圓|椭圆|貴妃鐲|贵妃镯|oval/i.test(clause)) {
          bangleShape = 'oval';
          if (isStudioMode) confirmedFields.wrist = 'sketch';
        } else if (/圓鐲|圆镯|正圓手鐲|正圆手镯|round\s*bangle/i.test(clause)) {
          bangleShape = 'round';
          if (isStudioMode) confirmedFields.wrist = 'sketch';
        }
      } else {
        const totalLenMatch = clause.match(/(?:鏈長|链长|總長|总长|手鍊長|手链长)\s*(\d+(?:\.\d+)?)\s*cm/i);
        const wristMatch = clause.match(/(?:手圍|手围|wrist)\s*(\d+(?:\.\d+)?)\s*cm/i);
        if (totalLenMatch) {
          const targetTotal = Number(totalLenMatch[1]);
          if (targetTotal >= 14 && targetTotal <= 22) {
            wristCm = Math.max(13, Math.min(20, Math.round((targetTotal - 1.5) * 2) / 2));
            wristFitAdd = Math.max(1.0, Math.min(2.0, Math.round((targetTotal - wristCm) * 2) / 2));
            if (isStudioMode) confirmedFields.wrist = 'sketch';
          }
        } else if (wristMatch) {
          const w = Number(wristMatch[1]);
          if (w >= 13 && w <= 20) {
            wristCm = Math.round(w * 2) / 2;
            if (isStudioMode) confirmedFields.wrist = 'sketch';
          }
        }
      }
    }

    // Explicit clasp parsing (last non-negated mention wins)
    if (category === 'bracelet' || category === 'pendant') {
      if (hasPositiveMatch(clause, /隱藏式?盒扣|隐藏式?盒扣|暗盒扣|盒扣|hidden\s*box/i)) {
        clasp = 'hidden_box';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      } else if (hasPositiveMatch(clause, /龍蝦扣|龙虾扣|lobster/i)) {
        clasp = 'lobster';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      } else if (hasPositiveMatch(clause, /彈簧扣|弹簧扣|spring\s*ring/i)) {
        clasp = 'spring_ring';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      } else if (hasPositiveMatch(clause, /T\s*字扣|toggle/i)) {
        clasp = 'toggle';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      } else if (hasPositiveMatch(clause, /抽拉|slider|bolo/i)) {
        clasp = 'slider';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      } else if (hasPositiveMatch(clause, /鉸鏈|铰链|hinge/i)) {
        clasp = 'hinge';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      } else if (hasPositiveMatch(clause, /半開口|半开口|open\s*cuff/i)) {
        clasp = 'open_cuff';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      } else if (
        /閉口圈|闭口圈|無扣件|无扣件|closed\s*bangle/i.test(clause) ||
        (category === 'bracelet' && braceletStyle === 'bangle' && /一體無扣|一体无扣|無扣|无扣/i.test(clause))
      ) {
        clasp = 'none';
        explicitClasp = true;
        if (isStudioMode) confirmedFields.clasp = 'sketch';
      }
    }

    // Clasp stones (order-agnostic!)
    if (category === 'bracelet' && braceletStyle !== 'bangle') {
      if (/光金扣|素面扣|無鑽扣|无钻扣|扣面不鑲鑽|扣面不镶钻|扣頭不鑲鑽|扣头不镶钻|扣不鑲鑽|扣不镶钻|plain\s*clasp/i.test(clause)) {
        claspStones = 'plain';
        if (isStudioMode) confirmedFields.claspStones = 'sketch';
      } else if (/(?:扣面|扣頭|扣头|盒扣|扣子|隱藏扣|隐藏扣|扣).{0,6}(?:鑲鑽|镶钻|滿鑽|满钻|碎鑽|碎钻)|(?:鑲鑽|镶钻|滿鑽|满钻|碎鑽|碎钻|正面連續鑲鑽|正面连续镶钻).{0,6}(?:扣面|扣頭|扣头|盒扣|扣子|扣)|diamond[- ]?(?:set\s*)?clasp/i.test(clause)) {
        claspStones = 'set';
        if (isStudioMode) confirmedFields.claspStones = 'sketch';
      }
    }

    // Earring back (order-agnostic!) & flush culet
    if (/(?:外採|外采|外購|外购|客供|自備|自备|自帶|自带).{0,10}(?:耳迫|耳扣|耳背|耳堵|ear\s*back)|(?:耳迫|耳扣|耳背|耳堵).{0,8}(?:外採|外采|外購|外购|客供|自備|自备|自帶|自带)|external\s*(?:sourced\s*)?(?:ear\s*)?back/i.test(clause)) {
      earBack = 'external_sourced';
      if (isStudioMode && category === 'earring') confirmedFields.earBack = 'sketch';
      pushReq(t(locale, '指定外採／客供耳迫', 'Externally sourced / client-supplied ear backs'));
    } else if (hasPositiveMatch(clause, /螺絲耳迫|螺丝耳迫|screw\s*back/i)) {
      earBack = 'screw_back';
      if (isStudioMode && category === 'earring') confirmedFields.earBack = 'sketch';
    } else if (hasPositiveMatch(clause, /飛碟耳迫|飞碟耳迫|poussette|disc\s*back/i)) {
      earBack = 'disc_back';
      if (isStudioMode && category === 'earring') confirmedFields.earBack = 'sketch';
    } else if (hasPositiveMatch(clause, /蝴蝶耳迫|蝴蝶扣|butterfly/i)) {
      earBack = 'post_clutch';
      if (isStudioMode && category === 'earring') confirmedFields.earBack = 'sketch';
    } else if (hasPositiveMatch(clause, /貼耳彈簧扣|贴耳弹簧扣|huggie/i)) {
      earBack = 'hinged';
      if (isStudioMode && category === 'earring') confirmedFields.earBack = 'sketch';
    } else if (hasPositiveMatch(clause, /槓桿.*耳鉤|杠杆.*耳钩|leverback/i)) {
      earBack = 'leverback';
      if (isStudioMode && category === 'earring') confirmedFields.earBack = 'sketch';
    } else if (hasPositiveMatch(clause, /耳夾|耳夹|clip[\s-]*on/i)) {
      earBack = 'clip';
      if (isStudioMode && category === 'earring') confirmedFields.earBack = 'sketch';
    }

    if (/(?:底尖.{0,10}(?:齊平|齐平|平齊|平齐)|(?:齊平|齐平|平齊|平齐).{0,10}底尖|flush\s*culet|culet.{0,12}flush)/i.test(clause)) {
      pushReq(
        t(locale, '主石底尖齊平（不頂耳、精準控高）', 'Flush culet profile (no poke, exact seat depth)'),
      );
    }

    // Custom piece dimensions & rear fixing
    if (category === 'custom') {
      const dimMatch = clause.match(/(\d+(?:\.\d+)?)\s*[×xX*]\s*(\d+(?:\.\d+)?)\s*mm/i);
      if (dimMatch) {
        customDim = `${dimMatch[1]} × ${dimMatch[2]} mm`;
        if (isStudioMode) confirmedFields.customDims = 'sketch';
      }
      let matchedBack = false;
      if (hasPositiveMatch(clause, /安全旋轉別針|安全旋转别针|安全別針|安全别针|胸針別針|胸针别针|brooch\s*pin|safety\s*pin/i)) {
        customBack = 'brooch_pin';
        matchedBack = true;
      } else if (hasPositiveMatch(clause, /領針|领针|蝴蝶扣|lapel/i)) {
        customBack = 'lapel_clutch';
        matchedBack = true;
      } else if (hasPositiveMatch(clause, /袖口|袖扣|cufflink/i)) {
        customBack = 'cufflink_t';
        matchedBack = true;
      } else if (hasPositiveMatch(clause, /磁吸|magnet/i)) {
        customBack = 'magnet';
        matchedBack = true;
      }
      if (matchedBack && isStudioMode) confirmedFields.customBack = 'sketch';
    }

    // Physical engraving (last mention / cancellation wins)
    if (/不要刻字|不需刻字|不需要刻字|取消刻字|去掉刻字|無刻字|无刻字|不加字印|no\s*engraving/i.test(clause)) {
      engravingMode = 'none';
      engravingText = '';
      if (isStudioMode) confirmedFields.engraving = 'sketch';
    } else if (/加刻\s*NOVORA|刻\s*NOVORA\s*字印|NOVORA\s*hallmark/i.test(clause)) {
      engravingMode = 'brand';
      engravingText = '';
      if (isStudioMode) confirmedFields.engraving = 'sketch';
    } else {
      const quotedEngMatch = clause.match(
        /(內圈|内圈|內壁|内壁|背面|外側|外侧|扣頭背面|扣背)?[ \t]*(?:客製|客制|個人|个人)?[ \t]*(?:刻字|刻上|engrav(?:e|ing)?)[ \t]*[:：]?[ \t]*[「『"']([^」』"'\n]{1,24})[」』"']/i,
      );
      const engMatch = quotedEngMatch
        ? quotedEngMatch
        : clause.match(
            /(內圈|内圈|內壁|内壁|背面|外側|外侧|扣頭背面|扣背)?[ \t]*(?:客製|客制|個人|个人)?[ \t]*(?:刻字|刻上|刻|engrav(?:e|ing)?)[ \t]*[:：「『"' \t]*([A-Za-z0-9&♥♡·.\-/]+(?:[ \t]+[A-Za-z0-9&♥♡·.\-/]+){0,3})/i,
          );
      const stopWords = new Set(['字印', '要求', '文字', '位置', '字體', '字体', '內容', '内容', 'LOGO', 'logo', 'no', 'none']);
      if (engMatch && engMatch[2] && !stopWords.has(engMatch[2].trim())) {
        engravingMode = 'custom';
        engravingText = engMatch[2].trim().slice(0, 24);
        const posRaw = engMatch[1] ?? '';
        if (/內圈|内圈|內壁|内壁/.test(posRaw)) {
          engravingPos = 'inner';
        } else if (/外側|外侧/.test(posRaw) && category === 'ring') {
          engravingPos = 'outer';
        } else if (/扣頭背面|扣背/.test(posRaw) && category === 'bracelet') {
          engravingPos = 'clasp_back';
        } else {
          engravingPos = category === 'ring' ? 'inner' : 'back';
        }
        if (isStudioMode) confirmedFields.engraving = 'sketch';
      } else if (isPivotTail && /改刻/.test(clauseRaw)) {
        const revEng = clause.match(/([A-Za-z0-9&♥♡·.\-/]+(?:[ \t]+[A-Za-z0-9&♥♡·.\-/]+){0,3})/);
        if (revEng && revEng[1] && !stopWords.has(revEng[1].trim())) {
          engravingMode = 'custom';
          engravingText = revEng[1].trim().slice(0, 24);
          if (isStudioMode) confirmedFields.engraving = 'sketch';
        }
      }
    }
  }

  // Keep bangle default clasp aligned when no explicit clasp phrase appeared
  if (category === 'bracelet' && !explicitClasp) {
    clasp = braceletStyle === 'bangle' ? 'hinge' : braceletStyle === 'tennis' ? 'hidden_box' : 'lobster';
    if (braceletStyle === 'bangle') claspStones = 'none';
  }
  if (category === 'bracelet' && braceletStyle === 'bangle') {
    claspStones = 'none';
  }

  // Default continuous-line band width ONLY when user did not explicitly specify one
  if (
    !explicitBandWidth &&
    category === 'ring' &&
    hasStones &&
    stoneSource !== 'pearl' &&
    stoneLogic === 'continuous_line'
  ) {
    const mm = resolveActiveStoneMetrics({ stoneSizeMode, stoneScaleIdx, customStoneCt, customStoneMm }).mm ?? 3.8;
    const reqMin =
      lineRows === 'double'
        ? mm * 2 + 1.2
        : mm + (setting === 'channel' || setting === 'bezel_full' ? 1.0 : 0.4);
    bandWidth =
      reqMin <= 2.5
        ? '2.0-2.5mm'
        : reqMin <= 5.0
          ? '3.0-5.0mm'
          : reqMin <= 8.0
            ? '6.0-8.0mm'
            : '8.0mm+';
  }

  // Only confirm stoneConfig when explicit origin/layout/plain metal/negation was stated — never force-lock lab_diamond for bare "0.5ct".
  if (isStudioMode && explicitStoneLogic && !confirmedFields.stoneConfig) {
    confirmedFields.stoneConfig = 'sketch';
  }

  // General verbatim craft-clause net: preserve novel manufacturing/fit/sourcing instructions unmodified.
  for (const vc of verbatimClientClauses) {
    if (CRAFT_REQUIREMENT_CUE_RE.test(vc)) {
      if (/^(?:取消|不要|去掉|移除)(?:圍鑲|围镶|光環|光环|刻字)$/.test(vc.trim())) continue;
      pushReq(vc);
    }
  }

  let draft: CadPrecheckState = {
    locale,
    category,
    metal,
    finish,
    hasStones,
    stoneSource,
    stoneLogic,
    accentStyle,
    lineRows,
    lineCoverage,
    cut,
    customCutName,
    stoneSizeMode,
    stoneScaleIdx,
    customStoneCt,
    customStoneMm,
    setting,
    pearlType,
    pearlShape,
    pearlMmIdx,
    pearlMount,
    band,
    bandWidth,
    ringSizeIdx,
    height,
    ringStacking,
    pendantSize: '15mm',
    pendantOrient: 'vertical',
    bail,
    chainIncluded,
    chain,
    chainThickness: '1.3mm',
    chainLen,
    customChainSpec,
    customChainLen,
    wristCm,
    wristFitAdd,
    bangleInnerMm,
    bangleShape,
    braceletStyle,
    clasp,
    claspStones,
    earPair: 'matching',
    earBack,
    earSizeMm: '8-12mm',
    customDim,
    customBack,
    engravingMode,
    engravingText,
    engravingPos,
    engravingFont: 'serif',
    preservedSketchRequirements: normalizeStringList(preserved),
    productionConcernNote: '',
    delegated: {},
    confirmedFields,
  };

  if (!explicitSetting) {
    draft = sanitizeCadPrecheckState(draft);
  }

  // Case 6 (Mom's Ring): "其他交給設計師" automatically delegates all unconfirmed craft items!
  if (
    isStudioMode &&
    /其他交給設計師|其他交给设计师|其餘交給設計師|其余交给设计师|交給設計師決定|交给设计师决定|rest\s*to\s*(?:studio|designer)/i.test(
      hay,
    )
  ) {
    draft = delegateAllPendingCraft(draft);
  }

  return draft;
}

function evaluateCraftIssuesFromFields(params: {
  locale: StudioLocale;
  category: CadCategory;
  metal: CadMetalId | null;
  finish: CadFinishId | null;
  hasStones: boolean | null;
  stoneSource: CadStoneSource | 'none' | null;
  stoneLogic: CadStoneLogic | null;
  lineRows: CadLineRows | null;
  cut: CadCutId | null;
  customCutName: string | null;
  stoneCt: number | null;
  stoneMm: number | null;
  stoneSizeValid: boolean;
  setting: CadSettingId | null;
  pearlMount: CadPearlMountId | null;
  band: CadBandId | null;
  bandWidth: CadBandWidth | null;
  height: CadHeightId | null;
  ringStacking: CadRingStacking | null;
  braceletStyle: CadBraceletStyle | null;
  clasp: CadClaspId | null;
  claspStones: CadClaspStones | null;
  engravingMode: CadEngravingMode | null;
  engravingText: string | null;
  delegated: Partial<Record<CadDelegateKey, boolean>>;
}): CadPrecheckIssues {
  const { locale, delegated } = params;
  const blocking: string[] = [];
  const advisories: string[] = [];
  const studioAutoNotes: string[] = [];
  const resolutions: CadConflictResolution[] = [];
  const hasRes = (id: string) => resolutions.some((r) => r.id === id);

  if (
    params.hasStones === true &&
    params.stoneSource !== 'pearl' &&
    params.stoneSource !== 'none'
  ) {
    if (params.cut === 'custom_cut' && !delegated.cut && !(params.customCutName ?? '').trim()) {
      blocking.push(
        t(
          locale,
          '已選「特殊／苯環切割」，請點選預設名稱或填寫具體切割形狀。',
          'Please pick or enter the specialty cut name (e.g. Benzene / Hexagon Cut).',
        ),
      );
    }

    if (!delegated.stoneSize && !params.stoneSizeValid) {
      blocking.push(
        t(
          locale,
          '主石尺寸超出可接受範圍（需介於 0.05–20.00 ct 或 1.0–25.0 mm）。',
          'Stone size must be within 0.05–20.00 ct or 1.0–25.0 mm.',
        ),
      );
    }

    if (
      params.setting === 'vprong' &&
      !delegated.setting &&
      !delegated.cut &&
      params.cut !== null &&
      !POINTED_OR_CUSTOM_CUTS.has(params.cut)
    ) {
      blocking.push(
        t(
          locale,
          'V 爪護尖僅適用於水滴、馬眼、公主方或特殊切割，請改選四爪／六爪／包鑲。',
          'V-prong applies only to pear, marquise, princess, or specialty cuts.',
        ),
      );
    }

    if (params.setting === 'hidden_halo' && !delegated.setting && params.category !== 'ring') {
      blocking.push(
        t(
          locale,
          '隱藏光環僅適用於戒指結構，請改選其他鑲嵌方式。',
          'Hidden halo is only available for rings.',
        ),
      );
    }

    if (!delegated.setting && params.setting !== null && params.stoneLogic !== null) {
      if (params.stoneLogic === 'continuous_line') {
        if (!['4prong', 'bezel_full', 'channel', 'pave'].includes(params.setting)) {
          blocking.push(
            t(
              locale,
              '排鑽／連續滿鑲僅支援四爪、全包鑲、軌道夾鑲或微釘密鑲。',
              'Continuous line layouts only support 4-prong, full bezel, channel, or micro-pavé.',
            ),
          );
        }
      } else if (params.setting === 'channel' || params.setting === 'pave') {
        blocking.push(
          t(
            locale,
            '軌道夾鑲／微釘密鑲僅適用於「排鑽／連續滿鑲」佈局。',
            'Channel and micro-pavé settings apply only to continuous line layouts.',
          ),
        );
      }
    }

    const paveTooBig =
      params.setting === 'pave' &&
      !delegated.setting &&
      !delegated.stoneSize &&
      params.stoneMm !== null &&
      params.stoneMm > 3.8;

    if (paveTooBig) {
      blocking.push(
        t(
          locale,
          `物理工藝衝突：微釘密鑲無法安全固定直徑 ${params.stoneMm!.toFixed(1)} mm（約 ${params.stoneCt?.toFixed(2) ?? '?'} ct）之寶石；微釘密鑲上限為 0.20 ct（≤ 3.8 mm），請縮小單石或改用四爪／軌道夾鑲。`,
          `Physical conflict: Micro-pavé cannot safely hold a ${params.stoneMm!.toFixed(1)} mm stone (${params.stoneCt?.toFixed(2) ?? '?'} ct). Max for micro-pavé is 0.20 ct (≤ 3.8 mm).`,
        ),
      );
    }

    let bandOverflow = false;
    if (
      params.category === 'ring' &&
      params.stoneLogic === 'continuous_line' &&
      !delegated.band &&
      !delegated.stoneSize &&
      params.bandWidth !== null &&
      params.stoneMm !== null
    ) {
      const bandMax = BAND_MAX_MM[params.bandWidth];
      const requiredMin =
        params.lineRows === 'double'
          ? params.stoneMm * 2 + 1.2
          : params.stoneMm + (params.setting === 'channel' || params.setting === 'bezel_full' ? 1.0 : 0.4);
      if (requiredMin > bandMax + 0.4) {
        bandOverflow = true;
        blocking.push(
          t(
            locale,
            `物理尺寸衝突：${params.lineRows === 'double' ? '雙排' : '單排'} ${params.stoneCt !== null ? `${params.stoneCt.toFixed(2)} ct` : ''}（${params.stoneMm.toFixed(1)} mm）至少需要 ${requiredMin.toFixed(1)} mm 戒寬，無法容納於 ${params.bandWidth} 戒臂。請加寬戒臂或縮小單石尺寸。`,
            `Physical conflict: ${params.lineRows === 'double' ? 'Double-row' : 'Single-row'} ${params.stoneMm.toFixed(1)} mm stones require at least ${requiredMin.toFixed(1)} mm band width, exceeding ${params.bandWidth}.`,
          ),
        );
      }
    }

    if ((paveTooBig || bandOverflow) && !hasRes('fix_pave_line_a')) {
      resolutions.push({
        id: 'fix_pave_line_a',
        title: t(locale, '方案 A：保留雙排微鑲細緻感（0.10 ct ＋ 6.0–8.0 mm）', 'Option A: Keep double-row micro-pavé (0.10 ct + 6.0–8.0 mm)'),
        impactTag: t(locale, '影響單石比例與金重預算', 'Affects stone size & budget'),
        description: t(
          locale,
          '改為雙排 0.10 ct（3.0 mm）微釘密鑲配 6.0–8.0 mm 戒臂，物理寬度與牢固度皆安全達標。',
          'Uses double-row 0.10 ct (3.0 mm) micro-pavé on a 6.0–8.0 mm band — structurally sound.',
        ),
        patch: {
          stoneLogic: 'continuous_line',
          lineRows: 'double',
          stoneSizeMode: 'preset',
          stoneScaleIdx: 0,
          setting: 'pave',
          bandWidth: '6.0-8.0mm',
        },
      });
      resolutions.push({
        id: 'fix_pave_line_b',
        title: t(locale, '方案 B：保留 1.00 ct 存在感（改單排四爪 ＋ 6.0–8.0 mm）', 'Option B: Keep 1.00 ct presence (single-row 4-prong + 6.0–8.0 mm)'),
        impactTag: t(locale, '影響排數與佩戴寬度', 'Affects row count & band width'),
        description: t(
          locale,
          '保留每顆 1.00 ct（6.5 mm）存在感，改為單排四爪穩固鑲嵌並配 6.0–8.0 mm 戒臂。',
          'Keeps bold 1.00 ct (6.5 mm) stones in a single 4-prong row on a 6.0–8.0 mm band.',
        ),
        patch: {
          stoneLogic: 'continuous_line',
          lineRows: 'single',
          stoneSizeMode: 'preset',
          stoneScaleIdx: 5,
          setting: '4prong',
          bandWidth: '6.0-8.0mm',
        },
      });
      resolutions.push({
        id: 'fix_pave_line_c',
        title: t(locale, '方案 C：保留原意，交由 NOVORA 起版師提出改版方案', 'Option C: Delegate redesign options to NOVORA CAD team'),
        impactTag: t(locale, '影響外觀前會先回請您確認', 'Confirms before affecting look'),
        description: t(
          locale,
          '委託工作室重新配算鑲法與戒寬比例，出 CAD 前提供對照建議給您拍板。',
          'Studio will propose safe proportions & confirm with you prior to CAD drafting.',
        ),
        patch: { delegateKeys: ['setting', 'band'] },
      });
    }

    if (
      params.category === 'ring' &&
      !delegated.band &&
      !delegated.stoneSize &&
      params.bandWidth !== null &&
      params.stoneMm !== null
    ) {
      if (params.bandWidth === '1.5-1.8mm' && params.stoneMm >= 9.3) {
        blocking.push(
          t(
            locale,
            `結構強度不足：1.5–1.8 mm 超細戒臂無法安全承托 ${params.stoneMm.toFixed(1)} mm（≥ 3.0 ct）大型主石，請至少加寬至 2.0–2.5 mm 以上。`,
            `Unsafe structure: A 1.5–1.8 mm slim band cannot safely carry a ${params.stoneMm.toFixed(1)} mm (≥ 3.0 ct) center stone.`,
          ),
        );
        resolutions.push({
          id: 'fix_slim_band_upgrade',
          title: t(
            locale,
            params.stoneMm >= 11.0 ? '一鍵升級為 3.0–5.0 mm 穩固戒臂' : '一鍵升級為 2.0–2.5 mm 戒臂',
            params.stoneMm >= 11.0 ? 'Upgrade to 3.0–5.0 mm band' : 'Upgrade to 2.0–2.5 mm band',
          ),
          impactTag: t(locale, '影響戒臂寬度與金重報價', 'Affects band width & weight'),
          description: t(
            locale,
            '強化戒肩與底托支撐力，避免日常佩戴變形。',
            'Reinforces shank strength to prevent bending during daily wear.',
          ),
          patch: { bandWidth: params.stoneMm >= 11.0 ? '3.0-5.0mm' : '2.0-2.5mm' },
        });
      } else if (params.bandWidth === '1.5-1.8mm' && params.stoneMm >= 7.3) {
        advisories.push(
          t(
            locale,
            '結構建議：1.5–1.8 mm 超細戒臂承托 1.5ct 以上主石強度偏低，建議升級至 2.0–2.5 mm 以上戒臂。',
            'Strength note: A 1.5–1.8 mm slim band is delicate for 1.5ct+ stones — 2.0–2.5 mm or wider is recommended.',
          ),
        );
      } else if (params.bandWidth === '2.0-2.5mm' && params.stoneMm >= 11.0) {
        advisories.push(
          t(
            locale,
            '結構建議：5.0 ct 以上殿堂級主石建議搭配 3.0–5.0 mm 以上厚實戒臂與皇冠高托，避免佩戴歪斜。',
            'Strength note: For 5.0 ct+ center stones, a 3.0–5.0 mm+ band and cathedral gallery are recommended for balance.',
          ),
        );
      }
    }
  }

  if (
    !delegated.stoneConfig &&
    params.hasStones === true &&
    params.stoneSource === 'pearl' &&
    params.pearlMount === 'full_drill' &&
    !delegated.pearlMount &&
    (params.category === 'ring' || params.category === 'earring')
  ) {
    blocking.push(
      t(
        locale,
        '戒指／耳飾不支援「通孔貫穿滑動」珠托，請改選珠針托盤、爪托或半包托。',
        'Full-drilled pass-through pearl mountings are not supported for rings or earrings.',
      ),
    );
  }

  if (params.category === 'bracelet') {
    if (params.braceletStyle === 'tennis' && params.clasp === 'none') {
      blocking.push(
        t(
          locale,
          '網球排鑽手鍊必須配置可開合扣件（不可選「無扣件」）。',
          'A tennis bracelet requires a closable clasp (cannot choose "Closed Bangle").',
        ),
      );
    }
    if (params.clasp === 'none' && params.claspStones === 'set') {
      blocking.push(
        t(
          locale,
          '已選「無扣件」，不可選擇「正面連續鑲鑽扣面」。',
          'Cannot select stone-set clasp when "Closed Bangle" is chosen.',
        ),
      );
    }
    if (params.braceletStyle === 'bangle' && params.claspStones === 'set') {
      blocking.push(
        t(
          locale,
          '雕塑手鐲不適用「扣面鑲鑽」選項。',
          'Bangle closures do not support stone-set bracelet clasps.',
        ),
      );
    }
    if (
      params.braceletStyle === 'bangle' &&
      !delegated.clasp &&
      params.clasp !== null &&
      !BANGLE_CLOSURE_IDS.has(params.clasp)
    ) {
      blocking.push(
        t(
          locale,
          '雕塑手鐲僅適用手鐲彈簧鉸鏈、半開口 C 形鐲或閉口圈。',
          'Bangles only support hinged, open C-cuff, or closed bangle closures.',
        ),
      );
    }
    if (
      (params.braceletStyle === 'tennis' || params.braceletStyle === 'link') &&
      !delegated.clasp &&
      params.clasp !== null &&
      !BRACELET_CLASP_IDS.has(params.clasp)
    ) {
      blocking.push(
        t(
          locale,
          '網球／鍊條手鍊僅適用五款可開合手鍊扣件。',
          'Tennis and link bracelets only support standard bracelet clasps.',
        ),
      );
    }
  }

  if (
    params.engravingMode === 'custom' &&
    !delegated.engraving &&
    !(params.engravingText ?? '').trim()
  ) {
    blocking.push(
      t(
        locale,
        '請輸入欲刻於金屬的個人文字，或點選「不確定，請設計師建議」／改選「無刻字」。',
        'Please enter your personal engraving text, delegate to the studio, or choose "No engraving".',
      ),
    );
  }

  // Studio-internal automatic craft execution note (does NOT alter customer intent!)
  if (
    !delegated.finish &&
    !delegated.metal &&
    params.finish === 'oxidized' &&
    params.metal !== null &&
    GOLD_WARM_METALS.has(params.metal)
  ) {
    studioAutoNotes.push(
      t(
        locale,
        '工藝端自動處理：黃金／玫瑰金將改以「局部黑銠復古電鍍」呈現相同立體暗影外觀，無須您額外操作。',
        'Handled automatically by NOVORA: Yellow/rose gold receives local black-rhodium plating for identical antique relief.',
      ),
    );
  }

  if (params.category === 'ring') {
    if (!delegated.height && params.ringStacking === 'flush' && params.height === 'low') {
      advisories.push(
        t(
          locale,
          '提醒：貼指低托可能與直臂婚戒碰觸，建議改選「平衡中托」或「皇冠高托」。',
          'Note: A low flush setting may collide with a straight wedding band — consider Medium or High Cathedral.',
        ),
      );
    }
    if (!delegated.band && params.ringStacking === 'flush' && params.band === 'split') {
      advisories.push(
        t(
          locale,
          '提醒：分叉碎鑽臂較難與直臂婚戒完全貼合，可能需要搭配微弧形副戒。',
          'Note: A split shank rarely stacks completely flush with a straight band; a contoured band may be needed.',
        ),
      );
    }
  }

  return { blocking, advisories, studioAutoNotes, resolutions };
}

export function buildCadPrecheckSummary(state: CadPrecheckState): {
  confirmed: CadSpecRow[];
  delegated: CadSpecRow[];
  pending: CadSpecRow[];
} {
  const { locale } = state;
  const confirmed: CadSpecRow[] = [];
  const delegated: CadSpecRow[] = [];
  const pending: CadSpecRow[] = [];

  const add = (slotKey: CadSlotKey, label: string, val: string, delKey?: CadDelegateKey) => {
    if (delKey && state.delegated[delKey]) {
      delegated.push({
        slotKey,
        label,
        value: t(locale, '委託 NOVORA 設計師建議', 'Delegated to NOVORA studio'),
      });
    } else if (state.confirmedFields[slotKey]) {
      confirmed.push({ slotKey, label, value: val, source: state.confirmedFields[slotKey] });
    } else {
      pending.push({ slotKey, label, value: val });
    }
  };

  const catNames: Record<CadCategory, string> = {
    ring: t(locale, '戒指', 'Ring'),
    pendant: t(locale, '吊墜／項鍊', 'Pendant / Necklace'),
    bracelet: t(locale, '手鍊／手鐲', 'Bracelet / Bangle'),
    earring: t(locale, '耳飾', 'Earrings'),
    custom: t(locale, '客製異形件', 'Custom Piece'),
  };
  add('category', t(locale, '飾品品類', 'Piece Type'), catNames[state.category]);

  const mObj = METALS.find((m) => m.id === state.metal) ?? METALS[0];
  add('metal', t(locale, '貴金屬純度', 'Metal & Purity'), t(locale, mObj.zh, mObj.en), 'metal');

  const fObj = FINISHES.find((f) => f.id === state.finish) ?? FINISHES[0];
  const finishVal =
    state.finish === 'oxidized' && !state.delegated.metal && GOLD_WARM_METALS.has(state.metal)
      ? t(locale, '局部黑銠復古做舊', 'Local black-rhodium antique')
      : t(locale, fObj.zh, fObj.en);
  add('finish', t(locale, '表面肌理', 'Surface Finish'), finishVal, 'finish');

  const emitFacetedChildren = () => {
    const cObj = CUTS.find((c) => c.id === state.cut) ?? CUTS[0];
    const cutVal =
      state.cut === 'custom_cut'
        ? locale === 'zh-TW'
          ? `特殊切割${state.customCutName.trim() ? `（${state.customCutName.trim()}）` : '（待填名稱）'}`
          : `Specialty${state.customCutName.trim() ? ` (${state.customCutName.trim()})` : ' (name pending)'}`
        : t(locale, cObj.zh, cObj.en);
    if (!state.delegated.stoneConfig || (state.confirmedFields.cut && !state.delegated.cut)) {
      add('cut', t(locale, '切割形狀', 'Stone Cut'), cutVal, 'cut');
    }

    const metrics = resolveActiveStoneMetrics(state);
    const isColored = state.stoneSource === 'sapphire' || state.stoneSource === 'emerald';
    const sizeVal = metrics.valid
      ? isColored && !state.delegated.stoneConfig
        ? locale === 'zh-TW'
          ? `${metrics.mm?.toFixed(1)} mm${metrics.ct !== null ? `（約 ${metrics.ct.toFixed(2)} ct 鑽徑參考）` : ''}`
          : `${metrics.mm?.toFixed(1)} mm${metrics.ct !== null ? ` (approx. ${metrics.ct.toFixed(2)} ct eq.)` : ''}`
        : locale === 'zh-TW'
          ? `${metrics.ct !== null ? `${metrics.ct.toFixed(2)} ct` : '自訂尺寸'}${metrics.mm !== null ? `（≈ ${metrics.mm.toFixed(1)} mm）` : ''}`
          : `${metrics.ct !== null ? `${metrics.ct.toFixed(2)} ct` : 'Custom'}${metrics.mm !== null ? ` (~${metrics.mm.toFixed(1)} mm)` : ''}`
      : t(locale, '待輸入有效尺寸', 'Enter valid size');
    if (!state.delegated.stoneConfig || (state.confirmedFields.stoneSize && !state.delegated.stoneSize)) {
      add(
        'stoneSize',
        isColored && !state.delegated.stoneConfig ? t(locale, '尺寸（mm 基準）', 'Size (mm basis)') : t(locale, '寶石尺寸', 'Stone Size'),
        sizeVal,
        'stoneSize',
      );
    }

    const sObj = SETTINGS.find((s) => s.id === state.setting) ?? SETTINGS[0];
    if (!state.delegated.stoneConfig || (state.confirmedFields.setting && !state.delegated.setting)) {
      add('setting', t(locale, '鑲口與鑲爪', 'Setting Style'), t(locale, sObj.zh, sObj.en), 'setting');
    }
  };

  if (state.delegated.stoneConfig) {
    add('stoneConfig', t(locale, '寶石配置與鑲法', 'Gemstones & Setting'), '', 'stoneConfig');
    const psObj = PEARL_SHAPES.find((p) => p.id === state.pearlShape) ?? PEARL_SHAPES[0];
    const pm = PEARL_SCALES[state.pearlMmIdx] ?? PEARL_SCALES[1];
    const pmountObj = PEARL_MOUNTS.find((m) => m.id === state.pearlMount) ?? PEARL_MOUNTS[0];
    emitFacetedChildren();
    if (state.confirmedFields.pearlShape && !state.delegated.pearlShape) {
      add('pearlShape', t(locale, '珍珠形狀', 'Pearl Shape'), t(locale, psObj.zh, psObj.en), 'pearlShape');
    }
    if (state.confirmedFields.pearlSize && !state.delegated.pearlSize) {
      add('pearlSize', t(locale, '珍珠直徑', 'Pearl Diameter'), `${pm.mm.toFixed(1)} mm`, 'pearlSize');
    }
    if (state.confirmedFields.pearlMount && !state.delegated.pearlMount) {
      add('pearlMount', t(locale, '珠托工藝', 'Pearl Mounting'), t(locale, pmountObj.zh, pmountObj.en), 'pearlMount');
    }
  } else if (state.hasStones && state.stoneSource === 'pearl') {
    const ptObj = PEARL_TYPES.find((p) => p.id === state.pearlType) ?? PEARL_TYPES[0];
    const psObj = PEARL_SHAPES.find((p) => p.id === state.pearlShape) ?? PEARL_SHAPES[0];
    const pm = PEARL_SCALES[state.pearlMmIdx] ?? PEARL_SCALES[1];
    const pmountObj = PEARL_MOUNTS.find((m) => m.id === state.pearlMount) ?? PEARL_MOUNTS[0];
    add('stoneConfig', t(locale, '寶石與品系', 'Pearl Origin'), `${t(locale, '珍珠', 'Pearl')} · ${t(locale, ptObj.zh, ptObj.en)}`, 'stoneConfig');
    add('pearlShape', t(locale, '珍珠形狀', 'Pearl Shape'), t(locale, psObj.zh, psObj.en), 'pearlShape');
    add('pearlSize', t(locale, '珍珠直徑', 'Pearl Diameter'), `${pm.mm.toFixed(1)} mm`, 'pearlSize');
    add('pearlMount', t(locale, '珠托工藝', 'Pearl Mounting'), t(locale, pmountObj.zh, pmountObj.en), 'pearlMount');
  } else if (state.hasStones) {
    const srcLabelMap: Record<Exclude<CadStoneSource, 'pearl'>, string> = {
      lab_diamond: t(locale, '培育鑽石', 'Lab-grown diamond'),
      natural_diamond: t(locale, '天然鑽石', 'Natural diamond'),
      sapphire: t(locale, '藍寶石', 'Sapphire'),
      emerald: t(locale, '祖母綠', 'Emerald'),
    };
    const logicLabelMap: Record<CadStoneLogic, string> = {
      solitaire: t(locale, '單主石', 'Solitaire'),
      center_plus_accent: t(locale, '主石＋配石', 'Center + Accents'),
      continuous_line: t(locale, '排鑽／連續滿鑲', 'Continuous Line'),
    };
    let configDesc = `${srcLabelMap[state.stoneSource]} · ${logicLabelMap[state.stoneLogic]}`;
    if (state.stoneLogic === 'center_plus_accent') {
      const accLbl: Record<CadAccentStyle, string> = {
        shoulder_pave: t(locale, '戒肩微鑲配鑽', 'Pavé shoulder accents'),
        halo: t(locale, '圍鑲光環碎鑽', 'Halo surround'),
        trilogy: t(locale, '兩側對稱配石', 'Matched side stones'),
        none: t(locale, '無配石', 'No accents'),
      };
      configDesc += ` · ${accLbl[state.accentStyle]}`;
    } else if (state.stoneLogic === 'continuous_line') {
      const rowLbl = state.lineRows === 'double' ? t(locale, '雙排', 'Double row') : t(locale, '單排', 'Single row');
      const covLbl =
        state.category === 'ring'
          ? state.lineCoverage === 'half'
            ? t(locale, '／半圈', ' / Half')
            : t(locale, '／全圈滿鑲', ' / Full')
          : '';
      configDesc += ` · ${rowLbl}${covLbl}`;
    }
    add('stoneConfig', t(locale, '寶石來源與佈局', 'Stone & Layout'), configDesc, 'stoneConfig');
    emitFacetedChildren();
  } else {
    add('stoneConfig', t(locale, '寶石配置', 'Gemstones'), t(locale, '素金無鑲石', 'Plain metal, no stones'), 'stoneConfig');
  }

  if (state.category === 'ring') {
    const rs = RING_SIZES[state.ringSizeIdx] ?? RING_SIZES[2];
    add(
      'ringSize',
      t(locale, '戒圍（三制式）', 'Ring Size'),
      locale === 'zh-TW'
        ? `HK ${rs.hk} / US ${rs.us} / EU ${rs.eu}（${rs.mm} mm）`
        : `HK ${rs.hk} / US ${rs.us} / EU ${rs.eu} (${rs.mm} mm)`,
      'ringSize',
    );
    const bObj = BANDS.find((b) => b.id === state.band) ?? BANDS[2];
    add('band', t(locale, '戒臂與寬度', 'Band Profile'), `${t(locale, bObj.zh, bObj.en)} · ${state.bandWidth}`, 'band');
    if (state.hasStones || state.delegated.stoneConfig) {
      const hObj = HEIGHTS.find((h) => h.id === state.height) ?? HEIGHTS[1];
      const heightLabel =
        state.hasStones && state.stoneLogic === 'continuous_line'
          ? t(locale, '輪廓高度與疊戴', 'Profile Height & Stack')
          : t(locale, '托高與疊戴', 'Height & Stack');
      add(
        'height',
        heightLabel,
        `${t(locale, hObj.zh, hObj.en)} · ${state.ringStacking === 'flush' ? t(locale, '無縫疊戴直臂戒', 'Flush stack') : t(locale, '單獨佩戴', 'Solo')}`,
        'height',
      );
    }
  } else if (state.category === 'pendant') {
    const baObj = BAILS.find((b) => b.id === state.bail) ?? BAILS[1];
    add(
      'pendantDims',
      t(locale, '吊墜尺寸方向', 'Dimensions'),
      `${state.pendantSize} · ${state.pendantOrient === 'vertical' ? t(locale, '直向', 'Vertical') : t(locale, '橫向', 'Horizontal')} · ${state.chainIncluded ? t(locale, '含配鏈', 'With chain') : t(locale, '僅單墜飾', 'Pendant only')}`,
      'pendantDims',
    );
    add('bail', t(locale, '穿鏈吊環', 'Pendant Bail'), t(locale, baObj.zh, baObj.en), 'bail');
    if (state.chainIncluded) {
      const chObj = CHAINS.find((c) => c.id === state.chain) ?? CHAINS[0];
      const clObj = CLASPS.find((c) => c.id === state.clasp) ?? CLASPS[1];
      const chainLabel = state.customChainSpec.trim() || t(locale, chObj.zh, chObj.en);
      const lenLabel = state.customChainLen.trim() || state.chainLen;
      add('chain', t(locale, '配鏈與長度', 'Chain & Length'), `${chainLabel} · ${state.chainThickness} · ${lenLabel}`, 'chain');
      add('clasp', t(locale, '項鍊開關', 'Necklace Clasp'), t(locale, clObj.zh, clObj.en), 'clasp');
    }
  } else if (state.category === 'bracelet') {
    if (state.braceletStyle === 'bangle') {
      add(
        'wrist',
        t(locale, '手鐲內徑與形狀', 'Bangle Inner Size'),
        `${state.bangleInnerMm} mm · ${state.bangleShape === 'oval' ? t(locale, '橢圓貼腕鐲', 'Oval ergonomic') : t(locale, '經典圓鐲', 'Round bangle')}`,
        'wrist',
      );
      const clObj = CLASPS.find((c) => c.id === state.clasp) ?? CLASPS[5];
      add('clasp', t(locale, '開合方式', 'Bangle Opening'), t(locale, clObj.zh, clObj.en), 'clasp');
    } else {
      const totalLen = (state.wristCm + state.wristFitAdd).toFixed(1);
      add('wrist', t(locale, '手圍／完成總長', 'Wrist / Length'), `${state.wristCm.toFixed(1)} cm → ${totalLen} cm`, 'wrist');
      const clObj = CLASPS.find((c) => c.id === state.clasp) ?? CLASPS[0];
      add('clasp', t(locale, '開關結構', 'Closure'), t(locale, clObj.zh, clObj.en), 'clasp');
      add(
        'claspStones',
        t(locale, '扣面鑲鑽', 'Clasp Stones'),
        state.claspStones === 'set' ? t(locale, '正面連續鑲鑽', 'Stone-set clasp') : t(locale, '光金素面扣', 'Plain metal'),
        'claspStones',
      );
    }
  } else if (state.category === 'earring') {
    const ebObj = EAR_BACKS.find((e) => e.id === state.earBack) ?? EAR_BACKS[2];
    add(
      'earConfig',
      t(locale, '左右耳與尺寸', 'Pair & Scale'),
      `${state.earPair === 'matching' ? t(locale, '對稱一對', 'Matching pair') : state.earPair === 'asymmetric' ? t(locale, '不對稱一對', 'Asymmetric') : t(locale, '僅單隻', 'Single')} · ${state.earSizeMm}`,
      'earConfig',
    );
    add('earBack', t(locale, '耳針與耳迫', 'Post & Back'), t(locale, ebObj.zh, ebObj.en), 'earBack');
  } else {
    const cbObj = CUSTOM_BACKS.find((b) => b.id === state.customBack) ?? CUSTOM_BACKS[0];
    add('customDims', t(locale, '總尺寸', 'Dimensions'), state.customDim.trim() || t(locale, '待確認', 'TBD'), 'customDims');
    add('customBack', t(locale, '背面固定', 'Rear Fixing'), t(locale, cbObj.zh, cbObj.en), 'customBack');
  }

  if (state.engravingMode === 'none') {
    add('engraving', t(locale, '實物刻字', 'Metal Engraving'), t(locale, '金屬無刻字（左上角抬頭非實物刻字）', 'Unengraved metal (letterhead only)'), 'engraving');
  } else if (state.engravingMode === 'brand') {
    add('engraving', t(locale, '實物刻字', 'Metal Engraving'), t(locale, '背面 180° 佩戴面加刻 NOVORA 字印', 'Inner wearing-face NOVORA hallmark'), 'engraving');
  } else {
    const posObj = getEngravingPosOptions(state.category, locale).find(([v]) => v === state.engravingPos);
    const posLbl = posObj ? posObj[1] : '';
    const fontLblMap: Record<CadEngravingFont, string> = {
      serif: t(locale, '細楷襯線', 'Serif'),
      sans: t(locale, '俐落無襯線', 'Sans'),
      script: t(locale, '手寫草體', 'Script'),
    };
    add(
      'engraving',
      t(locale, '實物刻字', 'Metal Engraving'),
      locale === 'zh-TW'
        ? `「${state.engravingText.trim() || '待填'}」· ${posLbl} · ${fontLblMap[state.engravingFont]}（無品牌字印）`
        : `"${state.engravingText.trim() || 'pending'}" · ${posLbl} · ${fontLblMap[state.engravingFont]} (no brand stamp)`,
      'engraving',
    );
  }

  return { confirmed, delegated, pending };
}

export function computeCadPrecheckIssues(state: CadPrecheckState): CadPrecheckIssues {
  const metrics = resolveActiveStoneMetrics(state);
  const stoneDel = Boolean(state.delegated.stoneConfig);
  const keepChild = (k: CadDelegateKey) => Boolean(state.confirmedFields[k]) && !state.delegated[k];
  const anyKeptStoneChild = stoneDel && STONE_CHILD_KEYS.some(keepChild);
  const anyKeptPearlChild =
    stoneDel && (keepChild('pearlShape') || keepChild('pearlSize') || keepChild('pearlMount'));

  const craft = evaluateCraftIssuesFromFields({
    locale: state.locale,
    category: state.category,
    metal: state.delegated.metal ? null : state.metal,
    finish: state.delegated.finish ? null : state.finish,
    hasStones: stoneDel ? (anyKeptStoneChild ? true : null) : state.hasStones,
    stoneSource: stoneDel
      ? anyKeptPearlChild
        ? 'pearl'
        : null
      : state.hasStones
        ? state.stoneSource
        : 'none',
    stoneLogic:
      stoneDel || !state.hasStones || state.stoneSource === 'pearl'
        ? null
        : state.stoneLogic,
    lineRows:
      !stoneDel &&
      state.hasStones &&
      state.stoneSource !== 'pearl' &&
      state.stoneLogic === 'continuous_line'
        ? state.lineRows
        : null,
    cut:
      ((!stoneDel && state.hasStones && state.stoneSource !== 'pearl') || (stoneDel && keepChild('cut'))) &&
      !state.delegated.cut
        ? state.cut
        : null,
    customCutName:
      ((!stoneDel && state.hasStones && state.stoneSource !== 'pearl') || (stoneDel && keepChild('cut'))) &&
      !state.delegated.cut &&
      state.cut === 'custom_cut'
        ? state.customCutName
        : null,
    stoneCt:
      ((!stoneDel && state.hasStones && state.stoneSource !== 'pearl') || (stoneDel && keepChild('stoneSize'))) &&
      !state.delegated.stoneSize
        ? metrics.ct
        : null,
    stoneMm:
      ((!stoneDel && state.hasStones && state.stoneSource !== 'pearl') || (stoneDel && keepChild('stoneSize'))) &&
      !state.delegated.stoneSize
        ? metrics.mm
        : null,
    stoneSizeValid: metrics.valid,
    setting:
      ((!stoneDel && state.hasStones && state.stoneSource !== 'pearl') || (stoneDel && keepChild('setting'))) &&
      !state.delegated.setting
        ? state.setting
        : null,
    pearlMount:
      ((!stoneDel && state.hasStones && state.stoneSource === 'pearl') || (stoneDel && keepChild('pearlMount'))) &&
      !state.delegated.pearlMount
        ? state.pearlMount
        : null,
    band: state.category === 'ring' && !state.delegated.band ? state.band : null,
    bandWidth: state.category === 'ring' && !state.delegated.band ? state.bandWidth : null,
    height: state.category === 'ring' && !state.delegated.height ? state.height : null,
    ringStacking: state.category === 'ring' && !state.delegated.height ? state.ringStacking : null,
    braceletStyle: state.category === 'bracelet' ? state.braceletStyle : null,
    clasp:
      (state.category === 'bracelet' ||
        (state.category === 'pendant' && state.chainIncluded)) &&
      !state.delegated.clasp
        ? state.clasp
        : null,
    claspStones:
      state.category === 'bracelet' && !state.delegated.claspStones ? state.claspStones : null,
    engravingMode: state.delegated.engraving ? null : state.engravingMode,
    engravingText: state.delegated.engraving ? null : state.engravingText,
    delegated: state.delegated,
  });

  const { pending } = buildCadPrecheckSummary(state);
  if (pending.length > 0) {
    const names = pending.map((p) => p.label).join(state.locale === 'zh-TW' ? '、' : ', ');
    craft.blocking.push(
      t(
        state.locale,
        `尚有 ${pending.length} 項規格未確認：${names}。您可逐項選擇，或直接點「其餘交給 NOVORA 設計師建議」。`,
        `${pending.length} detail(s) still open: ${names}. Pick them or let NOVORA handle the rest.`,
      ),
    );
  }
  return craft;
}

function canonicalizeCadSnapshot(s: CadPrecheckSnapshot): CadPrecheckSnapshot {
  const sortedDel = [...new Set(s.delegatedKeys)].sort() as CadDelegateKey[];
  return {
    specVersion: 'cad_precheck_snapshot_v2',
    locale: s.locale,
    currency: s.currency,
    cadFee: s.cadFee,
    cadCreditNote: s.cadCreditNote,
    category: s.category,
    delegatedKeys: sortedDel,
    metalId: s.metalId,
    metalPurity: s.metalPurity,
    finish: s.finish,
    disallowedLowKaratBlocked: ['9K', '10K'],
    hasStones: s.hasStones,
    stoneSource: s.stoneSource,
    stoneLogic: s.stoneLogic,
    accentStyle: s.accentStyle,
    lineRows: s.lineRows,
    lineCoverage: s.lineCoverage,
    cut: s.cut,
    customCutName: s.customCutName,
    stoneCt: s.stoneCt,
    stoneMm: s.stoneMm,
    setting: s.setting,
    pearlType: s.pearlType,
    pearlShape: s.pearlShape,
    pearlMm: s.pearlMm,
    pearlMount: s.pearlMount,
    ringSizeHk: s.ringSizeHk,
    band: s.band,
    bandWidth: s.bandWidth,
    height: s.height,
    ringStacking: s.ringStacking,
    pendantSize: s.pendantSize,
    pendantOrient: s.pendantOrient,
    bail: s.bail,
    chainIncluded: s.chainIncluded,
    chain: s.chain,
    chainThickness: s.chainThickness,
    chainLen: s.chainLen,
    customChainSpec: s.customChainSpec,
    customChainLen: s.customChainLen,
    braceletStyle: s.braceletStyle,
    wristCm: s.wristCm,
    wristFitAdd: s.wristFitAdd,
    bangleInnerMm: s.bangleInnerMm,
    bangleShape: s.bangleShape,
    clasp: s.clasp,
    claspStones: s.claspStones,
    earPair: s.earPair,
    earSizeMm: s.earSizeMm,
    earBack: s.earBack,
    customDim: s.customDim,
    customBack: s.customBack,
    engravingMode: s.engravingMode,
    engravingPos: s.engravingPos,
    engravingFont: s.engravingFont,
    engravingText: s.engravingText,
    preservedSketchRequirements: normalizeStringList(s.preservedSketchRequirements),
    confirmed: s.confirmed.map((r) => ({
      slotKey: r.slotKey,
      label: r.label,
      value: r.value,
      ...(r.source ? { source: r.source } : {}),
    })),
    delegated: s.delegated.map((r) => ({
      slotKey: r.slotKey,
      label: r.label,
      value: r.value,
    })),
    productionConcernNote: s.productionConcernNote,
  };
}

export function buildCadPrecheckSnapshot(state: CadPrecheckState): CadPrecheckSnapshot {
  const pricing = getStudioPricing(state.locale);
  const { confirmed, delegated } = buildCadPrecheckSummary(state);
  const isDel = (k: CadDelegateKey) => Boolean(state.delegated[k]);
  const delegatedKeys = (Object.keys(state.delegated) as CadDelegateKey[])
    .filter((k) => Boolean(state.delegated[k]) && VALID_DELEGATE_KEYS.has(k))
    .sort();

  const stoneDel = isDel('stoneConfig');
  const keepStoneChild = (k: CadDelegateKey) => Boolean(state.confirmedFields[k]) && !isDel(k);
  const anyKeptStoneChild = stoneDel && STONE_CHILD_KEYS.some(keepStoneChild);
  const hasFaceted = !stoneDel && state.hasStones && state.stoneSource !== 'pearl';
  const hasPearl = !stoneDel && state.hasStones && state.stoneSource === 'pearl';
  const metrics = resolveActiveStoneMetrics(state);
  const metalObj = METALS.find((m) => m.id === state.metal) ?? METALS[0];
  const purity = metalObj.id.split('_')[0].toUpperCase() as '14K' | '18K' | 'PT950' | 'S925';
  const rs = RING_SIZES[state.ringSizeIdx] ?? RING_SIZES[2];
  const pm = PEARL_SCALES[state.pearlMmIdx] ?? PEARL_SCALES[1];

  return canonicalizeCadSnapshot({
    specVersion: 'cad_precheck_snapshot_v2',
    locale: state.locale,
    currency: pricing.currencyCode,
    cadFee: pricing.cadPrice,
    cadCreditNote: pricing.cadCreditNote,
    category: state.category,
    delegatedKeys,
    metalId: isDel('metal') ? null : state.metal,
    metalPurity: isDel('metal') ? null : purity,
    finish: isDel('finish') ? null : state.finish,
    disallowedLowKaratBlocked: ['9K', '10K'],
    hasStones: stoneDel ? (anyKeptStoneChild ? true : null) : state.hasStones,
    stoneSource: stoneDel ? null : state.hasStones ? state.stoneSource : 'none',
    stoneLogic: hasFaceted ? state.stoneLogic : null,
    accentStyle: hasFaceted && state.stoneLogic === 'center_plus_accent' ? state.accentStyle : null,
    lineRows: hasFaceted && state.stoneLogic === 'continuous_line' ? state.lineRows : null,
    lineCoverage:
      hasFaceted && state.stoneLogic === 'continuous_line' && state.category === 'ring'
        ? state.lineCoverage
        : null,
    cut: (hasFaceted || (stoneDel && keepStoneChild('cut'))) && !isDel('cut') ? state.cut : null,
    customCutName:
      (hasFaceted || (stoneDel && keepStoneChild('cut'))) && !isDel('cut') && state.cut === 'custom_cut'
        ? state.customCutName.trim() || null
        : null,
    stoneCt: (hasFaceted || (stoneDel && keepStoneChild('stoneSize'))) && !isDel('stoneSize') ? metrics.ct : null,
    stoneMm: (hasFaceted || (stoneDel && keepStoneChild('stoneSize'))) && !isDel('stoneSize') ? metrics.mm : null,
    setting: (hasFaceted || (stoneDel && keepStoneChild('setting'))) && !isDel('setting') ? state.setting : null,
    pearlType: hasPearl ? state.pearlType : null,
    pearlShape: (hasPearl || (stoneDel && keepStoneChild('pearlShape'))) && !isDel('pearlShape') ? state.pearlShape : null,
    pearlMm: (hasPearl || (stoneDel && keepStoneChild('pearlSize'))) && !isDel('pearlSize') ? pm.mm : null,
    pearlMount: (hasPearl || (stoneDel && keepStoneChild('pearlMount'))) && !isDel('pearlMount') ? state.pearlMount : null,
    ringSizeHk: state.category === 'ring' && !isDel('ringSize') ? rs.hk : null,
    band: state.category === 'ring' && !isDel('band') ? state.band : null,
    bandWidth: state.category === 'ring' && !isDel('band') ? state.bandWidth : null,
    height:
      state.category === 'ring' && (state.hasStones || stoneDel) && !isDel('height')
        ? state.height
        : null,
    ringStacking:
      state.category === 'ring' && (state.hasStones || stoneDel) && !isDel('height')
        ? state.ringStacking
        : null,
    pendantSize: state.category === 'pendant' && !isDel('pendantDims') ? state.pendantSize : null,
    pendantOrient: state.category === 'pendant' && !isDel('pendantDims') ? state.pendantOrient : null,
    bail: state.category === 'pendant' && !isDel('bail') ? state.bail : null,
    chainIncluded: state.category === 'pendant' ? state.chainIncluded : null,
    chain:
      state.category === 'pendant' && state.chainIncluded && !isDel('chain')
        ? state.chain
        : null,
    chainThickness:
      state.category === 'pendant' && state.chainIncluded && !isDel('chain')
        ? state.chainThickness
        : null,
    chainLen:
      state.category === 'pendant' && state.chainIncluded && !isDel('chain')
        ? state.chainLen
        : null,
    customChainSpec:
      state.category === 'pendant' && state.chainIncluded && !isDel('chain')
        ? state.customChainSpec.trim() || null
        : null,
    customChainLen:
      state.category === 'pendant' && state.chainIncluded && !isDel('chain')
        ? state.customChainLen.trim() || null
        : null,
    braceletStyle: state.category === 'bracelet' ? state.braceletStyle : null,
    wristCm:
      state.category === 'bracelet' && state.braceletStyle !== 'bangle' && !isDel('wrist')
        ? state.wristCm
        : null,
    wristFitAdd:
      state.category === 'bracelet' && state.braceletStyle !== 'bangle' && !isDel('wrist')
        ? state.wristFitAdd
        : null,
    bangleInnerMm:
      state.category === 'bracelet' && state.braceletStyle === 'bangle' && !isDel('wrist')
        ? state.bangleInnerMm
        : null,
    bangleShape:
      state.category === 'bracelet' && state.braceletStyle === 'bangle' && !isDel('wrist')
        ? state.bangleShape
        : null,
    clasp:
      (state.category === 'bracelet' ||
        (state.category === 'pendant' && state.chainIncluded)) &&
      !isDel('clasp')
        ? state.clasp
        : null,
    claspStones:
      state.category === 'bracelet' && state.braceletStyle !== 'bangle' && !isDel('claspStones')
        ? state.claspStones
        : null,
    earPair: state.category === 'earring' && !isDel('earConfig') ? state.earPair : null,
    earSizeMm: state.category === 'earring' && !isDel('earConfig') ? state.earSizeMm : null,
    earBack: state.category === 'earring' && !isDel('earBack') ? state.earBack : null,
    customDim:
      state.category === 'custom' && !isDel('customDims') ? state.customDim.trim() || null : null,
    customBack: state.category === 'custom' && !isDel('customBack') ? state.customBack : null,
    engravingMode: isDel('engraving') ? null : state.engravingMode,
    engravingPos: !isDel('engraving') && state.engravingMode === 'custom' ? state.engravingPos : null,
    engravingFont: !isDel('engraving') && state.engravingMode === 'custom' ? state.engravingFont : null,
    engravingText:
      !isDel('engraving') && state.engravingMode === 'custom'
        ? state.engravingText.trim() || null
        : null,
    preservedSketchRequirements: state.preservedSketchRequirements,
    confirmed,
    delegated,
    productionConcernNote: state.productionConcernNote.trim() || null,
  });
}

export function computeCadReceiptFingerprint(snapshot: CadPrecheckSnapshot): string {
  const str = JSON.stringify(canonicalizeCadSnapshot(snapshot));
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `CAD-${(h >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

export function buildJewelerHandoffPackage(opts: {
  snapshot: CadPrecheckSnapshot;
  receipt: string;
  locale: StudioLocale;
  sketchId?: string | null;
  assetId?: string | null;
  sketchTitle?: string | null;
  originalSketchContext?: CadOriginalSketchContext | null;
}): { briefSummaryLine: string; handoffText: string } {
  const { snapshot, receipt, locale, sketchId, assetId, sketchTitle, originalSketchContext } = opts;
  const isTw = locale === 'zh-TW';
  const summaryBits = [
    receipt,
    snapshot.category,
    snapshot.metalPurity ?? 'metal-delegated',
    snapshot.stoneSource === null
      ? 'stones-delegated'
      : snapshot.stoneSource !== 'none'
        ? snapshot.stoneSource
        : 'plain',
    snapshot.cadFee,
  ];
  const briefSummaryLine = summaryBits.join(' · ').slice(0, 600);

  const lines: string[] = [
    isTw
      ? `【NOVORA 內部起版交接清單 · ${receipt}】`
      : `[NOVORA Internal CAD Handoff Checklist · ${receipt}]`,
    `${isTw ? '預估 CAD 費用' : 'Castable 3D CAD Fee'}: ${snapshot.cadFee} (${snapshot.cadCreditNote})`,
    '',
    isTw ? '① 原稿依據（Approved Sketch Source）' : '1. Approved Sketch Source',
    `- ${isTw ? '作品名稱' : 'Title'}: ${sketchTitle?.trim() || (isTw ? '獨立規格預約' : 'Standalone Spec Folio')}`,
  ];
  if (sketchId) lines.push(`- ${isTw ? '手稿編號' : 'Sketch ID'}: ${sketchId}`);
  if (assetId) lines.push(`- ${isTw ? '原稿圖檔' : 'Asset URL'}: /api/studio-assets/${assetId}`);
  if (originalSketchContext?.storySummary) {
    lines.push(`- ${isTw ? '原始需求摘要' : 'Story Summary'}: ${originalSketchContext.storySummary}`);
  }
  if (originalSketchContext?.visualElements) {
    lines.push(`- ${isTw ? '視覺元素' : 'Visual Elements'}: ${originalSketchContext.visualElements}`);
  }
  if (originalSketchContext?.detailNotesSummary) {
    lines.push(`- ${isTw ? '手稿細節標註' : 'Sketch Callouts'}: ${originalSketchContext.detailNotesSummary}`);
  }
  if (originalSketchContext?.conversationText?.trim()) {
    lines.push(`- ${isTw ? '原始對話全文' : 'Client Verbatim Dialogue'}: ${originalSketchContext.conversationText.trim().slice(0, 1200)}`);
  }

  lines.push('', isTw ? '② 客戶已確認規格（Client-Locked Specifications）' : '2. Client-Locked Specifications');
  if (snapshot.confirmed.length > 0) {
    for (const r of snapshot.confirmed) {
      const srcTag = r.source === 'sketch' ? (isTw ? ' [帶自手稿]' : ' [from sketch]') : '';
      lines.push(`- ${r.label}: ${r.value}${srcTag}`);
    }
  } else {
    lines.push(isTw ? '- （僅鎖定品類，其餘交由工作室配置）' : '- (Only piece type locked)');
  }

  lines.push('', isTw ? '③ 委託 NOVORA 接管之工藝項（Studio-Owned Decisions）' : '3. Studio-Owned Craft Decisions');
  if (snapshot.delegated.length > 0) {
    for (const r of snapshot.delegated) {
      lines.push(`- ${r.label}: ${r.value}`);
    }
  } else {
    lines.push(isTw ? '- （無額外委託項）' : '- (No delegated items)');
  }
  lines.push(
    isTw
      ? '  ※ 交接原則：縮水率、拋光預留量、最小壁厚與爪徑由工藝端直接處理；僅在影響外觀、佩戴、價格或客戶原意時才回請客戶確認。'
      : '  * Policy: Casting shrinkage, polish allowance, and wall thickness are handled internally; only re-confirm if affecting look, comfort, price, or client intent.',
  );

  lines.push('', isTw ? '④ 原始特殊需求與客戶備註（Original Special Requirements）' : '4. Original Special Requirements & Notes');
  if (snapshot.preservedSketchRequirements.length > 0) {
    for (const req of snapshot.preservedSketchRequirements) {
      lines.push(`- ★ ${req}`);
    }
  }
  if (snapshot.productionConcernNote) {
    lines.push(`- ${isTw ? '客戶補充備註' : 'Client Note'}: ${snapshot.productionConcernNote}`);
  }
  if (snapshot.preservedSketchRequirements.length === 0 && !snapshot.productionConcernNote) {
    lines.push(isTw ? '- （無額外特殊備註）' : '- (None)');
  }

  lines.push('', isTw ? '⑤ 工藝處理與風險備忘（Craft Advisories & Auto-Handling）' : '5. Craft Advisories & Auto-Handling');
  const noteIssues = evaluateCraftIssuesFromFields({
    locale,
    category: snapshot.category,
    metal: snapshot.metalId,
    finish: snapshot.finish,
    hasStones: snapshot.hasStones,
    stoneSource: snapshot.stoneSource,
    stoneLogic: snapshot.stoneLogic,
    lineRows: snapshot.lineRows,
    cut: snapshot.cut,
    customCutName: snapshot.customCutName,
    stoneCt: snapshot.stoneCt,
    stoneMm: snapshot.stoneMm,
    stoneSizeValid: true,
    setting: snapshot.setting,
    pearlMount: snapshot.pearlMount,
    band: snapshot.band,
    bandWidth: snapshot.bandWidth,
    height: snapshot.height,
    ringStacking: snapshot.ringStacking,
    braceletStyle: snapshot.braceletStyle,
    clasp: snapshot.clasp,
    claspStones: snapshot.claspStones,
    engravingMode: snapshot.engravingMode,
    engravingText: snapshot.engravingText,
    delegated: Object.fromEntries(snapshot.delegatedKeys.map((k) => [k, true])),
  });
  for (const n of noteIssues.studioAutoNotes) lines.push(`- ${isTw ? '[自動工藝]' : '[Auto-Craft]'} ${n}`);
  for (const a of noteIssues.advisories) lines.push(`- ${isTw ? '[提醒]' : '[Advisory]'} ${a}`);
  lines.push(
    isTw
      ? '- [Stage 2 待補] 鎖定實石後回填實測「長 × 寬 × 總深 mm」與最終金重報價（實心／掏空方案），確認後方可噴蠟倒模。'
      : '- [Stage 2] Fill actual stone L x W x Depth (mm) and final metal weight/hollowing choice before wax printing.',
  );

  const stage2CheckByCategory: Record<CadCategory, string> = {
    ring: isTw
      ? '  - 戒臂寬度與最小壁厚確認：___ mm（建議壁厚 ≥ 1.2 mm）'
      : '  - Band width & min wall thickness: ___ mm (target >= 1.2 mm)',
    pendant: isTw
      ? '  - 吊環穿鏈內徑與鏈型編號核對：___ mm / 鏈款 ___'
      : '  - Bail clearance & chain code check: ___ mm / chain ___',
    bracelet: isTw
      ? '  - 成品內徑或總長與扣件安全保險核對：___'
      : '  - Finished length/inner mm & safety latch check: ___',
    earring: isTw
      ? '  - 底尖高度與耳針／外採耳迫實物核對：___'
      : '  - Culet clearance & post/ear-back (incl. sourced) check: ___',
    custom: isTw
      ? '  - 總長寬厚與背面固定件結構核對：___'
      : '  - Overall L x W x T & rear fastener check: ___',
  };
  lines.push(
    isTw
      ? '  [起版師 Stage 2 回填欄（噴蠟前確認）]'
      : '  [Stage 2 Modeler Sign-Off (Before Wax Print)]',
  );
  if (snapshot.hasStones !== false) {
    lines.push(
      isTw
        ? '  - 實石實測尺寸（長 × 寬 × 總深 mm）：___ × ___ × ___ mm'
        : '  - Measured stone L x W x Depth (mm): ___ x ___ x ___ mm',
    );
  }
  lines.push(stage2CheckByCategory[snapshot.category]);
  lines.push(
    isTw
      ? '  - 預估金重與結構報價：___ g（實心 / 背面掏空）'
      : '  - Est. metal weight & build: ___ g (solid / hollowed)',
  );

  return { briefSummaryLine, handoffText: lines.join('\n') };
}

export function formatCadSpecForInquiry(
  snapshot: CadPrecheckSnapshot,
  receipt: string,
  locale: StudioLocale,
): { briefSummaryLine: string; messageBlock: string } {
  const pkg = buildJewelerHandoffPackage({ snapshot, receipt, locale });
  return { briefSummaryLine: pkg.briefSummaryLine, messageBlock: pkg.handoffText };
}

function isEnumOrNull<T extends string>(val: unknown, valid: readonly T[]): val is T | null {
  return val === null || (typeof val === 'string' && valid.includes(val as T));
}

function isNumOrNull(val: unknown): val is number | null {
  return val === null || (typeof val === 'number' && Number.isFinite(val));
}

export function validateCadPrecheckPayload(raw: {
  cadSpec?: unknown;
  cadReceipt?: unknown;
}):
  | { ok: true; spec: CadPrecheckSnapshot; receipt: string }
  | { ok: false; error: string } {
  if (!raw.cadSpec || typeof raw.cadSpec !== 'object' || Array.isArray(raw.cadSpec)) {
    return { ok: false, error: 'Invalid CAD specification payload.' };
  }
  const receipt = typeof raw.cadReceipt === 'string' ? raw.cadReceipt.trim().toUpperCase() : '';
  if (!RECEIPT_PATTERN.test(receipt)) {
    return { ok: false, error: 'Invalid CAD receipt format.' };
  }
  const obj = raw.cadSpec as Record<string, unknown>;
  if (obj.specVersion !== 'cad_precheck_snapshot_v2') {
    return { ok: false, error: 'Unsupported CAD specification version.' };
  }
  if (obj.locale !== 'zh-TW' && obj.locale !== 'en') {
    return { ok: false, error: 'Invalid locale in CAD specification.' };
  }
  const locale: StudioLocale = obj.locale;
  const pricing = getStudioPricing(locale);
  if (obj.currency !== pricing.currencyCode || obj.cadFee !== pricing.cadPrice) {
    return { ok: false, error: 'Currency or CAD fee mismatch for locale.' };
  }
  if (obj.cadCreditNote !== pricing.cadCreditNote) {
    return { ok: false, error: 'CAD credit note mismatch for locale.' };
  }
  if (typeof obj.category !== 'string' || !VALID_CATEGORIES.has(obj.category)) {
    return { ok: false, error: 'Invalid jewelry category in CAD specification.' };
  }
  const category = obj.category as CadCategory;

  if (!Array.isArray(obj.delegatedKeys)) {
    return { ok: false, error: 'delegatedKeys must be an array.' };
  }
  const delSet = new Set<CadDelegateKey>();
  for (const k of obj.delegatedKeys) {
    if (typeof k !== 'string' || !VALID_DELEGATE_KEYS.has(k)) {
      return { ok: false, error: `Invalid delegated key: ${String(k)}` };
    }
    delSet.add(k as CadDelegateKey);
  }
  const isDel = (k: CadDelegateKey) => delSet.has(k);

  // Metal & strict 9K/10K ban + delegated null consistency
  const validMetalIds = METALS.map((m) => m.id);
  if (isDel('metal')) {
    if (obj.metalId !== null || obj.metalPurity !== null) {
      return { ok: false, error: 'Delegated metal must have null metalId and metalPurity.' };
    }
  } else {
    if (typeof obj.metalId !== 'string' || !validMetalIds.includes(obj.metalId as CadMetalId)) {
      return { ok: false, error: 'Missing or invalid metalId.' };
    }
    const expectedPurity = (obj.metalId as string).split('_')[0].toUpperCase();
    if (
      typeof obj.metalPurity !== 'string' ||
      !VALID_PURITIES.has(obj.metalPurity) ||
      obj.metalPurity !== expectedPurity
    ) {
      return {
        ok: false,
        error: 'Disallowed or mismatched metalPurity. Only 14K, 18K, PT950, or S925 are accepted.',
      };
    }
  }

  const validFinishIds = FINISHES.map((f) => f.id);
  if (isDel('finish')) {
    if (obj.finish !== null) return { ok: false, error: 'Delegated finish must be null.' };
  } else if (typeof obj.finish !== 'string' || !validFinishIds.includes(obj.finish as CadFinishId)) {
    return { ok: false, error: 'Missing or invalid surface finish.' };
  }

  // Stone configuration (now also delegatable!)
  const validSources: readonly (CadStoneSource | 'none')[] = [
    'lab_diamond',
    'natural_diamond',
    'sapphire',
    'emerald',
    'pearl',
    'none',
  ];
  let hasStones: boolean | null = null;
  let stoneSource: CadStoneSource | 'none' | null = null;
  const preservedStoneChildren: CadDelegateKey[] = [];
  if (isDel('stoneConfig')) {
    if (
      obj.stoneSource !== null ||
      obj.stoneLogic !== null ||
      obj.accentStyle !== null ||
      obj.lineRows !== null ||
      obj.lineCoverage !== null ||
      obj.pearlType !== null
    ) {
      return { ok: false, error: 'Delegated stoneConfig must nullify stoneSource, logic, and pearlType.' };
    }
    const hasPreservedFacetedChild =
      obj.cut !== null || obj.stoneCt !== null || obj.stoneMm !== null || obj.setting !== null;
    const hasPreservedPearlChild =
      obj.pearlShape !== null || obj.pearlMm !== null || obj.pearlMount !== null;
    if (hasPreservedFacetedChild && hasPreservedPearlChild) {
      return { ok: false, error: 'Delegated stoneConfig cannot mix faceted and pearl child fields.' };
    }
    if (hasPreservedFacetedChild || hasPreservedPearlChild) {
      if (obj.hasStones !== true) {
        return { ok: false, error: 'Delegated stoneConfig with preserved child specs requires hasStones=true.' };
      }
      if (obj.cut !== null) {
        if (isDel('cut')) return { ok: false, error: 'Delegated cut must be null.' };
        preservedStoneChildren.push('cut');
      }
      if (obj.stoneCt !== null || obj.stoneMm !== null) {
        if (isDel('stoneSize')) return { ok: false, error: 'Delegated stoneSize must be null.' };
        if (typeof obj.stoneMm === 'number' && (obj.stoneMm < 1.0 || obj.stoneMm > 25.0)) {
          return { ok: false, error: 'Out-of-range stoneMm (1.0–25.0 mm).' };
        }
        if (typeof obj.stoneCt === 'number' && (obj.stoneCt < 0.05 || obj.stoneCt > 20.0)) {
          return { ok: false, error: 'Out-of-range stoneCt (0.05–20.00 ct).' };
        }
        preservedStoneChildren.push('stoneSize');
      }
      if (obj.setting !== null) {
        if (isDel('setting')) return { ok: false, error: 'Delegated setting must be null.' };
        preservedStoneChildren.push('setting');
      }
      if (obj.pearlShape !== null) {
        if (isDel('pearlShape')) return { ok: false, error: 'Delegated pearlShape must be null.' };
        preservedStoneChildren.push('pearlShape');
      }
      if (obj.pearlMm !== null) {
        if (isDel('pearlSize')) return { ok: false, error: 'Delegated pearlSize must be null.' };
        if (typeof obj.pearlMm === 'number' && (obj.pearlMm < 2 || obj.pearlMm > 25)) {
          return { ok: false, error: 'Invalid pearlMm.' };
        }
        preservedStoneChildren.push('pearlSize');
      }
      if (obj.pearlMount !== null) {
        if (isDel('pearlMount')) return { ok: false, error: 'Delegated pearlMount must be null.' };
        preservedStoneChildren.push('pearlMount');
      }
      hasStones = true;
      stoneSource = null;
    } else if (obj.hasStones !== null) {
      return { ok: false, error: 'Delegated stoneConfig must nullify hasStones when no child specs are preserved.' };
    }
  } else {
    if (typeof obj.hasStones !== 'boolean') {
      return { ok: false, error: 'hasStones must be a boolean.' };
    }
    hasStones = obj.hasStones;
    if (
      typeof obj.stoneSource !== 'string' ||
      !validSources.includes(obj.stoneSource as CadStoneSource | 'none')
    ) {
      return { ok: false, error: 'Invalid stoneSource.' };
    }
    stoneSource = obj.stoneSource as CadStoneSource | 'none';
    if (!hasStones && stoneSource !== 'none') {
      return { ok: false, error: 'stoneSource must be "none" when hasStones is false.' };
    }
    if (hasStones && stoneSource === 'none') {
      return { ok: false, error: 'stoneSource cannot be "none" when hasStones is true.' };
    }
  }

  if (!isEnumOrNull(obj.stoneLogic, ['solitaire', 'center_plus_accent', 'continuous_line'] as const)) {
    return { ok: false, error: 'Invalid stoneLogic.' };
  }
  if (!isEnumOrNull(obj.accentStyle, ['shoulder_pave', 'halo', 'trilogy', 'none'] as const)) {
    return { ok: false, error: 'Invalid accentStyle.' };
  }
  if (!isEnumOrNull(obj.lineRows, ['single', 'double'] as const)) {
    return { ok: false, error: 'Invalid lineRows.' };
  }
  if (!isEnumOrNull(obj.lineCoverage, ['full', 'half'] as const)) {
    return { ok: false, error: 'Invalid lineCoverage.' };
  }
  if (!isEnumOrNull(obj.cut, CUTS.map((c) => c.id))) return { ok: false, error: 'Invalid cut.' };
  if (!isEnumOrNull(obj.setting, SETTINGS.map((s) => s.id))) return { ok: false, error: 'Invalid setting.' };
  if (!isEnumOrNull(obj.pearlType, PEARL_TYPES.map((p) => p.id))) return { ok: false, error: 'Invalid pearlType.' };
  if (!isEnumOrNull(obj.pearlShape, PEARL_SHAPES.map((p) => p.id))) return { ok: false, error: 'Invalid pearlShape.' };
  if (!isEnumOrNull(obj.pearlMount, PEARL_MOUNTS.map((p) => p.id))) return { ok: false, error: 'Invalid pearlMount.' };
  if (!isEnumOrNull(obj.band, BANDS.map((b) => b.id))) return { ok: false, error: 'Invalid band.' };
  if (!isEnumOrNull(obj.bandWidth, BAND_WIDTH_OPTIONS)) return { ok: false, error: 'Invalid bandWidth.' };
  if (!isEnumOrNull(obj.height, HEIGHTS.map((h) => h.id))) return { ok: false, error: 'Invalid height.' };
  if (!isEnumOrNull(obj.ringStacking, ['solo', 'flush'] as const)) return { ok: false, error: 'Invalid ringStacking.' };
  if (!isEnumOrNull(obj.pendantSize, ['8mm', '15mm', '22mm+'] as const)) return { ok: false, error: 'Invalid pendantSize.' };
  if (!isEnumOrNull(obj.pendantOrient, ['vertical', 'horizontal'] as const)) return { ok: false, error: 'Invalid pendantOrient.' };
  if (!isEnumOrNull(obj.bail, BAILS.map((b) => b.id))) return { ok: false, error: 'Invalid bail.' };
  if (obj.chainIncluded !== null && typeof obj.chainIncluded !== 'boolean') {
    return { ok: false, error: 'Invalid chainIncluded.' };
  }
  if (!isEnumOrNull(obj.chain, CHAINS.map((c) => c.id))) return { ok: false, error: 'Invalid chain.' };
  if (!isEnumOrNull(obj.chainThickness, ['1.0mm', '1.3mm', '1.8mm+'] as const)) return { ok: false, error: 'Invalid chainThickness.' };
  if (!isEnumOrNull(obj.chainLen, ['40+5cm', '45cm', '50+5cm', '60cm'] as const)) return { ok: false, error: 'Invalid chainLen.' };
  if (!isEnumOrNull(obj.braceletStyle, ['tennis', 'link', 'bangle'] as const)) return { ok: false, error: 'Invalid braceletStyle.' };
  if (!isEnumOrNull(obj.bangleShape, ['oval', 'round'] as const)) return { ok: false, error: 'Invalid bangleShape.' };
  if (!isEnumOrNull(obj.clasp, CLASPS.map((c) => c.id))) return { ok: false, error: 'Invalid clasp.' };
  if (!isEnumOrNull(obj.claspStones, ['set', 'plain', 'none'] as const)) return { ok: false, error: 'Invalid claspStones.' };
  if (!isEnumOrNull(obj.earPair, ['matching', 'asymmetric', 'single'] as const)) return { ok: false, error: 'Invalid earPair.' };
  if (!isEnumOrNull(obj.earSizeMm, ['5-7mm', '8-12mm', '15-25mm', '30mm+'] as const)) return { ok: false, error: 'Invalid earSizeMm.' };
  if (!isEnumOrNull(obj.earBack, EAR_BACKS.map((e) => e.id))) return { ok: false, error: 'Invalid earBack.' };
  if (!isEnumOrNull(obj.customBack, CUSTOM_BACKS.map((b) => b.id))) return { ok: false, error: 'Invalid customBack.' };
  if (!isEnumOrNull(obj.engravingMode, ['none', 'custom', 'brand'] as const)) return { ok: false, error: 'Invalid engravingMode.' };
  if (!isEnumOrNull(obj.engravingFont, ['serif', 'sans', 'script'] as const)) return { ok: false, error: 'Invalid engravingFont.' };
  if (
    !isNumOrNull(obj.stoneCt) ||
    !isNumOrNull(obj.stoneMm) ||
    !isNumOrNull(obj.pearlMm) ||
    !isNumOrNull(obj.ringSizeHk) ||
    !isNumOrNull(obj.wristCm) ||
    !isNumOrNull(obj.wristFitAdd) ||
    !isNumOrNull(obj.bangleInnerMm)
  ) {
    return { ok: false, error: 'Invalid numeric dimension field.' };
  }

  if (!isDel('stoneConfig')) {
    const hasFaceted = hasStones === true && stoneSource !== 'pearl';
    const hasPearl = hasStones === true && stoneSource === 'pearl';
    if (!hasStones) {
      if (
        obj.stoneLogic !== null ||
        obj.cut !== null ||
        obj.stoneCt !== null ||
        obj.stoneMm !== null ||
        obj.setting !== null ||
        obj.pearlType !== null ||
        obj.pearlShape !== null ||
        obj.pearlMm !== null ||
        obj.pearlMount !== null
      ) {
        return { ok: false, error: 'Plain metal specs cannot include stone or pearl fields.' };
      }
    } else if (hasPearl) {
      if (obj.stoneLogic !== null || obj.cut !== null || obj.stoneCt !== null || obj.stoneMm !== null || obj.setting !== null) {
        return { ok: false, error: 'Pearl specs cannot include faceted stone fields.' };
      }
      if (obj.pearlType === null) return { ok: false, error: 'Missing pearlType.' };
      if (!isDel('pearlShape') && obj.pearlShape === null) return { ok: false, error: 'Missing pearlShape.' };
      if (!isDel('pearlSize') && (obj.pearlMm === null || obj.pearlMm < 2 || obj.pearlMm > 25)) {
        return { ok: false, error: 'Missing or invalid pearlMm.' };
      }
      if (!isDel('pearlMount') && obj.pearlMount === null) return { ok: false, error: 'Missing pearlMount.' };
    } else if (hasFaceted) {
      if (obj.pearlType !== null || obj.pearlShape !== null || obj.pearlMm !== null || obj.pearlMount !== null) {
        return { ok: false, error: 'Faceted stone specs cannot include pearl fields.' };
      }
      if (obj.stoneLogic === null) return { ok: false, error: 'Missing stoneLogic.' };
      if (obj.stoneLogic === 'continuous_line' && obj.lineRows === null) {
        return { ok: false, error: 'Missing lineRows for continuous_line.' };
      }
      if (obj.stoneLogic === 'continuous_line' && category === 'ring' && obj.lineCoverage === null) {
        return { ok: false, error: 'Missing lineCoverage for ring continuous_line.' };
      }
      if (!isDel('cut') && obj.cut === null) return { ok: false, error: 'Missing cut.' };
      if (!isDel('setting') && obj.setting === null) return { ok: false, error: 'Missing setting.' };
      if (!isDel('stoneSize')) {
        if (obj.stoneMm === null || obj.stoneMm < 1.0 || obj.stoneMm > 25.0) {
          return { ok: false, error: 'Missing or out-of-range stoneMm (1.0–25.0 mm).' };
        }
        if (obj.stoneCt !== null && (obj.stoneCt < 0.05 || obj.stoneCt > 20.0)) {
          return { ok: false, error: 'Out-of-range stoneCt (0.05–20.00 ct).' };
        }
      } else if (obj.stoneCt !== null || obj.stoneMm !== null) {
        return { ok: false, error: 'Delegated stoneSize must have null stoneCt and stoneMm.' };
      }
    }
  }

  // Category-specific required checks
  if (category === 'ring') {
    if (!isDel('ringSize') && (obj.ringSizeHk === null || !RING_SIZES.some((r) => r.hk === obj.ringSizeHk))) {
      return { ok: false, error: 'Missing or invalid ringSizeHk.' };
    }
    if (!isDel('band') && (obj.band === null || obj.bandWidth === null)) {
      return { ok: false, error: 'Missing ring band or bandWidth.' };
    }
    const ringNeedsHeight = hasStones === true || isDel('stoneConfig');
    if (ringNeedsHeight && !isDel('height') && (obj.height === null || obj.ringStacking === null)) {
      return { ok: false, error: 'Missing ring height or ringStacking.' };
    }
  } else if (category === 'pendant') {
    if (isDel('pendantDims')) {
      if (obj.pendantSize !== null || obj.pendantOrient !== null) {
        return { ok: false, error: 'Delegated pendantDims must be null.' };
      }
    } else if (obj.pendantSize === null || obj.pendantOrient === null) {
      return { ok: false, error: 'Missing pendant dimensions.' };
    }
    if (typeof obj.chainIncluded !== 'boolean') {
      return { ok: false, error: 'Missing pendant chainIncluded.' };
    }
    if (obj.chainIncluded) {
      if (!isDel('chain') && (obj.chain === null || obj.chainThickness === null || obj.chainLen === null)) {
        return { ok: false, error: 'Missing chain details.' };
      }
      if (!isDel('clasp') && obj.clasp === null) return { ok: false, error: 'Missing necklace clasp.' };
    }
    if (!isDel('bail') && obj.bail === null) return { ok: false, error: 'Missing pendant bail.' };
  } else if (category === 'bracelet') {
    if (obj.braceletStyle === null) return { ok: false, error: 'Missing braceletStyle.' };
    if (obj.braceletStyle === 'bangle') {
      if (!isDel('wrist') && (obj.bangleInnerMm === null || obj.bangleInnerMm < 52 || obj.bangleInnerMm > 64 || obj.bangleShape === null)) {
        return { ok: false, error: 'Missing or invalid bangle inner diameter / shape.' };
      }
      if (!isDel('clasp') && obj.clasp === null) return { ok: false, error: 'Missing bangle closure.' };
      if (obj.claspStones === 'set') return { ok: false, error: 'Bangle cannot have stone-set bracelet clasp.' };
    } else {
      if (!isDel('wrist') && (obj.wristCm === null || obj.wristCm < 13 || obj.wristCm > 20 || obj.wristFitAdd === null)) {
        return { ok: false, error: 'Missing or invalid bracelet wrist measurement.' };
      }
      if (!isDel('clasp') && obj.clasp === null) return { ok: false, error: 'Missing bracelet clasp.' };
      if (!isDel('claspStones') && obj.claspStones !== 'set' && obj.claspStones !== 'plain') {
        return { ok: false, error: 'Missing bracelet claspStones.' };
      }
    }
  } else if (category === 'earring') {
    if (!isDel('earConfig') && (obj.earPair === null || obj.earSizeMm === null)) {
      return { ok: false, error: 'Missing earring pair or size.' };
    }
    if (!isDel('earBack') && obj.earBack === null) return { ok: false, error: 'Missing earBack.' };
  } else {
    if (!isDel('customDims') && (typeof obj.customDim !== 'string' || !obj.customDim.trim())) {
      return { ok: false, error: 'Missing custom piece dimensions.' };
    }
    if (!isDel('customBack') && obj.customBack === null) return { ok: false, error: 'Missing customBack.' };
  }

  // Engraving checks
  const engText = typeof obj.engravingText === 'string' ? obj.engravingText.trim() : null;
  if (isDel('engraving')) {
    if (obj.engravingMode !== null || engText !== null) {
      return { ok: false, error: 'Delegated engraving must be null.' };
    }
  } else {
    if (obj.engravingMode === null) return { ok: false, error: 'Missing engravingMode.' };
    if (obj.engravingMode === 'custom') {
      if (!engText) return { ok: false, error: 'Custom engraving text cannot be empty.' };
    } else if (engText !== null) {
      return { ok: false, error: 'Non-custom engraving cannot include engravingText.' };
    }
  }

  const craftIssues = evaluateCraftIssuesFromFields({
    locale,
    category,
    metal: obj.metalId as CadMetalId | null,
    finish: obj.finish as CadFinishId | null,
    hasStones,
    stoneSource,
    stoneLogic: obj.stoneLogic as CadStoneLogic | null,
    lineRows: obj.lineRows as CadLineRows | null,
    cut: obj.cut as CadCutId | null,
    customCutName: typeof obj.customCutName === 'string' ? obj.customCutName : null,
    stoneCt: obj.stoneCt,
    stoneMm: obj.stoneMm,
    stoneSizeValid: true,
    setting: obj.setting as CadSettingId | null,
    pearlMount: obj.pearlMount as CadPearlMountId | null,
    band: obj.band as CadBandId | null,
    bandWidth: obj.bandWidth as CadBandWidth | null,
    height: obj.height as CadHeightId | null,
    ringStacking: obj.ringStacking as CadRingStacking | null,
    braceletStyle: obj.braceletStyle as CadBraceletStyle | null,
    clasp: obj.clasp as CadClaspId | null,
    claspStones: obj.claspStones as CadClaspStones | null,
    engravingMode: obj.engravingMode as CadEngravingMode | null,
    engravingText: engText,
    delegated: Object.fromEntries([...delSet].map((k) => [k, true])),
  });
  if (craftIssues.blocking.length > 0) {
    return { ok: false, error: craftIssues.blocking[0] };
  }

  const parseRows = (val: unknown): CadSpecRow[] | null => {
    if (!Array.isArray(val)) return null;
    const rows: CadSpecRow[] = [];
    for (const item of val.slice(0, 40)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
      const rec = item as Record<string, unknown>;
      if (typeof rec.slotKey !== 'string' || typeof rec.label !== 'string' || typeof rec.value !== 'string') {
        return null;
      }
      rows.push({
        slotKey: rec.slotKey as CadSlotKey,
        label: rec.label,
        value: rec.value,
        ...(rec.source === 'user' || rec.source === 'sketch' ? { source: rec.source } : {}),
      });
    }
    return rows;
  };
  const confirmed = parseRows(obj.confirmed);
  const delegated = parseRows(obj.delegated);
  if (!confirmed || !delegated) {
    return { ok: false, error: 'Malformed confirmed or delegated rows.' };
  }

  const requiredSlots = getRequiredSlotKeys({
    category,
    hasStones: Boolean(hasStones),
    stoneSource: (hasStones && stoneSource && stoneSource !== 'none' ? stoneSource : 'lab_diamond') as CadStoneSource,
    chainIncluded: Boolean(obj.chainIncluded),
    braceletStyle: (obj.braceletStyle as CadBraceletStyle | null) ?? 'tennis',
    delegated: Object.fromEntries([...delSet].map((k) => [k, true])),
    ...(isDel('stoneConfig') && preservedStoneChildren.length > 0 ? { preservedStoneChildren } : {}),
  });
  const coveredSlots = new Set<string>([
    ...confirmed.map((r) => r.slotKey),
    ...delegated.map((r) => r.slotKey),
  ]);
  for (const slot of requiredSlots) {
    if (!coveredSlots.has(slot)) {
      return { ok: false, error: `Missing required confirmed/delegated slot: ${slot}` };
    }
  }

  const canonical = canonicalizeCadSnapshot({
    specVersion: 'cad_precheck_snapshot_v2',
    locale,
    currency: pricing.currencyCode,
    cadFee: pricing.cadPrice,
    cadCreditNote: pricing.cadCreditNote,
    category,
    delegatedKeys: [...delSet],
    metalId: obj.metalId as CadMetalId | null,
    metalPurity: obj.metalPurity as '14K' | '18K' | 'PT950' | 'S925' | null,
    finish: obj.finish as CadFinishId | null,
    disallowedLowKaratBlocked: ['9K', '10K'],
    hasStones,
    stoneSource,
    stoneLogic: obj.stoneLogic as CadStoneLogic | null,
    accentStyle: obj.accentStyle as CadAccentStyle | null,
    lineRows: obj.lineRows as CadLineRows | null,
    lineCoverage: obj.lineCoverage as CadLineCoverage | null,
    cut: obj.cut as CadCutId | null,
    customCutName: typeof obj.customCutName === 'string' ? obj.customCutName : null,
    stoneCt: obj.stoneCt,
    stoneMm: obj.stoneMm,
    setting: obj.setting as CadSettingId | null,
    pearlType: obj.pearlType as CadPearlTypeId | null,
    pearlShape: obj.pearlShape as CadPearlShapeId | null,
    pearlMm: obj.pearlMm,
    pearlMount: obj.pearlMount as CadPearlMountId | null,
    ringSizeHk: obj.ringSizeHk,
    band: obj.band as CadBandId | null,
    bandWidth: obj.bandWidth as CadBandWidth | null,
    height: obj.height as CadHeightId | null,
    ringStacking: obj.ringStacking as CadRingStacking | null,
    pendantSize: obj.pendantSize as CadPendantSize | null,
    pendantOrient: obj.pendantOrient as CadPendantOrient | null,
    bail: obj.bail as CadBailId | null,
    chainIncluded: obj.chainIncluded as boolean | null,
    chain: obj.chain as CadChainId | null,
    chainThickness: obj.chainThickness as CadChainThickness | null,
    chainLen: obj.chainLen as CadChainLen | null,
    customChainSpec: typeof obj.customChainSpec === 'string' && obj.customChainSpec.trim() ? obj.customChainSpec.trim().slice(0, 60) : null,
    customChainLen: typeof obj.customChainLen === 'string' && obj.customChainLen.trim() ? obj.customChainLen.trim().slice(0, 60) : null,
    braceletStyle: obj.braceletStyle as CadBraceletStyle | null,
    wristCm: obj.wristCm,
    wristFitAdd: obj.wristFitAdd,
    bangleInnerMm: obj.bangleInnerMm,
    bangleShape: obj.bangleShape as CadBangleShape | null,
    clasp: obj.clasp as CadClaspId | null,
    claspStones: obj.claspStones as CadClaspStones | null,
    earPair: obj.earPair as CadEarPair | null,
    earSizeMm: obj.earSizeMm as CadEarSize | null,
    earBack: obj.earBack as CadEarBackId | null,
    customDim: typeof obj.customDim === 'string' ? obj.customDim : null,
    customBack: obj.customBack as CadCustomBackId | null,
    engravingMode: obj.engravingMode as CadEngravingMode | null,
    engravingPos: typeof obj.engravingPos === 'string' ? obj.engravingPos : null,
    engravingFont: obj.engravingFont as CadEngravingFont | null,
    engravingText: engText,
    preservedSketchRequirements: normalizeStringList(obj.preservedSketchRequirements),
    confirmed,
    delegated,
    productionConcernNote:
      typeof obj.productionConcernNote === 'string' && obj.productionConcernNote.trim()
        ? obj.productionConcernNote.trim().slice(0, 200)
        : null,
  });

  const expectedReceipt = computeCadReceiptFingerprint(canonical);
  if (expectedReceipt !== receipt) {
    return { ok: false, error: 'CAD receipt fingerprint does not match specification contents.' };
  }

  return { ok: true, spec: canonical, receipt };
}
