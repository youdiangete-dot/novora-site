import { getStudioPricing } from './pricing';
import type { SketchBriefForGuard } from './sketch-guardrails';
import type { StudioLocale } from './style-archetypes';

export type CadCategory = 'ring' | 'pendant' | 'bracelet' | 'earring' | 'custom';
export type CadMetalId =
  | '14k_yellow'
  | '18k_yellow'
  | '14k_white'
  | '18k_white'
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
  | 'cushion';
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
export type CadBandWidth = '1.5-1.8mm' | '2.0-2.5mm' | '3.0-5.0mm' | '6mm+';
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
  | 'clip';
export type CadEarSize = '5-7mm' | '8-12mm' | '15-25mm' | '30mm+';
export type CadCustomBackId = 'brooch_pin' | 'lapel_clutch' | 'cufflink_t' | 'magnet';
export type CadEngravingMode = 'none' | 'custom' | 'brand';
export type CadEngravingFont = 'serif' | 'sans' | 'script';

export type CadDelegateKey =
  | 'metal'
  | 'finish'
  | 'cut'
  | 'stoneSize'
  | 'setting'
  | 'pearlShape'
  | 'pearlSize'
  | 'pearlMount'
  | 'ringSize'
  | 'band'
  | 'height'
  | 'bail'
  | 'chain'
  | 'clasp'
  | 'wrist'
  | 'earBack'
  | 'customBack'
  | 'engraving';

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
  stoneScaleIdx: number;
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
  productionConcernNote: string;
  delegated: Partial<Record<CadDelegateKey, boolean>>;
};

export type CadSpecRow = {
  label: string;
  value: string;
};

export type CadPrecheckIssues = {
  blocking: string[];
  advisories: string[];
};

export type CadPrecheckSnapshot = {
  specVersion: 'cad_precheck_snapshot_v1';
  locale: StudioLocale;
  currency: 'TWD' | 'USD';
  cadFee: string;
  cadCreditNote: string;
  category: CadCategory;
  metalPurity: string;
  disallowedLowKaratBlocked: readonly ['9K', '10K'];
  stoneSource: CadStoneSource | 'none';
  stoneLogic: CadStoneLogic | null;
  accentStyle: CadAccentStyle | null;
  lineRows: CadLineRows | null;
  lineCoverage: CadLineCoverage | null;
  setting: CadSettingId | null;
  pearlMount: CadPearlMountId | null;
  chainThickness: CadChainThickness | null;
  clasp: CadClaspId | null;
  claspStones: CadClaspStones | null;
  engravingMode: CadEngravingMode;
  engravingPos: string | null;
  engravingFont: CadEngravingFont | null;
  engravingText: string | null;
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

// Map logical tile keys to physical WebP filenames in public/novora/cad-atelier/
export function getCadTileUrl(imgKey: string): string {
  const filename = imgKey === 'chain_tennis' ? 'clasp_hidden' : imgKey;
  return `${CAD_ATELIER_BASE}/${filename}.webp`;
}

export function getCutOverlayUrl(cut: CadCutId): string {
  return `${CAD_ATELIER_BASE}/cut_${cut}_ov.webp`;
}

export function getPearlOverlayUrl(shape: CadPearlShapeId): string {
  return `${CAD_ATELIER_BASE}/pearl_${shape}_ov.webp`;
}

export const POINTED_CUTS: ReadonlySet<CadCutId> = new Set(['pear', 'marquise', 'princess']);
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
  { ct: '0.30', mm: 4.3, zh: '日常微光', en: 'Whisper sparkle' },
  { ct: '0.50', mm: 5.1, zh: '經典耐看', en: 'Quiet classic' },
  { ct: '0.70', mm: 5.7, zh: '優雅平衡', en: 'Graceful balance' },
  { ct: '1.00', mm: 6.5, zh: '主石黃金比', en: 'Atelier signature' },
  { ct: '1.50', mm: 7.3, zh: '醒目焦點', en: 'Luminous statement' },
  { ct: '2.00', mm: 8.1, zh: '奢華視覺', en: 'Grand solitaire' },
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
];

export const SETTINGS: readonly CadOptionItem<CadSettingId>[] = [
  { id: '4prong', img: 'set_4prong', zh: '經典四爪', en: '4-Prong Basket', tipZh: '進光最多 · 輕盈通透', tipEn: 'Airy open gallery light' },
  { id: '6prong', img: 'set_6prong', zh: '經典六爪', en: '6-Prong Crown', tipZh: '圓潤皇冠 · 最為穩固', tipEn: 'Classic secure round crown' },
  { id: 'vprong', img: 'set_vprong', zh: 'V 爪護尖', en: 'V-Prong / Claw', tipZh: '限水滴・馬眼・公主方', tipEn: 'Pointed cuts only' },
  { id: 'bezel_full', img: 'set_bezel_full', zh: '全包鑲', en: 'Full Bezel', tipZh: '最為穩固 · 絕不勾毛衣', tipEn: 'Zero snag, sleek security' },
  { id: 'bezel_half', img: 'set_bezel_half', zh: '半包鑲', en: 'Half Bezel', tipZh: '現代留白 · 側面通透', tipEn: 'Open sides, clean frame' },
  { id: 'channel', img: 'set_channel', zh: '軌道夾鑲', en: 'Channel Set', tipZh: '邊緣平整 · 排鑽俐落', tipEn: 'Flush smooth stone ribbon' },
  { id: 'pave', img: 'set_pave', zh: '微釘密鑲', en: 'Micro-Pavé', tipZh: '細密鋪滿 · 流光溢彩', tipEn: 'Velvet continuous sparkle' },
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
];

export const CUSTOM_BACKS: readonly CadOptionItem<CadCustomBackId>[] = [
  { id: 'brooch_pin', img: 'back_pin', zh: '安全旋轉別針', en: 'Safety Brooch Pin', tipZh: '胸針／帽飾穩固防脫', tipEn: 'Rotating safety C-catch' },
  { id: 'lapel_clutch', img: 'back_lapel', zh: '領針蝴蝶扣', en: 'Lapel Tack Clutch', tipZh: '西裝領針／細緻徽章', tipEn: 'Neat flat tack backing' },
  { id: 'cufflink_t', img: 'back_cufflink', zh: '袖口 T 字活桿', en: 'Cufflink Whaleback', tipZh: '襯衫袖口經典翻轉', tipEn: 'Classic swivel T-bar' },
  { id: 'magnet', img: 'back_magnet', zh: '雙磁吸背扣', en: 'Twin Magnetic Clasp', tipZh: '不傷絲綢針織面料', tipEn: 'Zero pinholes on fine fabric' },
];

const VALID_CATEGORIES: ReadonlySet<string> = new Set(['ring', 'pendant', 'bracelet', 'earring', 'custom']);
const VALID_PURITIES: ReadonlySet<string> = new Set(['14K', '18K', 'PT950', 'S925']);
const RECEIPT_PATTERN = /^CAD-[A-Z0-9]{8}$/;

const t = (locale: StudioLocale, zh: string, en: string) => (locale === 'zh-TW' ? zh : en);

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
    if (s.id === 'vprong' && !POINTED_CUTS.has(state.cut)) return false;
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

export function sanitizeCadPrecheckState(input: CadPrecheckState): CadPrecheckState {
  const next: CadPrecheckState = {
    ...input,
    delegated: { ...input.delegated },
  };
  if (next.setting === 'vprong' && !POINTED_CUTS.has(next.cut)) {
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

export function createDefaultCadPrecheckState(opts?: {
  locale?: StudioLocale;
  brief?: SketchBriefForGuard | null;
}): CadPrecheckState {
  const locale: StudioLocale = opts?.locale === 'en' ? 'en' : 'zh-TW';
  const brief = opts?.brief ?? null;
  const hay = [
    brief?.title,
    brief?.storySummary,
    brief?.visualElements,
    brief?.visualPromptEn,
    brief?.conversationText,
  ]
    .filter(Boolean)
    .join(' ');
  const low = hay.toLowerCase();

  let category: CadCategory = 'ring';
  if (brief?.category && VALID_CATEGORIES.has(brief.category)) {
    category = brief.category;
  }

  // Strictly only 14K / 18K / PT950 / S925 (never 9K / 10K)
  let metal: CadMetalId = '14k_yellow';
  if (brief?.tone === 'rose_gold' || /玫瑰金|rose\s*gold/i.test(hay)) {
    metal = '18k_rose';
  } else if (/\bpt\s*950\b|鉑金|platinum/i.test(hay)) {
    metal = 'pt950';
  } else if (/\bs?925\b|純銀|sterling\s*silver/i.test(hay)) {
    metal = 's925';
  } else if (brief?.tone === 'cool_white' || /白金|white\s*gold/i.test(hay)) {
    metal = /\b18k\b/i.test(hay) ? '18k_white' : '14k_white';
  } else if (/\b18k\b/i.test(hay)) {
    metal = '18k_yellow';
  }

  let stoneSource: CadStoneSource = 'lab_diamond';
  if (/珍珠|akoya|南洋|大溪地|pearl/i.test(hay)) {
    stoneSource = 'pearl';
  } else if (/藍寶石|sapphire/i.test(hay)) {
    stoneSource = 'sapphire';
  } else if (/祖母綠|emerald(?!\s*cut)/i.test(hay)) {
    stoneSource = 'emerald';
  } else if (/天然鑽|natural\s*diamond/i.test(hay)) {
    stoneSource = 'natural_diamond';
  }

  let braceletStyle: CadBraceletStyle = 'tennis';
  if (/手鐲|手镯|bangle|cuff/i.test(hay)) {
    braceletStyle = 'bangle';
  } else if (/鍊條|鏈條|link|motif|十字|藤蔓/i.test(hay)) {
    braceletStyle = 'link';
  }

  let stoneLogic: CadStoneLogic = 'solitaire';
  if (/網球|排鑽|滿鑽|滿鑲|eternity|tennis|continuous\s*line/i.test(low)) {
    stoneLogic = 'continuous_line';
  } else if (/光環|圍鑲|配鑽|三石|halo|accent|trilogy|side\s*stone/i.test(low)) {
    stoneLogic = 'center_plus_accent';
  }

  const draft: CadPrecheckState = {
    locale,
    category,
    metal,
    finish: /暗銀|做舊|氧化|黑銠|oxidiz|vintage|gothic|廢土/i.test(hay) ? 'oxidized' : 'mirror',
    hasStones: true,
    stoneSource,
    stoneLogic,
    accentStyle: /光環|圍鑲|halo/i.test(low)
      ? 'halo'
      : /三石|trilogy/i.test(low)
        ? 'trilogy'
        : 'shoulder_pave',
    lineRows: 'single',
    lineCoverage: 'full',
    cut: 'round',
    stoneScaleIdx: 3,
    setting: category === 'ring' ? 'hidden_halo' : '4prong',
    pearlType: 'akoya',
    pearlShape: 'round',
    pearlMmIdx: 1,
    pearlMount: 'peg_cup',
    band: 'comfort',
    bandWidth: '2.0-2.5mm',
    ringSizeIdx: 2,
    height: 'mid',
    ringStacking: 'solo',
    pendantSize: '15mm',
    pendantOrient: 'vertical',
    bail: 'hidden',
    chainIncluded: true,
    chain: 'cable',
    chainThickness: '1.3mm',
    chainLen: '40+5cm',
    wristCm: 15.0,
    wristFitAdd: 1.5,
    bangleInnerMm: 56,
    bangleShape: 'oval',
    braceletStyle,
    clasp:
      category === 'bracelet'
        ? braceletStyle === 'bangle'
          ? 'hinge'
          : braceletStyle === 'tennis'
            ? 'hidden_box'
            : 'lobster'
        : 'lobster',
    claspStones: category === 'bracelet' && braceletStyle === 'bangle' ? 'none' : 'set',
    earPair: 'matching',
    earBack: 'screw_back',
    earSizeMm: '8-12mm',
    customDim: '32 × 22 mm',
    customBack: 'brooch_pin',
    engravingMode: 'none',
    engravingText: '',
    engravingPos: 'inner',
    engravingFont: 'serif',
    productionConcernNote: '',
    delegated: {},
  };

  return sanitizeCadPrecheckState(draft);
}

export function computeCadPrecheckIssues(state: CadPrecheckState): CadPrecheckIssues {
  const { locale } = state;
  const blocking: string[] = [];
  const advisories: string[] = [];

  if (state.category === 'bracelet') {
    if (state.braceletStyle === 'tennis' && state.clasp === 'none') {
      blocking.push(
        t(
          locale,
          '網球排鑽手鍊必須配置可開合扣件（不可選「無扣件」）。',
          'A tennis bracelet requires a closable clasp (cannot choose "Closed Bangle").',
        ),
      );
    }
    if (state.clasp === 'none' && state.claspStones === 'set') {
      blocking.push(
        t(
          locale,
          '已選「無扣件」，請將「扣面鑲鑽」改為「不適用」。',
          'Cannot select stone-set clasp when "Closed Bangle" is chosen.',
        ),
      );
    }
  }

  if (state.engravingMode === 'custom' && !state.delegated.engraving && !state.engravingText.trim()) {
    blocking.push(
      t(
        locale,
        '請輸入欲刻於金屬的個人文字，或點選「不確定，請設計師建議」／改選「無刻字」。',
        'Please enter your personal engraving text, delegate to the studio, or choose "No engraving".',
      ),
    );
  }

  if (
    !state.delegated.finish &&
    !state.delegated.metal &&
    state.finish === 'oxidized' &&
    GOLD_WARM_METALS.has(state.metal)
  ) {
    advisories.push(
      t(
        locale,
        '提醒：黃金／玫瑰金無法自然硫化做舊，工藝上將改以「局部黑銠復古電鍍」呈現立體暗影（傳統氧化做舊原色僅適用 S925 純銀／白金）。',
        'Note: Yellow/rose gold achieves antique contrast via local black-rhodium plating (traditional oxidation applies natively to S925/white gold).',
      ),
    );
  }

  if (state.category === 'ring') {
    if (!state.delegated.height && state.ringStacking === 'flush' && state.height === 'low') {
      advisories.push(
        t(
          locale,
          '提醒：貼指低托可能與直臂婚戒碰觸，建議改選「平衡中托」或「皇冠高托」。',
          'Note: A low flush setting may collide with a straight wedding band — consider Medium or High Cathedral.',
        ),
      );
    }
    if (!state.delegated.band && state.ringStacking === 'flush' && state.band === 'split') {
      advisories.push(
        t(
          locale,
          '提醒：分叉碎鑽臂較難與直臂婚戒完全貼合，可能需要搭配微弧形副戒。',
          'Note: A split shank rarely stacks completely flush with a straight band; a contoured band may be needed.',
        ),
      );
    }
    const scale = STONE_SCALES[state.stoneScaleIdx] ?? STONE_SCALES[3];
    if (
      state.hasStones &&
      state.stoneSource !== 'pearl' &&
      !state.delegated.band &&
      !state.delegated.stoneSize &&
      state.bandWidth === '1.5-1.8mm' &&
      scale.mm >= 7.3
    ) {
      advisories.push(
        t(
          locale,
          '結構建議：1.5–1.8 mm 超細戒臂承托 1.5ct 以上主石強度偏低，建議升級至 2.0–2.5 mm 以上戒臂。',
          'Strength note: A 1.5–1.8 mm slim band is delicate for 1.5ct+ stones — 2.0–2.5 mm or wider is recommended.',
        ),
      );
    }
  }

  return { blocking, advisories };
}

export function buildCadPrecheckSummary(state: CadPrecheckState): {
  confirmed: CadSpecRow[];
  delegated: CadSpecRow[];
} {
  const { locale } = state;
  const confirmed: CadSpecRow[] = [];
  const delegated: CadSpecRow[] = [];
  const add = (label: string, val: string, delKey?: CadDelegateKey) => {
    if (delKey && state.delegated[delKey]) {
      delegated.push({
        label,
        value: t(locale, '委託工作室建議（出 CAD 前確認）', 'Studio recommendation pending review'),
      });
    } else {
      confirmed.push({ label, value: val });
    }
  };

  const catNames: Record<CadCategory, string> = {
    ring: t(locale, '戒指', 'Ring'),
    pendant: t(locale, '吊墜／項鍊', 'Pendant / Necklace'),
    bracelet: t(locale, '手鍊／手鐲', 'Bracelet / Bangle'),
    earring: t(locale, '耳飾', 'Earrings'),
    custom: t(locale, '客製異形件', 'Custom Piece'),
  };
  add(t(locale, '飾品品類', 'Piece Type'), catNames[state.category]);

  const mObj = METALS.find((m) => m.id === state.metal) ?? METALS[0];
  add(t(locale, '貴金屬純度', 'Metal & Purity'), t(locale, mObj.zh, mObj.en), 'metal');

  const fObj = FINISHES.find((f) => f.id === state.finish) ?? FINISHES[0];
  const finishVal =
    state.finish === 'oxidized' && GOLD_WARM_METALS.has(state.metal)
      ? t(locale, '局部黑銠復古做舊', 'Local black-rhodium antique')
      : t(locale, fObj.zh, fObj.en);
  add(t(locale, '表面肌理', 'Surface Finish'), finishVal, 'finish');

  if (state.hasStones && state.stoneSource === 'pearl') {
    const ptObj = PEARL_TYPES.find((p) => p.id === state.pearlType) ?? PEARL_TYPES[0];
    const psObj = PEARL_SHAPES.find((p) => p.id === state.pearlShape) ?? PEARL_SHAPES[0];
    const pm = PEARL_SCALES[state.pearlMmIdx] ?? PEARL_SCALES[1];
    const pmountObj = PEARL_MOUNTS.find((m) => m.id === state.pearlMount) ?? PEARL_MOUNTS[0];
    add(t(locale, '珍珠品系', 'Pearl Type'), t(locale, ptObj.zh, ptObj.en));
    add(t(locale, '珍珠形狀', 'Pearl Shape'), t(locale, psObj.zh, psObj.en), 'pearlShape');
    add(t(locale, '珍珠直徑', 'Pearl Diameter'), `${pm.mm.toFixed(1)} mm`, 'pearlSize');
    add(t(locale, '珠托工藝', 'Pearl Mounting'), t(locale, pmountObj.zh, pmountObj.en), 'pearlMount');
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
    const cObj = CUTS.find((c) => c.id === state.cut) ?? CUTS[0];
    const sc = STONE_SCALES[state.stoneScaleIdx] ?? STONE_SCALES[3];
    const isColored = state.stoneSource === 'sapphire' || state.stoneSource === 'emerald';
    add(t(locale, '寶石來源', 'Stone Origin'), srcLabelMap[state.stoneSource]);
    add(t(locale, '寶石佈局', 'Arrangement'), logicLabelMap[state.stoneLogic]);
    if (state.stoneLogic === 'center_plus_accent') {
      const accLbl: Record<CadAccentStyle, string> = {
        shoulder_pave: t(locale, '戒肩／兩側微鑲配鑽', 'Pavé shoulder accents'),
        halo: t(locale, '圍鑲光環碎鑽', 'Halo surround'),
        trilogy: t(locale, '兩側對稱配石（三石）', 'Matched side stones'),
        none: t(locale, '無配石', 'No accents'),
      };
      add(t(locale, '配石設計', 'Accent Stones'), accLbl[state.accentStyle]);
    } else if (state.stoneLogic === 'continuous_line') {
      const rowLbl =
        state.lineRows === 'double'
          ? t(locale, '雙排', 'Double row')
          : t(locale, '單排', 'Single row');
      const covLbl =
        state.category === 'ring'
          ? state.lineCoverage === 'half'
            ? t(locale, '・半圈', ' · Half')
            : t(locale, '・全圈滿鑲', ' · Full')
          : '';
      add(t(locale, '排數與覆蓋', 'Rows & Coverage'), rowLbl + covLbl);
    }
    add(t(locale, '切割形狀', 'Stone Cut'), t(locale, cObj.zh, cObj.en), 'cut');
    add(
      isColored ? t(locale, '尺寸（mm 基準）', 'Size (mm basis)') : t(locale, '寶石比例', 'Stone Scale'),
      isColored
        ? `${sc.mm} mm（${t(locale, '約', 'approx.')} ${sc.ct} ct ${t(locale, '鑽徑參考', 'eq.')}）`
        : `${sc.ct} ct（≈ ${sc.mm} mm）`,
      'stoneSize',
    );
    const sObj = SETTINGS.find((s) => s.id === state.setting) ?? SETTINGS[0];
    add(t(locale, '鑲口與鑲爪', 'Setting Style'), t(locale, sObj.zh, sObj.en), 'setting');
  } else {
    add(t(locale, '寶石配置', 'Gemstones'), t(locale, '素金無鑲石', 'Plain metal, no stones'));
  }

  if (state.category === 'ring') {
    const rs = RING_SIZES[state.ringSizeIdx] ?? RING_SIZES[2];
    add(
      t(locale, '戒圍（三制式）', 'Ring Size'),
      `HK ${rs.hk} / US ${rs.us} / EU ${rs.eu}（${rs.mm} mm）`,
      'ringSize',
    );
    const bObj = BANDS.find((b) => b.id === state.band) ?? BANDS[2];
    add(t(locale, '戒臂與寬度', 'Band Profile'), `${t(locale, bObj.zh, bObj.en)} · ${state.bandWidth}`, 'band');
    const hObj = HEIGHTS.find((h) => h.id === state.height) ?? HEIGHTS[1];
    add(
      t(locale, '托高與疊戴', 'Height & Stack'),
      `${t(locale, hObj.zh, hObj.en)} · ${state.ringStacking === 'flush' ? t(locale, '無縫疊戴直臂戒', 'Flush stack') : t(locale, '單獨佩戴', 'Solo')}`,
      'height',
    );
  } else if (state.category === 'pendant') {
    const baObj = BAILS.find((b) => b.id === state.bail) ?? BAILS[1];
    add(
      t(locale, '吊墜尺寸方向', 'Dimensions'),
      `${state.pendantSize} · ${state.pendantOrient === 'vertical' ? t(locale, '直向', 'Vertical') : t(locale, '橫向', 'Horizontal')}`,
    );
    add(t(locale, '穿鏈吊環', 'Pendant Bail'), t(locale, baObj.zh, baObj.en), 'bail');
    if (state.chainIncluded) {
      const chObj = CHAINS.find((c) => c.id === state.chain) ?? CHAINS[0];
      const clObj = CLASPS.find((c) => c.id === state.clasp) ?? CLASPS[1];
      add(
        t(locale, '配鏈與粗細', 'Chain & Width'),
        `${t(locale, chObj.zh, chObj.en)} · ${state.chainThickness} · ${state.chainLen}`,
        'chain',
      );
      add(t(locale, '項鍊開關', 'Necklace Clasp'), t(locale, clObj.zh, clObj.en), 'clasp');
    } else {
      add(t(locale, '是否含鏈', 'Chain'), t(locale, '僅單墜飾', 'Pendant only'));
    }
  } else if (state.category === 'bracelet') {
    if (state.braceletStyle === 'bangle') {
      add(
        t(locale, '手鐲內徑與形狀', 'Bangle Inner Size'),
        `${state.bangleInnerMm} mm · ${state.bangleShape === 'oval' ? t(locale, '橢圓貼腕鐲', 'Oval ergonomic') : t(locale, '經典圓鐲', 'Round bangle')}`,
        'wrist',
      );
      const clObj = CLASPS.find((c) => c.id === state.clasp) ?? CLASPS[5];
      add(t(locale, '開合方式', 'Bangle Opening'), t(locale, clObj.zh, clObj.en), 'clasp');
    } else {
      const totalLen = (state.wristCm + state.wristFitAdd).toFixed(1);
      add(
        t(locale, '手圍／完成總長', 'Wrist / Length'),
        `${state.wristCm.toFixed(1)} cm → ${totalLen} cm`,
        'wrist',
      );
      const clObj = CLASPS.find((c) => c.id === state.clasp) ?? CLASPS[0];
      add(t(locale, '開關結構', 'Closure'), t(locale, clObj.zh, clObj.en), 'clasp');
      add(
        t(locale, '扣面鑲鑽', 'Clasp Stones'),
        state.claspStones === 'set'
          ? t(locale, '正面連續鑲鑽', 'Stone-set clasp')
          : t(locale, '光金素面扣', 'Plain metal'),
      );
    }
  } else if (state.category === 'earring') {
    const ebObj = EAR_BACKS.find((e) => e.id === state.earBack) ?? EAR_BACKS[2];
    add(
      t(locale, '左右耳配置', 'Arrangement'),
      state.earPair === 'matching'
        ? t(locale, '對稱一對', 'Matching pair')
        : state.earPair === 'asymmetric'
          ? t(locale, '不對稱一對', 'Asymmetric')
          : t(locale, '僅單隻', 'Single'),
    );
    add(t(locale, '耳針與耳迫', 'Post & Back'), t(locale, ebObj.zh, ebObj.en), 'earBack');
    add(t(locale, '耳飾尺寸', 'Scale'), state.earSizeMm);
  } else {
    const cbObj = CUSTOM_BACKS.find((b) => b.id === state.customBack) ?? CUSTOM_BACKS[0];
    add(t(locale, '總尺寸', 'Dimensions'), state.customDim.trim() || t(locale, '待確認', 'TBD'));
    add(t(locale, '背面固定', 'Rear Fixing'), t(locale, cbObj.zh, cbObj.en), 'customBack');
  }

  if (state.engravingMode === 'none') {
    add(
      t(locale, '實物刻字', 'Metal Engraving'),
      t(locale, '金屬無刻字（左上角抬頭非實物刻字）', 'Unengraved metal (letterhead only)'),
      'engraving',
    );
  } else if (state.engravingMode === 'brand') {
    add(
      t(locale, '實物刻字', 'Metal Engraving'),
      t(locale, '背面 180° 佩戴面加刻 NOVORA 字印', 'Inner wearing-face NOVORA hallmark'),
      'engraving',
    );
  } else {
    const posObj = getEngravingPosOptions(state.category, locale).find(
      ([v]) => v === state.engravingPos,
    );
    const posLbl = posObj ? posObj[1] : '';
    const fontLblMap: Record<CadEngravingFont, string> = {
      serif: t(locale, '細楷襯線', 'Serif'),
      sans: t(locale, '俐落無襯線', 'Sans'),
      script: t(locale, '手寫草體', 'Script'),
    };
    add(
      t(locale, '實物刻字', 'Metal Engraving'),
      `「${state.engravingText.trim() || t(locale, '待填', 'pending')}」· ${posLbl} · ${fontLblMap[state.engravingFont]}${t(locale, '（無品牌字印）', ' (no brand stamp)')}`,
      'engraving',
    );
  }

  const trimmedNote = state.productionConcernNote.trim();
  if (trimmedNote) {
    add(t(locale, '工藝與佩戴備註', 'Production Note'), trimmedNote.slice(0, 200));
  }

  return { confirmed, delegated };
}

export function buildCadPrecheckSnapshot(input: CadPrecheckState): CadPrecheckSnapshot {
  const state = sanitizeCadPrecheckState(input);
  const pricing = getStudioPricing(state.locale);
  const { confirmed, delegated } = buildCadPrecheckSummary(state);
  const metalObj = METALS.find((m) => m.id === state.metal) ?? METALS[0];
  const hasFaceted = state.hasStones && state.stoneSource !== 'pearl';
  return {
    specVersion: 'cad_precheck_snapshot_v1',
    locale: state.locale,
    currency: pricing.currencyCode,
    cadFee: pricing.cadPrice,
    cadCreditNote: pricing.cadCreditNote,
    category: state.category,
    metalPurity: metalObj.id.split('_')[0].toUpperCase(),
    disallowedLowKaratBlocked: ['9K', '10K'],
    stoneSource: state.hasStones ? state.stoneSource : 'none',
    stoneLogic: hasFaceted ? state.stoneLogic : null,
    accentStyle:
      hasFaceted && state.stoneLogic === 'center_plus_accent' ? state.accentStyle : null,
    lineRows: hasFaceted && state.stoneLogic === 'continuous_line' ? state.lineRows : null,
    lineCoverage:
      hasFaceted && state.stoneLogic === 'continuous_line' && state.category === 'ring'
        ? state.lineCoverage
        : null,
    setting: hasFaceted ? state.setting : null,
    pearlMount: state.hasStones && state.stoneSource === 'pearl' ? state.pearlMount : null,
    chainThickness: state.category === 'pendant' && state.chainIncluded ? state.chainThickness : null,
    clasp:
      state.category === 'bracelet' || (state.category === 'pendant' && state.chainIncluded)
        ? state.clasp
        : null,
    claspStones:
      state.category === 'bracelet' && state.braceletStyle !== 'bangle'
        ? state.claspStones
        : null,
    engravingMode: state.engravingMode,
    engravingPos: state.engravingMode === 'custom' ? state.engravingPos : null,
    engravingFont: state.engravingMode === 'custom' ? state.engravingFont : null,
    engravingText: state.engravingMode === 'custom' ? state.engravingText.trim() : null,
    confirmed,
    delegated,
    productionConcernNote: state.productionConcernNote.trim() || null,
  };
}

export function computeCadReceiptFingerprint(snapshot: CadPrecheckSnapshot): string {
  const str = JSON.stringify(snapshot);
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `CAD-${(h >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

export function formatCadSpecForInquiry(
  snapshot: CadPrecheckSnapshot,
  receipt: string,
  locale: StudioLocale,
): { briefSummaryLine: string; messageBlock: string } {
  const confirmedLines = snapshot.confirmed.map((r) => `- ${r.label}: ${r.value}`);
  const delegatedLines = snapshot.delegated.map((r) => `- ${r.label}: ${r.value}`);

  const summaryBits = [
    receipt,
    snapshot.category,
    snapshot.metalPurity,
    snapshot.stoneSource !== 'none' ? snapshot.stoneSource : 'plain',
    snapshot.cadFee,
  ];
  const briefSummaryLine = summaryBits.join(' · ').slice(0, 600);

  const lines = [
    locale === 'zh-TW'
      ? `【3D CAD 規格確認單 · ${receipt}】`
      : `[3D CAD Specification Sign-Off · ${receipt}]`,
    `${locale === 'zh-TW' ? '預估 CAD 費用' : 'Castable 3D CAD Fee'}: ${snapshot.cadFee} (${snapshot.cadCreditNote})`,
    '',
    locale === 'zh-TW' ? '■ 客戶已確認規格' : '■ Confirmed Specifications',
    ...confirmedLines,
  ];
  if (delegatedLines.length > 0) {
    lines.push(
      '',
      locale === 'zh-TW' ? '■ 委託工作室建議' : '■ Delegated to Atelier',
      ...delegatedLines,
    );
  }
  if (snapshot.productionConcernNote) {
    lines.push(
      '',
      `${locale === 'zh-TW' ? '■ 工藝／佩戴備註' : '■ Production Note'}: ${snapshot.productionConcernNote}`,
    );
  }

  return {
    briefSummaryLine,
    messageBlock: lines.join('\n'),
  };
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
  if (obj.specVersion !== 'cad_precheck_snapshot_v1') {
    return { ok: false, error: 'Unsupported CAD specification version.' };
  }
  if (typeof obj.category !== 'string' || !VALID_CATEGORIES.has(obj.category)) {
    return { ok: false, error: 'Invalid jewelry category in CAD specification.' };
  }
  const purity = typeof obj.metalPurity === 'string' ? obj.metalPurity.trim().toUpperCase() : '';
  if (!VALID_PURITIES.has(purity)) {
    return {
      ok: false,
      error: 'Disallowed metal purity. Only 14K, 18K, PT950, or S925 are accepted.',
    };
  }
  const sanitizeRows = (val: unknown): CadSpecRow[] => {
    if (!Array.isArray(val)) return [];
    const rows: CadSpecRow[] = [];
    for (const item of val.slice(0, 40)) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>;
        if (typeof rec.label === 'string' && typeof rec.value === 'string') {
          rows.push({
            label: rec.label.trim().slice(0, 80),
            value: rec.value.trim().slice(0, 240),
          });
        }
      }
    }
    return rows;
  };
  const locale: StudioLocale = obj.locale === 'en' ? 'en' : 'zh-TW';
  const pricing = getStudioPricing(locale);
  const spec: CadPrecheckSnapshot = {
    specVersion: 'cad_precheck_snapshot_v1',
    locale,
    currency: pricing.currencyCode,
    cadFee: pricing.cadPrice,
    cadCreditNote: pricing.cadCreditNote,
    category: obj.category as CadCategory,
    metalPurity: purity,
    disallowedLowKaratBlocked: ['9K', '10K'],
    stoneSource:
      typeof obj.stoneSource === 'string' &&
      ['lab_diamond', 'natural_diamond', 'sapphire', 'emerald', 'pearl', 'none'].includes(
        obj.stoneSource,
      )
        ? (obj.stoneSource as CadStoneSource | 'none')
        : 'none',
    stoneLogic:
      typeof obj.stoneLogic === 'string' &&
      ['solitaire', 'center_plus_accent', 'continuous_line'].includes(obj.stoneLogic)
        ? (obj.stoneLogic as CadStoneLogic)
        : null,
    accentStyle:
      typeof obj.accentStyle === 'string' &&
      ['shoulder_pave', 'halo', 'trilogy', 'none'].includes(obj.accentStyle)
        ? (obj.accentStyle as CadAccentStyle)
        : null,
    lineRows:
      obj.lineRows === 'single' || obj.lineRows === 'double' ? obj.lineRows : null,
    lineCoverage:
      obj.lineCoverage === 'full' || obj.lineCoverage === 'half' ? obj.lineCoverage : null,
    setting:
      typeof obj.setting === 'string' && SETTINGS.some((s) => s.id === obj.setting)
        ? (obj.setting as CadSettingId)
        : null,
    pearlMount:
      typeof obj.pearlMount === 'string' && PEARL_MOUNTS.some((m) => m.id === obj.pearlMount)
        ? (obj.pearlMount as CadPearlMountId)
        : null,
    chainThickness:
      obj.chainThickness === '1.0mm' ||
      obj.chainThickness === '1.3mm' ||
      obj.chainThickness === '1.8mm+'
        ? obj.chainThickness
        : null,
    clasp:
      typeof obj.clasp === 'string' && CLASPS.some((c) => c.id === obj.clasp)
        ? (obj.clasp as CadClaspId)
        : null,
    claspStones:
      obj.claspStones === 'set' || obj.claspStones === 'plain' || obj.claspStones === 'none'
        ? obj.claspStones
        : null,
    engravingMode:
      obj.engravingMode === 'custom' || obj.engravingMode === 'brand'
        ? obj.engravingMode
        : 'none',
    engravingPos: typeof obj.engravingPos === 'string' ? obj.engravingPos.trim().slice(0, 40) : null,
    engravingFont:
      obj.engravingFont === 'serif' ||
      obj.engravingFont === 'sans' ||
      obj.engravingFont === 'script'
        ? obj.engravingFont
        : null,
    engravingText:
      typeof obj.engravingText === 'string' ? obj.engravingText.trim().slice(0, 48) : null,
    confirmed: sanitizeRows(obj.confirmed),
    delegated: sanitizeRows(obj.delegated),
    productionConcernNote:
      typeof obj.productionConcernNote === 'string' && obj.productionConcernNote.trim()
        ? obj.productionConcernNote.trim().slice(0, 200)
        : null,
  };
  return { ok: true, spec, receipt };
}
