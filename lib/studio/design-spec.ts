import { toTraditionalChinese } from './sketch-guardrails';
import { resolveSelectedStyles } from './style-archetypes';

export type StudioSpecCategory = 'ring' | 'pendant' | 'earring' | 'bracelet' | 'custom';
export type StudioSpecTone = 'warm_gold' | 'cool_white' | 'rose_gold' | 'color_gem';

export type StudioDesignSpec = {
  category: StudioSpecCategory | null;
  categoryLockedByUser: boolean;
  selectedStyles: string[];
  customStyle: string;
  tone: StudioSpecTone | null;
  toneLockedByUser: boolean;
  metalPurity: string | null;
  stoneOrMotif: string;
  specialDetails: string;
  hasReferenceImage: boolean;
};

export type SpecReadiness = {
  ready: boolean;
  missingCategory: boolean;
  missingDirection: boolean;
  nextQuestionFocus: 'category' | 'style_or_motif' | 'tone_and_details' | 'ready';
  completedCount: number;
  totalCoreSlots: 4;
};

const CATEGORY_TOKEN_GROUP =
  '(?:戒指|戒圈|對戒|对戒|鑽戒|钻戒|尾戒|指環|指环|手鍊|手链|手鏈|手鐲|手镯|網球手|网球手|墜飾|坠饰|吊墜|吊坠|項鍊|项链|頸鍊|颈链|耳環|耳环|耳釘|耳钉|耳飾|耳饰|耳骨夾|耳骨夹|胸針|胸针|別針|别针|髮簪|发簪|袖扣|領針|领针|徽章|圖騰章|rings?|signet|band|bracelets?|bangles?|cuffs?|pendants?|necklaces?|lockets?|earrings?|studs?|brooch|lapel\\s*pin|cufflinks?|hairpin|tiara|emblem)';

function tokenToCategory(token: string): StudioSpecCategory | null {
  const t = token.toLowerCase();
  if (/戒指|戒圈|對戒|对戒|鑽戒|钻戒|尾戒|指環|指环|\bring|\bsignet|\bband/.test(t)) return 'ring';
  if (/手鍊|手链|手鏈|手鐲|手镯|網球手|网球手|\bbracelet|\bbangle|\bcuff/.test(t)) return 'bracelet';
  if (/墜飾|坠饰|吊墜|吊坠|項鍊|项链|頸鍊|颈链|\bpendant|\bnecklace|\blocket/.test(t)) return 'pendant';
  if (/耳環|耳环|耳釘|耳钉|耳飾|耳饰|耳骨夾|耳骨夹|\bearring|\bstud/.test(t)) return 'earring';
  if (/胸針|胸针|別針|别针|髮簪|发簪|袖扣|領針|领针|徽章|圖騰章|brooch|lapel\s*pin|cufflinks?|hairpin|tiara|emblem/.test(t)) return 'custom';
  return null;
}

export function detectExplicitCategorySmart(text: string): StudioSpecCategory | null {
  const clean = text.trim();
  if (!clean) return null;

  const changeRegex = new RegExp(
    `(?:改成|換成|换成|做成|想要|我要|要做|只要|偏要|改畫|改画|change\\s+to|switch\\s+to|make\\s+(?:it\\s+)?(?:a\\s+)?|want\\s+(?:a\\s+)?)\\s*(?:一個|一个|一條|一条|一對|一对|款|件|枚|條|条|a\\s+|an\\s+)?(${CATEGORY_TOKEN_GROUP})`,
    'gi',
  );
  let lastAffirmed: StudioSpecCategory | null = null;
  let m: RegExpExecArray | null;
  while ((m = changeRegex.exec(clean)) !== null) {
    const cat = tokenToCategory(m[1]);
    if (cat) lastAffirmed = cat;
  }
  if (lastAffirmed) return lastAffirmed;

  const negationRegex = new RegExp(
    `(?:不要做|不要|別做|别做|不是|別畫|别画|換掉|换掉|不想做|no\\s+|not\\s+(?:a\\s+|an\\s+)?|instead\\s+of\\s+(?:a\\s+|an\\s+)?)(?:一個|一个|一條|一条|一對|一对)?${CATEGORY_TOKEN_GROUP}`,
    'gi',
  );
  const stripped = clean.replace(negationRegex, ' ');

  const allCatRegex = new RegExp(CATEGORY_TOKEN_GROUP, 'gi');
  let lastMention: StudioSpecCategory | null = null;
  while ((m = allCatRegex.exec(stripped)) !== null) {
    const cat = tokenToCategory(m[0]);
    if (cat) lastMention = cat;
  }
  return lastMention;
}

export function detectDisallowedLowKarat(text: string): '10K' | '9K' | null {
  const hay = text.toLowerCase();
  if (/\b10\s*k\b|10k/.test(hay)) return '10K';
  if (/\b9\s*k\b|9k/.test(hay)) return '9K';
  return null;
}

export function detectMetalPurityFromText(text: string): string | null {
  const hay = text.toLowerCase();
  if (/\bpt\s*950\b|950\s*鉑|950\s*铂|鉑金|铂金/.test(hay)) return 'PT950';
  if (/\bpt\s*900\b/.test(hay)) return 'PT900';
  if (/\b24\s*k\b|24k|足金/.test(hay)) return '24K';
  if (/\b14\s*k\b|14k/.test(hay)) return '14K';
  if (/\b18\s*k\b|18k/.test(hay)) return '18K';
  if (/\bs\s*925\b|925\s*銀|925\s*银|sterling/.test(hay)) return 'S925';
  return null;
}

export function detectExplicitToneFromText(text: string, customStyle?: string): StudioSpecTone | null {
  const clean = text.trim();
  if (/玫瑰金|rose\s*gold/i.test(clean)) return 'rose_gold';
  if (/黃金|黄金|黃k|黄k|k黃|k黄|暖金|yellow\s*gold|warm\s*gold/i.test(clean)) return 'warm_gold';
  if (/白金|鉑金|铂金|銀|银|黑銀|暗銀|做舊銀|pt\s*950|s\s*925|platinum|white\s*gold|silver|chrome|gunmetal|oxidized/i.test(clean)) {
    return 'cool_white';
  }
  if (/藍寶|蓝宝|紅寶|红宝|祖母綠|祖母绿|彩寶|彩宝|碧璽|尖晶|翡翠|sapphire|ruby|emerald|amethyst|opal|teal/i.test(clean)) {
    return 'color_gem';
  }

  const styleHay = `${customStyle ?? ''}`.trim();
  if (!styleHay) return null;
  if (/賽博|赛博|cyberpunk|neon/i.test(styleHay)) return 'color_gem';
  if (/廢土|废土|wasteland|post[- ]?apocalyptic|哥德|暗黑|搖滾|摇滚|銀|银|機甲|机甲|液態|液态|gothic|chrome|mecha|biker|rune|北歐|北欧/i.test(styleHay)) {
    return 'cool_white';
  }
  if (/老錢|老钱|復古|复古|禪意|禅意|侘寂|蒸氣|蒸汽|steampunk|old\s*money|zen|wabi/i.test(styleHay)) {
    return 'warm_gold';
  }
  return null;
}

const HALLMARK_REJECT_REGEX =
  /(?:不要|別刻|别刻|無|无|不刻|不用|去除|移除|免刻|不需|不需要|no\s+|without\s+)(?:任何|加|印|刻|帶|带)?(?:的)?(?:字印|刻印|刻字|logo|品牌印記|品牌印记|hallmark|engrav|stamp)/i;

const STYLE_TEXT_PATTERNS: ReadonlyArray<{ id: string; pattern: RegExp }> = [
  { id: 'western_sacred', pattern: /西式信仰|聖殿|圣殿|教堂風格|教堂风格|western\s*sacred|cathedral\s*faith/i },
  { id: 'japanese_zen', pattern: /日式禪意|日式禅意|侘寂|禪意|禅意|wabi[- ]?sabi|japanese\s*zen/i },
  { id: 'biker_gothic_silver', pattern: /克羅心|克罗心|重工銀|重工银|搖滾十字|摇滚十字|騎士銀|骑士银|chrome\s*hearts?|biker\s*silver|rock\s*gothic/i },
  { id: 'dark_gothic', pattern: /暗黑哥德|暗黑|哥德|哥特|dark\s*gothic|\bgothic\b/i },
  { id: 'y2k_liquid_chrome', pattern: /y2k|液態金屬|液态金属|千禧甜酷|liquid\s*chrome/i },
  { id: 'hiphop_iced', pattern: /滿鑽|满钻|街頭潮奢|街头潮奢|嘻哈|iced\s*out|hip[- ]?hop/i },
  { id: 'raw_metal', pattern: /金屬工業|金属工业|工業風|工业风|raw\s*metal|industrial/i },
  { id: 'mecha_armor', pattern: /機甲|机甲|裝甲|装甲|戰甲|战甲|mecha|armor/i },
  { id: 'cyberpunk_future', pattern: /賽博龐克|赛博朋克|賽博|赛博|未來科技|未来科技|cyberpunk|neo[- ]?tech/i },
  { id: 'sculptural_fluid', pattern: /流動雕塑|流动雕塑|融金|liquid\s*sculptural|molten/i },
  { id: 'quiet_minimal', pattern: /極簡|极简|留白|minimalist|quiet\s*minimal/i },
  { id: 'botanical_nature', pattern: /自然植藝|自然植艺|植藝|植艺|自然風|自然风|botanical/i },
  { id: 'heirloom_vintage', pattern: /復古傳世|复古传世|復古|复古|古董風|古董风|vintage|heirloom/i },
  { id: 'art_deco', pattern: /裝飾藝術|装饰艺术|art\s*deco/i },
  { id: 'old_money_quiet', pattern: /老錢風|老钱风|法式優雅|法式优雅|old\s*money|parisian\s*chic/i },
  { id: 'celestial_cosmic', pattern: /星月|宇宙風|宇宙风|星空|celestial|starlight/i },
  { id: 'baroque_pearl', pattern: /巴洛克珍珠|仙氣|仙气|fairycore|baroque\s*pearl/i },
  { id: 'totem_pet', pattern: /圖騰|图腾|萌寵|萌宠|毛孩|寵物|宠物|狼牙|totem/i },
];

const CUSTOM_STYLE_PATTERNS: ReadonlyArray<{ labelTw: string; labelEn: string; pattern: RegExp }> = [
  { labelTw: '廢土風', labelEn: 'Wasteland', pattern: /廢土風|废土风|廢土|废土|wasteland|post[- ]?apocalyptic/i },
  { labelTw: '蒸氣龐克', labelEn: 'Steampunk', pattern: /蒸氣龐克|蒸汽朋克|steampunk/i },
  { labelTw: '北歐盧恩符文', labelEn: 'Norse Runes', pattern: /北歐符文|北欧符文|盧恩|卢恩|norse\s*rune|viking/i },
  { labelTw: '古埃及圖騰', labelEn: 'Ancient Egyptian', pattern: /古埃及|ancient\s*egypt|egyptian/i },
  { labelTw: '芭蕾甜酷', labelEn: 'Balletcore', pattern: /芭蕾甜酷|balletcore/i },
  { labelTw: '新藝術風格', labelEn: 'Art Nouveau', pattern: /新藝術|新艺术|art\s*nouveau/i },
];

function isPrecededByNegation(text: string, index: number): boolean {
  const prefix = text.slice(Math.max(0, index - 10), index);
  return /(?:不要|別|别|不是|無|无|不|no\s+|without\s+)$/i.test(prefix);
}

export function detectPresetStylesFromText(text: string): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const hits: string[] = [];
  for (const item of STYLE_TEXT_PATTERNS) {
    const m = item.pattern.exec(clean);
    if (!m || isPrecededByNegation(clean, m.index)) continue;
    if (!hits.includes(item.id)) hits.push(item.id);
    if (hits.length >= 2) break;
  }
  return hits;
}

export function detectCustomStyleFromText(text: string, locale: 'en' | 'zh-TW' = 'zh-TW'): string {
  const clean = text.trim();
  if (!clean) return '';
  const hits: string[] = [];
  for (const item of CUSTOM_STYLE_PATTERNS) {
    const m = item.pattern.exec(clean);
    if (!m || isPrecededByNegation(clean, m.index)) continue;
    const label = locale === 'en' ? item.labelEn : item.labelTw;
    if (!hits.includes(label)) hits.push(label);
    if (hits.length >= 2) break;
  }
  return hits.join(' · ');
}

function extractSpecialDetails(text: string, locale: 'en' | 'zh-TW' = 'zh-TW'): string {
  const hits: string[] = [];
  if (/隱藏式|隐藏式|暗扣|隱形扣|隐形扣|hidden\s*clasp|concealed\s*clasp/i.test(text)) {
    hits.push(locale === 'en' ? 'Hidden clasp' : '隱藏式扣頭');
  }
  if (/扣頭鑲鑽|扣头镶钻|扣鑲鑽|扣镶钻|diamond[- ]set\s*clasp/i.test(text)) {
    hits.push(locale === 'en' ? 'Diamond-set clasp' : '扣頭鑲鑽');
  }
  if (HALLMARK_REJECT_REGEX.test(text)) {
    hits.push(locale === 'en' ? 'No hallmark / unengraved' : '無字印 / 無刻字');
  } else {
    const wantsBrandHallmark = /網站\s*logo|网站\s*logo|品牌印記|品牌印记|品牌字印|novora\s*(?:logo|字印|刻印|刻字|hallmark|stamp)|刻\s*novora|印\s*novora/i.test(text);
    const wantsCustomEngraving = /刻字|刻印|字印|engrav/i.test(text) && !wantsBrandHallmark;
    if (wantsBrandHallmark) {
      hits.push(locale === 'en' ? 'Brand hallmark (inner face)' : '品牌字印（背面佩戴面）');
    }
    if (wantsCustomEngraving) {
      hits.push(locale === 'en' ? 'Custom engraving (inner face)' : '客製刻字（背面佩戴面）');
    } else if (!wantsBrandHallmark && /logo|hallmark/i.test(text)) {
      hits.push(locale === 'en' ? 'Brand hallmark (inner face)' : '品牌字印（背面佩戴面）');
    }
  }
  const lenMatch = /(\d{1,2}(?:\.\d{1,2})?\s*(?:cm|公分|inch|in|吋))/i.exec(text);
  if (lenMatch) hits.push(lenMatch[1].replace(/\s+/g, ''));
  return hits.join(' · ');
}

function extractStoneOrMotif(text: string): string {
  const hits: string[] = [];
  const fen = /(\d{1,3}\s*分)/.exec(text);
  if (fen) hits.push(fen[1].replace(/\s+/g, ''));
  const ct = /(\d+(?:\.\d{1,2})?\s*(?:ct|carat|克拉))/i.exec(text);
  if (ct) hits.push(ct[1].replace(/\s+/g, ''));
  if (/培育鑽|培育钻|lab\s*diamond/i.test(text)) hits.push('培育鑽石');
  else if (/鑽石|钻石|diamond/i.test(text)) hits.push('鑽石');
  if (/藍寶|蓝宝|sapphire/i.test(text)) hits.push('藍寶石');
  if (/紅寶|红宝|ruby/i.test(text)) hits.push('紅寶石');
  if (/祖母綠|祖母绿|emerald/i.test(text)) hits.push('祖母綠');
  if (/珍珠|pearl/i.test(text)) hits.push('珍珠');
  if (/十字架|十字|cross/i.test(text)) hits.push('十字架');
  if (/齒輪|齿轮|gear/i.test(text)) hits.push('齒輪');
  if (/符文|rune/i.test(text)) hits.push('符文');
  if (/藤蔓|玫瑰|花|leaf|vine|rose/i.test(text)) hits.push('植藝花葉');
  return hits.slice(0, 4).join(' · ');
}

export function extractDesignSpecFromConversation(input: {
  userMessages: string[];
  selectedStyles: string[];
  customStyle: string;
  hasReferenceImage: boolean;
  lockedCategory: StudioSpecCategory | null;
  lockedTone: StudioSpecTone | null;
  locale?: 'en' | 'zh-TW';
  dismissedStyles?: string[];
  dismissedCustomStyle?: boolean;
  proposedBrief?: {
    category?: StudioSpecCategory;
    tone?: StudioSpecTone;
    visualElements?: string;
    storySummary?: string;
  } | null;
}): StudioDesignSpec {
  const locale = input.locale ?? 'zh-TW';
  const joinedUser = input.userMessages.join(' | ');
  const dismissed = new Set(input.dismissedStyles ?? []);
  const explicitIds = input.selectedStyles;
  const inferredIds = detectPresetStylesFromText(joinedUser).filter((id) => !dismissed.has(id));
  const mergedStyleIds: string[] = [];
  for (const id of [...explicitIds, ...inferredIds]) {
    if (!mergedStyleIds.includes(id)) mergedStyleIds.push(id);
    if (mergedStyleIds.length >= 2) break;
  }
  const activeStyles = resolveSelectedStyles(mergedStyleIds);
  const explicitCustom = input.customStyle.trim();
  const customStyle = explicitCustom
    ? explicitCustom
    : (!input.dismissedCustomStyle ? detectCustomStyleFromText(joinedUser, locale) : '');

  const textCategory = detectExplicitCategorySmart(joinedUser);
  // NEVER let AI-guessed proposedBrief.category satisfy the required Piece Type slot.
  const category: StudioSpecCategory | null = input.lockedCategory
    ? input.lockedCategory
    : textCategory ?? null;

  const textTone = detectExplicitToneFromText(joinedUser, customStyle);
  const styleDefaultTone = activeStyles[0]?.defaultTone ?? null;
  const tone: StudioSpecTone | null = input.lockedTone
    ? input.lockedTone
    : textTone ?? styleDefaultTone ?? input.proposedBrief?.tone ?? null;

  const metalPurity = detectMetalPurityFromText(joinedUser);
  const stoneOrMotif = extractStoneOrMotif(joinedUser);
  const specialDetails = extractSpecialDetails(joinedUser, locale);

  return {
    category,
    categoryLockedByUser: Boolean(input.lockedCategory),
    selectedStyles: activeStyles.map((s) => s.id),
    customStyle,
    tone,
    toneLockedByUser: Boolean(input.lockedTone),
    metalPurity,
    stoneOrMotif,
    specialDetails,
    hasReferenceImage: input.hasReferenceImage,
  };
}

export function evaluateSpecReadiness(spec: StudioDesignSpec, userTurnCount: number): SpecReadiness {
  const missingCategory = spec.category === null;
  const hasStyle = spec.selectedStyles.length > 0 || spec.customStyle.trim().length > 0;
  const hasDirection =
    hasStyle ||
    spec.hasReferenceImage ||
    spec.stoneOrMotif.trim().length > 0 ||
    userTurnCount >= 2;
  const missingDirection = !hasDirection;
  const hasTone = spec.tone !== null || spec.metalPurity !== null;
  const hasDetails =
    spec.stoneOrMotif.trim().length > 0 ||
    spec.specialDetails.trim().length > 0 ||
    spec.hasReferenceImage ||
    userTurnCount >= 2;

  const completedCount =
    (spec.category !== null ? 1 : 0) +
    (hasStyle || spec.hasReferenceImage ? 1 : 0) +
    (hasTone ? 1 : 0) +
    (hasDetails ? 1 : 0);

  let nextQuestionFocus: SpecReadiness['nextQuestionFocus'] = 'ready';
  if (missingCategory) nextQuestionFocus = 'category';
  else if (missingDirection) nextQuestionFocus = 'style_or_motif';
  else if (!hasTone) nextQuestionFocus = 'tone_and_details';

  return {
    ready: !missingCategory && hasDirection,
    missingCategory,
    missingDirection,
    nextQuestionFocus,
    completedCount,
    totalCoreSlots: 4,
  };
}

export function buildBriefFromDesignSpec(input: {
  locale: 'en' | 'zh-TW';
  spec: StudioDesignSpec;
  userText: string;
  proposedBrief?: {
    title: string;
    category: StudioSpecCategory;
    vibe: 'minimal' | 'romantic' | 'architectural' | 'heirloom' | 'sculptural';
    tone: StudioSpecTone;
    recipient?: string;
    storySummary: string;
    visualElements: string;
    visualPromptEn?: string;
    sketchCallouts?: string[];
  } | null;
}) {
  const activeStyles = resolveSelectedStyles(input.spec.selectedStyles);
  const cleanCustom = input.spec.customStyle.trim();
  const displayCustom = cleanCustom
    ? (input.locale === 'zh-TW' ? toTraditionalChinese(cleanCustom) : cleanCustom)
    : '';
  const styleLabels = [
    ...activeStyles.map((s) => (input.locale === 'zh-TW' ? s.labelTw : s.labelEn)),
    ...(displayCustom ? [displayCustom] : []),
  ];

  const category: StudioSpecCategory = input.spec.category ?? input.proposedBrief?.category ?? 'custom';
  const tone: StudioSpecTone =
    input.spec.tone ??
    detectExplicitToneFromText(input.userText, cleanCustom) ??
    activeStyles[0]?.defaultTone ??
    input.proposedBrief?.tone ??
    'warm_gold';
  const vibe = input.proposedBrief?.vibe ?? activeStyles[0]?.studioVibe ?? 'sculptural';

  const catTitleTw: Record<StudioSpecCategory, string> = {
    ring: '客製戒指概念稿',
    bracelet: '客製手鍊概念稿',
    pendant: '客製墜飾概念稿',
    earring: '客製耳飾概念稿',
    custom: '專屬客製珠寶概念稿',
  };
  const catTitleEn: Record<StudioSpecCategory, string> = {
    ring: 'Bespoke Ring Sketch',
    bracelet: 'Bespoke Bracelet Sketch',
    pendant: 'Bespoke Pendant Sketch',
    earring: 'Bespoke Earring Sketch',
    custom: 'Bespoke Jewelry Sketch',
  };

  const title = input.proposedBrief && input.proposedBrief.category === category
    ? (input.locale === 'zh-TW' ? toTraditionalChinese(input.proposedBrief.title) : input.proposedBrief.title)
    : input.locale === 'zh-TW'
      ? `${styleLabels.length ? `${styleLabels.join('・')} ` : ''}${catTitleTw[category]}`.slice(0, 80)
      : `${styleLabels.length ? `${styleLabels.join(' & ')} ` : ''}${catTitleEn[category]}`.slice(0, 80);

  const rawStory = input.proposedBrief?.storySummary || input.userText.slice(0, 320) || title;
  const rawVisual = [
    styleLabels.join(' + '),
    input.spec.metalPurity,
    input.spec.stoneOrMotif,
    input.spec.specialDetails,
    input.proposedBrief?.visualElements || input.userText,
  ].filter(Boolean).join(' — ').slice(0, 480);

  return {
    title,
    category,
    vibe,
    tone,
    ...(input.proposedBrief?.recipient ? { recipient: input.proposedBrief.recipient } : {}),
    storySummary: input.locale === 'zh-TW' ? toTraditionalChinese(rawStory) : rawStory,
    visualElements: input.locale === 'zh-TW' ? toTraditionalChinese(rawVisual) : rawVisual,
    ...(input.proposedBrief?.visualPromptEn ? { visualPromptEn: input.proposedBrief.visualPromptEn } : {}),
    ...(input.proposedBrief?.sketchCallouts ? { sketchCallouts: input.proposedBrief.sketchCallouts } : {}),
    selectedStyles: input.spec.selectedStyles,
    ...(displayCustom ? { customStyle: displayCustom } : {}),
    ...(input.userText
      ? {
          conversationText: (
            input.locale === 'zh-TW' ? toTraditionalChinese(input.userText) : input.userText
          ).slice(0, 1600),
        }
      : {}),
  };
}
