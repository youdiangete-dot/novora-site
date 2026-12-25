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
  '(?:戒指|戒圈|對戒|对戒|鑽戒|钻戒|尾戒|指環|指环|手鍊|手链|手鏈|手鐲|手镯|網球手|网球手|墜飾|坠饰|吊墜|吊坠|項鍊|项链|頸鍊|颈链|耳環|耳环|耳釘|耳钉|耳飾|耳饰|耳骨夾|耳骨夹|rings?|signet|band|bracelets?|bangles?|cuffs?|pendants?|necklaces?|lockets?|earrings?|studs?)';

function tokenToCategory(token: string): StudioSpecCategory | null {
  const t = token.toLowerCase();
  if (/戒指|戒圈|對戒|对戒|鑽戒|钻戒|尾戒|指環|指环|\bring|\bsignet|\bband/.test(t)) return 'ring';
  if (/手鍊|手链|手鏈|手鐲|手镯|網球手|网球手|\bbracelet|\bbangle|\bcuff/.test(t)) return 'bracelet';
  if (/墜飾|坠饰|吊墜|吊坠|項鍊|项链|頸鍊|颈链|\bpendant|\bnecklace|\blocket/.test(t)) return 'pendant';
  if (/耳環|耳环|耳釘|耳钉|耳飾|耳饰|耳骨夾|耳骨夹|\bearring|\bstud/.test(t)) return 'earring';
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

export function detectMetalPurityFromText(text: string): string | null {
  const hay = text.toLowerCase();
  if (/\bpt\s*950\b|950\s*鉑|950\s*铂|鉑金|铂金/.test(hay)) return 'PT950';
  if (/\bpt\s*900\b/.test(hay)) return 'PT900';
  if (/\b24\s*k\b|24k|足金/.test(hay)) return '24K';
  if (/\b14\s*k\b|14k/.test(hay)) return '14K';
  if (/\b18\s*k\b|18k/.test(hay)) return '18K';
  if (/\b10\s*k\b|10k/.test(hay)) return '10K';
  if (/\b9\s*k\b|9k/.test(hay)) return '9K';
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

function extractSpecialDetails(text: string): string {
  const hits: string[] = [];
  if (/隱藏式|隐藏式|暗扣|隱形扣|隐形扣|hidden\s*clasp|concealed\s*clasp/i.test(text)) hits.push('隱藏式扣頭');
  if (/扣頭鑲鑽|扣头镶钻|扣鑲鑽|扣镶钻|diamond[- ]set\s*clasp/i.test(text)) hits.push('扣頭鑲鑽');
  if (/字印|刻印|刻字|logo|hallmark|engrav/i.test(text)) hits.push('刻字 / 字印');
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
  proposedBrief?: {
    category?: StudioSpecCategory;
    tone?: StudioSpecTone;
    visualElements?: string;
    storySummary?: string;
  } | null;
}): StudioDesignSpec {
  const joinedUser = input.userMessages.join(' | ');
  const activeStyles = resolveSelectedStyles(input.selectedStyles);
  const customStyle = input.customStyle.trim();

  const textCategory = detectExplicitCategorySmart(joinedUser);
  const category: StudioSpecCategory | null = input.lockedCategory
    ? input.lockedCategory
    : textCategory ?? input.proposedBrief?.category ?? null;

  const textTone = detectExplicitToneFromText(joinedUser, customStyle);
  const styleDefaultTone = activeStyles[0]?.defaultTone ?? null;
  const tone: StudioSpecTone | null = input.lockedTone
    ? input.lockedTone
    : textTone ?? styleDefaultTone ?? input.proposedBrief?.tone ?? null;

  const metalPurity = detectMetalPurityFromText(joinedUser);
  const stoneOrMotif = extractStoneOrMotif(joinedUser);
  const specialDetails = extractSpecialDetails(joinedUser);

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
