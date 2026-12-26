import { detectExplicitCategoryFromText } from './sketchbook';
import { resolveSelectedStyles } from './style-archetypes';

export type SketchRuleId =
  | 'PIECE_TYPE_LOCK'
  | 'STYLE_DNA_LOCK'
  | 'TWO_SURFACE_SEPARATION'
  | 'LOOP_3D_PERSPECTIVE'
  | 'SINGLE_SIDE_VIGNETTE'
  | 'UNIFORM_LINE_CONTINUITY'
  | 'HALLMARK_BACKSIDE_ONLY'
  | 'KARAT_PURITY_LOCK'
  | 'EARRING_PAIR_SYMMETRY'
  | 'CALLOUT_GEOMETRY_MATCH'
  | 'LOCALE_LANGUAGE_LOCK';

export type SketchTopology =
  | 'tennis_line_bracelet'
  | 'link_or_motif_bracelet'
  | 'bangle_cuff'
  | 'eternity_band'
  | 'ring_solitaire_or_fashion'
  | 'pendant_necklace'
  | 'earring_pair'
  | 'custom_piece';

export type SketchBriefForGuard = {
  title: string;
  category: 'ring' | 'pendant' | 'earring' | 'bracelet' | 'custom';
  vibe: 'minimal' | 'romantic' | 'architectural' | 'heirloom' | 'sculptural';
  tone: 'warm_gold' | 'cool_white' | 'rose_gold' | 'color_gem';
  recipient?: string;
  storySummary: string;
  visualElements: string;
  visualPromptEn?: string;
  sketchCallouts?: string[];
  selectedStyles?: string[];
  customStyle?: string;
  conversationText?: string;
};

export type LocalizedDetailCard = {
  locale: 'en' | 'zh-TW';
  heading: string;
  items: Array<{ label: string; value: string }>;
  callouts: string[];
};

export type CompiledSketchBlueprint = {
  locale: 'en' | 'zh-TW';
  lockedCategory: SketchBriefForGuard['category'];
  topology: SketchTopology;
  activeStyleLabels: string[];
  styleDnaSummary: string | null;
  metalPurityLock: string | null;
  lockedKaratToken: string | null;
  disallowedLowKaratRequested: '10K' | '9K' | null;
  requestedEngravingText: string | null;
  exactStoneSpec: string | null;
  exactLengthSpec: string | null;
  flags: {
    hasHiddenClasp: boolean;
    hasDiamondClasp: boolean;
    hasHallmarkOrLogo: boolean;
    wantsBrandHallmarkOnMetal: boolean;
    hasCustomMetalEngraving: boolean;
    uniformStoneSize: boolean;
    hasDualSideDetails: boolean;
  };
  rulesApplied: SketchRuleId[];
  layoutPlan: string;
  mandatoryConstraints: string[];
  forbiddenErrors: string[];
  preflightFixesApplied: string[];
  localizedCallouts: string[];
  localizedDetailCard: LocalizedDetailCard;
  rawSourceText: string;
};

const CJK_REGEX = /[\u4e00-\u9fff]/;

function sanitizePromptText(input: string): string {
  return input
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, '[redacted]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted]')
    .replace(/(?<![\w:/.-])(?:\+?\d[\d\s().-]{7,}\d)(?![\w:-])/g, '[redacted]')
    .trim();
}

const SIMPLIFIED_TO_TRADITIONAL_MAP: Record<string, string> = {
  '\u7f51': '\u7db2', '\u94fe': '\u934a', '\u94bb': '\u947d', '\u9690': '\u96b1',
  '\u5f00': '\u958b', '\u5173': '\u95dc', '\u5934': '\u982d', '\u9576': '\u9472',
  '\u8282': '\u7bc0', '\u9ec4': '\u9ec3', '\u7ea2': '\u7d05', '\u84dd': '\u85cd',
  '\u5170': '\u85cd', '\u7eff': '\u7da0', '\u5b9d': '\u5bf6', '\u9897': '\u9846',
  '\u7ea4': '\u7e96', '\u7ec6': '\u7d30', '\u956f': '\u9432', '\u590d': '\u5fa9',
  '\u8ba2': '\u8a02', '\u5236': '\u88fd', '\u8ba1': '\u8a08', '\u8bbe': '\u8a2d',
  '\u5760': '\u589c', '\u9970': '\u98fe', '\u73af': '\u74b0', '\u7ebf': '\u7dda',
  '\u732b': '\u8c93', '\u94ed': '\u9298', '\u8bb0': '\u8a18', '\u7ed3': '\u7d50',
  '\u6784': '\u69cb', '\u5300': '\u52fb', '\u7edf': '\u7d71', '\u6ee1': '\u6eff',
  '\u5bbd': '\u5bec', '\u8f7b': '\u8f15', '\u95ea': '\u9583', '\u51c0': '\u6de8',
  '\u7eaf': '\u7d14', '\u5c5e': '\u5c6c', '\u8d28': '\u8cea', '\u957f': '\u9577',
  '\u8fb9': '\u908a', '\u4fa7': '\u5074', '\u5185': '\u5167', '\u8d34': '\u8cbc',
  '\u80a4': '\u819a', '\u4e13': '\u5c08', '\u7ed8': '\u7e6a', '\u6807': '\u6a19',
  '\u5199': '\u5beb', '\u7b80': '\u7c21', '\u4f18': '\u512a', '\u534e': '\u83ef',
  '\u4e3d': '\u9e97', '\u72ec': '\u7368', '\u97f5': '\u97fb', '\u827a': '\u85dd',
  '\u672f': '\u8853', '\u56f4': '\u570d', '\u62a4': '\u8b77', '\u9e45': '\u9d5d',
  '\u692d': '\u6a62', '\u5706': '\u5713', '\u89c4': '\u898f', '\u4ea7': '\u7522',
  '\u7ea7': '\u7d1a', '\u9009': '\u9078', '\u62e9': '\u64c7', '\u786e': '\u78ba',
  '\u8ba4': '\u8a8d', '\u8054': '\u806f', '\u7cfb': '\u7e6b', '\u7edc': '\u7d61',
  '\u90ae': '\u90f5', '\u4f20': '\u50b3', '\u8f93': '\u8f38', '\u9519': '\u932f',
  '\u8bef': '\u8aa4', '\u8c03': '\u8abf', '\u6362': '\u63db', '\u8fdb': '\u9032',
  '\u9636': '\u968e', '\u8721': '\u881f', '\u94f8': '\u9444', '\u629b': '\u62cb',
  '\u5b9e': '\u5be6', '\u9a8c': '\u9a57', '\u8d27': '\u8ca8', '\u53d1': '\u767c',
  '\u8fd0': '\u904b', '\u8d39': '\u8cbb', '\u7a0e': '\u7a05', '\u6761': '\u689d',
  '\u9879': '\u9805', '\u5bf9': '\u5c0d', '\u53cc': '\u96d9', '\u5355': '\u55ae',
  '\u7ec4': '\u7d44', '\u7ed9': '\u7d66', '\u4e0e': '\u8207', '\u4e3a': '\u70ba',
  '\u8fd9': '\u9019', '\u4e2a': '\u500b', '\u4eec': '\u5011', '\u6ca1': '\u6c92',
  '\u9898': '\u984c', '\u91cc': '\u88e1', '\u52a8': '\u52d5', '\u663e': '\u986f',
  '\u5904': '\u8655', '\u65f6': '\u6642', '\u95f4': '\u9593', '\u95e8': '\u9580',
  '\u95ee': '\u554f', '\u989c': '\u984f', '\u6e29': '\u6eab', '\u6da6': '\u6f64',
  '\u6cfd': '\u6fa4', '\u6d01': '\u6f54', '\u7f57': '\u7f85', '\u7ad9': '\u7ad9',
};

export function toTraditionalChinese(text: string): string {
  const phrased = text
    .replace(/\u5b9a\u5236/g, '\u5ba2\u88fd')
    .replace(/\u81f4/g, '\u7dfb')
    .replace(/\u7db2\u7ad9logo/gi, '\u7db2\u7ad9 logo');
  let out = '';
  for (const ch of phrased) {
    out += SIMPLIFIED_TO_TRADITIONAL_MAP[ch] ?? ch;
  }
  return out;
}

const SIMPLIFIED_LEAK_TOKENS = [
  '\u94bb', '\u94fe', '\u9690', '\u5f00', '\u5173', '\u5934', '\u9576', '\u9ec4', '\u7f51',
  '\u5b9a\u5236', '\u8bbe\u8ba1', '\u7ed8\u5236', '\u6982\u5ff5\u56fe', '\u8054\u7cfb',
];

const METAL_COLOR_BY_TONE: Record<SketchBriefForGuard['tone'], string> = {
  warm_gold: 'yellow gold',
  cool_white: 'white gold / platinum',
  rose_gold: 'rose gold',
  color_gem: 'fine precious metal paired with rich colored gemstone accents',
};

const TOPOLOGY_LABELS: Record<SketchTopology, { en: string; tw: string }> = {
  tennis_line_bracelet: { en: 'Tennis / Line Bracelet', tw: '網球排鑽手鍊' },
  link_or_motif_bracelet: { en: 'Link / Motif Bracelet', tw: '客製造型手鍊' },
  bangle_cuff: { en: 'Bangle / Cuff Bracelet', tw: '雕塑感手鐲' },
  eternity_band: { en: 'Eternity Band Ring', tw: '滿圈排鑽戒指' },
  ring_solitaire_or_fashion: { en: 'Bespoke Ring', tw: '客製戒指' },
  pendant_necklace: { en: 'Pendant Necklace', tw: '客製墜飾項鍊' },
  earring_pair: { en: 'Matched Earring Pair', tw: '成對耳飾' },
  custom_piece: { en: 'Bespoke Fine Jewelry', tw: '客製珠寶作品' },
};

const VIBE_LABELS: Record<SketchBriefForGuard['vibe'], { en: string; tw: string }> = {
  minimal: { en: 'Minimal & refined', tw: '俐落極簡' },
  romantic: { en: 'Soft & romantic', tw: '柔和浪漫' },
  architectural: { en: 'Architectural & clean', tw: '建築線條感' },
  heirloom: { en: 'Heirloom & timeless', tw: '典雅傳世' },
  sculptural: { en: 'Sculptural & expressive', tw: '雕塑個性感' },
};

function detectLockedKarat(hay: string): string | null {
  if (/\bpt\s*950\b|950\s*鉑|950\s*铂|鉑金|铂金/i.test(hay)) return 'PT950';
  if (/\bpt\s*900\b/i.test(hay)) return 'PT900';
  if (/\b24\s*k\b|24k|足金/i.test(hay)) return '24K';
  if (/\b14\s*k\b|14k/i.test(hay)) return '14K';
  if (/\b18\s*k\b|18k/i.test(hay)) return '18K';
  if (/\bs\s*925\b|925\s*銀|925\s*银|sterling/i.test(hay)) return 'S925';
  return null;
}

function detectLowKaratRequest(hay: string): '10K' | '9K' | null {
  if (/\b10\s*k\b|10k/i.test(hay)) return '10K';
  if (/\b9\s*k\b|9k/i.test(hay)) return '9K';
  return null;
}

export function stripDisallowedLowKaratTokens(text: string): string {
  return text
    .replace(/\b(?:9|10)\s*k\b/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s*([·・，,])\s*(?=[·・，,]|$)/g, '')
    .trim();
}

const BRAND_HALLMARK_ON_METAL_REGEX =
  /網站\s*logo|网站\s*logo|品牌印記|品牌印记|品牌字印|novora\s*(?:logo|字印|刻印|刻字|hallmark|stamp)|刻\s*novora|印\s*novora/i;

function extractRequestedEngravingText(text: string): string | null {
  const patterns = [
    /刻字\s*[：:\s]*["「『']([^"」』'\n]{1,24})["」』']/,
    /刻(?:上|入)?\s*["「『']([^"」』'\n]{1,24})["」』']/,
    /engrave(?:d)?\s+(?:with\s+|the\s+(?:text|words?|initials?|date)\s+)?["']([^"'\n]{1,24})["']/i,
    /刻字\s*[：:]\s*([^\s，。,.!?\n]{1,20})/,
  ];
  for (const re of patterns) {
    const match = re.exec(text);
    const candidate = match?.[1]?.trim();
    if (!candidate) continue;
    if (/^(?:字印|logo|網站logo|网站logo|品牌印記|novora)$/i.test(candidate)) continue;
    return candidate;
  }
  return null;
}

function detectMetalPurityLock(
  hay: string,
  tone: SketchBriefForGuard['tone'],
  lockedKarat: string | null,
): string | null {
  const color = /rose\s*gold|玫瑰金/i.test(hay)
    ? 'rose gold'
    : /white\s*gold|白金/i.test(hay)
      ? 'white gold'
      : /platinum|鉑金|铂金|\bpt\s*9[05]0\b/i.test(hay)
        ? 'platinum'
        : /yellow\s*gold|黃金|黄金|黃k|黄k|k黃|k黄/i.test(hay)
          ? 'yellow gold'
          : METAL_COLOR_BY_TONE[tone];

  if (!lockedKarat) return null;
  if (lockedKarat === 'PT950') return 'PT950 platinum';
  if (lockedKarat === 'PT900') return 'PT900 platinum';
  if (lockedKarat === 'S925') return 'S925 sterling silver';
  return `${lockedKarat} ${color}`;
}

function detectExactStoneSpec(hay: string): string | null {
  const fenMatch = /(\d{1,3})\s*分/.exec(hay);
  if (fenMatch) {
    const num = Number(fenMatch[1]);
    if (Number.isFinite(num) && num > 0 && num < 1000) {
      return `${(num / 100).toFixed(2)}ct each`;
    }
  }
  const ctMatch = /(\d+(?:\.\d{1,2})?)\s*(?:ct|carat|克拉)/i.exec(hay);
  return ctMatch ? `${ctMatch[1]}ct` : null;
}

function detectExactLengthSpec(hay: string): string | null {
  const cmMatch = /(\d{1,2}(?:\.\d{1,2})?)\s*(?:cm|公分|厘米)/i.exec(hay);
  if (cmMatch) return `${cmMatch[1]}cm`;
  const inchMatch = /(\d{1,2}(?:\.\d{1,2})?)\s*(?:in|inch|inches|吋|寸)/i.exec(hay);
  return inchMatch ? `${inchMatch[1]} in` : null;
}

function classifyTopology(category: SketchBriefForGuard['category'], hay: string): SketchTopology {
  if (category === 'bracelet') {
    if (/bangle|cuff|手鐲|手镯/i.test(hay)) {
      return 'bangle_cuff';
    }
    const isMixedMotif = /藤蔓|多形|mixed[- ]?shape|水滴.*馬眼|橢圓.*公主方|椭圆.*公主方|馬眼.*水滴|princess.*pear|marquise.*pear/i.test(hay);
    if (!isMixedMotif && /tennis|網球|网球|排鑽|排钻|滿鑽手|满钻手|line\s+bracelet|eternity\s+bracelet/i.test(hay)) {
      return 'tennis_line_bracelet';
    }
    return 'link_or_motif_bracelet';
  }
  if (category === 'ring') {
    if (/eternity|滿圈|满圈|排戒|line\s+band/i.test(hay)) {
      return 'eternity_band';
    }
    return 'ring_solitaire_or_fashion';
  }
  if (category === 'pendant') return 'pendant_necklace';
  if (category === 'earring') return 'earring_pair';
  return 'custom_piece';
}

function translateMetalLockToTw(metalLock: string | null, tone: SketchBriefForGuard['tone']): string {
  if (metalLock) {
    return metalLock
      .replace(/yellow gold/i, '黃金')
      .replace(/rose gold/i, '玫瑰金')
      .replace(/white gold/i, '白金')
      .replace(/platinum/i, '鉑金')
      .replace(/sterling silver/i, '925 純銀')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return tone === 'warm_gold'
    ? '暖金色調'
    : tone === 'rose_gold'
      ? '柔和玫瑰金'
      : tone === 'cool_white'
        ? '冷銀白色調'
        : '貴金屬與彩寶色調';
}

function buildLocalizedCalloutsAndCard(input: {
  locale: 'en' | 'zh-TW';
  brief: SketchBriefForGuard;
  topology: SketchTopology;
  activeStyleLabels: string[];
  metalPurityLock: string | null;
  lockedKaratToken: string | null;
  disallowedLowKaratRequested: '10K' | '9K' | null;
  requestedEngravingText: string | null;
  exactStoneSpec: string | null;
  exactLengthSpec: string | null;
  flags: CompiledSketchBlueprint['flags'];
}): { localizedCallouts: string[]; localizedDetailCard: LocalizedDetailCard } {
  const {
    locale,
    brief,
    topology,
    activeStyleLabels,
    metalPurityLock,
    lockedKaratToken,
    disallowedLowKaratRequested,
    requestedEngravingText,
    exactStoneSpec,
    exactLengthSpec,
    flags,
  } = input;
  const fromBrief = (brief.sketchCallouts ?? [])
    .map((s) => stripDisallowedLowKaratTokens(locale === 'zh-TW' ? toTraditionalChinese(s.trim()) : s.trim()))
    .filter((s) => s.length > 0 && (locale === 'zh-TW' || !CJK_REGEX.test(s)))
    .filter((s) => {
      if (!flags.hasHallmarkOrLogo) {
        return !/hallmark|logo|字印|刻印|刻字|\bnovora\b/i.test(s);
      }
      if (!flags.wantsBrandHallmarkOnMetal) {
        return !/\bnovora\b|網站\s*logo|品牌字印|品牌印記/i.test(s);
      }
      return true;
    });

  const generated: string[] = [];
  if (locale === 'zh-TW') {
    if (activeStyleLabels.length > 0) {
      generated.push(activeStyleLabels.join(' × ').slice(0, 40));
    }
    const metalTw = translateMetalLockToTw(metalPurityLock, brief.tone);
    const fenLabel = exactStoneSpec && exactStoneSpec.endsWith('ct each')
      ? `${Math.round(parseFloat(exactStoneSpec) * 100)}分等大培育鑽石`
      : exactStoneSpec
        ? `${exactStoneSpec} 寶石配置`
        : '';
    generated.push([metalTw, fenLabel].filter(Boolean).join(' · '));
    if (flags.hasHiddenClasp && flags.hasDiamondClasp) {
      generated.push('正面隱藏式鑽石扣頭，無縫連續排布');
    } else if (flags.hasHiddenClasp) {
      generated.push('隱藏式開關結構，線條俐落流暢');
    }
    if (flags.hasHallmarkOrLogo) {
      if (flags.wantsBrandHallmarkOnMetal) {
        generated.push(
          lockedKaratToken
            ? `背面佩戴面刻 NOVORA 與 ${lockedKaratToken} 字印`
            : '背面佩戴面刻 NOVORA 字印',
        );
      } else {
        generated.push(
          requestedEngravingText
            ? `背面佩戴面客製刻字「${requestedEngravingText}」`
            : '背面佩戴面客製刻字預留區',
        );
      }
    }
    if (exactLengthSpec) {
      generated.push(`${exactLengthSpec} 貼合比例`);
    }
  } else {
    if (activeStyleLabels.length > 0) {
      generated.push(activeStyleLabels.join(' × ').slice(0, 44));
    }
    const metalEn = metalPurityLock ?? METAL_COLOR_BY_TONE[brief.tone];
    const stoneEn = exactStoneSpec ? `${exactStoneSpec} uniform stones` : '';
    generated.push([metalEn, stoneEn].filter(Boolean).join(' · '));
    if (flags.hasHiddenClasp && flags.hasDiamondClasp) {
      generated.push('Seamless diamond-set hidden clasp (outer face)');
    } else if (flags.hasHiddenClasp) {
      generated.push('Concealed flush clasp mechanism');
    }
    if (flags.hasHallmarkOrLogo) {
      if (flags.wantsBrandHallmarkOnMetal) {
        generated.push(
          lockedKaratToken
            ? `Inner wearing-face NOVORA & ${lockedKaratToken} hallmark`
            : 'Inner wearing-face NOVORA hallmark',
        );
      } else {
        generated.push(
          requestedEngravingText
            ? `Inner wearing-face custom engraving "${requestedEngravingText}"`
            : 'Inner wearing-face custom engraving zone',
        );
      }
    }
    if (exactLengthSpec) {
      generated.push(`${exactLengthSpec} balanced proportion`);
    }
  }

  const dedup = new Set<string>();
  const localizedCallouts: string[] = [];
  for (const rawItem of [...fromBrief, ...generated]) {
    const item = stripDisallowedLowKaratTokens(rawItem);
    if (!item || dedup.has(item)) continue;
    dedup.add(item);
    localizedCallouts.push(item);
    if (localizedCallouts.length >= 4) break;
  }

  const craftNotes = locale === 'zh-TW'
    ? [
        flags.hasHiddenClasp && flags.hasDiamondClasp ? '正面鑽扣等大連續無字印' : flags.hasHiddenClasp ? '隱藏式安全扣頭' : '',
        flags.wantsBrandHallmarkOnMetal
          ? '背面佩戴面（180°翻面）刻品牌字印'
          : flags.hasHallmarkOrLogo
            ? `背面佩戴面（180°翻面）僅刻客戶文字${requestedEngravingText ? `「${requestedEngravingText}」` : ''}，不含品牌字印`
            : '金屬無刻字（圖紙左上角僅為工作室抬頭標誌，非實物刻字）',
        flags.uniformStoneSize ? '整圈寶石大小與鑲口高度一致' : '',
      ].filter(Boolean).join('；')
    : [
        flags.hasHiddenClasp && flags.hasDiamondClasp ? 'Continuous uniform stones over hidden clasp (no front logo)' : flags.hasHiddenClasp ? 'Concealed flush clasp' : '',
        flags.wantsBrandHallmarkOnMetal
          ? 'Brand hallmark isolated on 180°-flipped inner wearing face'
          : flags.hasHallmarkOrLogo
            ? `Custom client engraving${requestedEngravingText ? ` "${requestedEngravingText}"` : ''} on inner wearing face only (no NOVORA stamp on metal)`
            : 'Unengraved metal (top-left NOVORA mark is sheet letterhead only, not engraved on piece)',
        flags.uniformStoneSize ? 'Matched stone diameter & setting height' : '',
      ].filter(Boolean).join('; ');

  const styleTextTw = activeStyleLabels.length > 0 ? activeStyleLabels.join(' + ') : `${VIBE_LABELS[brief.vibe].tw}（設計師建議）`;
  const styleTextEn = activeStyleLabels.length > 0 ? activeStyleLabels.join(' + ') : `${VIBE_LABELS[brief.vibe].en} (Studio suggestion)`;

  const metalTextTw = metalPurityLock
    ? translateMetalLockToTw(metalPurityLock, brief.tone)
    : disallowedLowKaratRequested
      ? '不製作 10K/9K，建議 14K/18K（設計師建議）'
      : `${translateMetalLockToTw(metalPurityLock, brief.tone)}（設計師建議）`;
  const metalTextEn = metalPurityLock
    ? metalPurityLock
    : disallowedLowKaratRequested
      ? '10K/9K not offered; 14K/18K recommended (Studio suggestion)'
      : `${METAL_COLOR_BY_TONE[brief.tone]} (Studio suggestion)`;

  const items: Array<{ label: string; value: string }> = locale === 'zh-TW'
    ? [
        { label: '作品與風格', value: `${TOPOLOGY_LABELS[topology].tw} · ${styleTextTw}` },
        {
          label: '材質與主石',
          value: [metalTextTw, exactStoneSpec ? `${exactStoneSpec} 參考方向` : '主石配置待確認（設計師建議）'].filter(Boolean).join(' · '),
        },
        { label: '結構重點', value: craftNotes },
        ...(exactLengthSpec ? [{ label: '比例參考', value: exactLengthSpec }] : []),
      ]
    : [
        { label: 'Piece & Mood', value: `${TOPOLOGY_LABELS[topology].en} · ${styleTextEn}` },
        {
          label: 'Metal & Stone',
          value: [metalTextEn, exactStoneSpec ? `${exactStoneSpec} visual direction` : 'Stone layout open (Studio suggestion)'].filter(Boolean).join(' · '),
        },
        { label: 'Craft Highlights', value: craftNotes },
        ...(exactLengthSpec ? [{ label: 'Proportion', value: exactLengthSpec }] : []),
      ];

  return {
    localizedCallouts,
    localizedDetailCard: {
      locale,
      heading: locale === 'zh-TW' ? '手稿細節介紹' : 'Design Detail Notes',
      items,
      callouts: localizedCallouts,
    },
  };
}

const CUSTOM_STYLE_VISUAL_RULES: Array<{ pattern: RegExp; visualEn: string }> = [
  {
    pattern: /廢土|废土|wasteland|post[- ]?apocalyptic|mad\s*max/i,
    visualEn: 'post-apocalyptic wasteland aesthetic: weathered distressed hammered & scarred metal surfaces, raw asymmetric fractured relief edges, dark oxidized gunmetal/patina recesses, industrial rivets & salvaged architectural metalwork',
  },
  {
    pattern: /蒸氣龐克|蒸汽朋克|steampunk/i,
    visualEn: 'steampunk mechanical gears, riveted brass-gold filigree & Victorian industrial gauges',
  },
  {
    pattern: /北歐|北欧|符文|rune|norse|viking/i,
    visualEn: 'Nordic rune carvings, chiseled oxidized silver relief & ancient braided knotwork',
  },
  {
    pattern: /古埃及|egypt|scarab|ankh/i,
    visualEn: 'ancient Egyptian relief geometry, scarab/ankh/sun-disk motifs & lapis/gold contrast',
  },
  {
    pattern: /芭蕾|ballet/i,
    visualEn: 'delicate balletcore ribbons, airy lacework bows & luminous pearl accents',
  },
];

export function translateCustomStyleToVisualEn(customStyle: string): string {
  const clean = customStyle.trim();
  if (!clean) return '';
  const matched: string[] = [];
  for (const rule of CUSTOM_STYLE_VISUAL_RULES) {
    if (rule.pattern.test(clean)) matched.push(rule.visualEn);
  }
  return matched.length > 0
    ? `${matched.join('; ')} (client custom style: "${clean}")`
    : `client-defined custom aesthetic: "${clean}" translated authentically into silhouette, metalwork, and surface texture`;
}

const CATEGORY_LABEL_TW: Record<SketchBriefForGuard['category'], string> = {
  ring: '客製戒指概念稿',
  bracelet: '客製手鍊概念稿',
  pendant: '客製墜飾概念稿',
  earring: '客製耳飾概念稿',
  custom: '專屬客製珠寶概念稿',
};

const CATEGORY_LABEL_EN: Record<SketchBriefForGuard['category'], string> = {
  ring: 'Bespoke Ring Sketch',
  bracelet: 'Bespoke Bracelet Sketch',
  pendant: 'Bespoke Pendant Sketch',
  earring: 'Bespoke Earring Sketch',
  custom: 'Bespoke Jewelry Sketch',
};

function isTitleConflictingWithCategory(
  title: string,
  category: SketchBriefForGuard['category'],
  intentHay: string,
): boolean {
  const t = title.trim();
  if (!t || /^(專屬手繪概念稿|bespoke concept sketch|concept sketch)$/i.test(t)) return true;
  if (/柯基|corgi/i.test(t) && !/柯基|corgi|狗|dog|寵物|宠物/i.test(intentHay)) return true;
  if (category === 'ring' && /墜飾|吊墜|項鍊|坠饰|吊坠|项链|\bpendant\b|\bnecklace\b|\bbracelet\b|手鍊|手链|\bearring\b|耳環|耳环/i.test(t)) return true;
  if (category === 'bracelet' && /墜飾|吊墜|項鍊|坠饰|吊坠|项链|\bpendant\b|\bnecklace\b|\bring\b|戒指|\bearring\b|耳環|耳环/i.test(t)) return true;
  if (category === 'pendant' && /戒指|\bring\b|手鍊|手链|\bbracelet\b|\bearring\b|耳環|耳环/i.test(t)) return true;
  if (category === 'earring' && /墜飾|吊墜|項鍊|坠饰|吊坠|项链|\bpendant\b|\bnecklace\b|戒指|\bring\b|手鍊|手链|\bbracelet\b/i.test(t)) return true;
  return false;
}

export function resolveCanonicalBrief(input: {
  locale: 'en' | 'zh-TW';
  brief: SketchBriefForGuard;
  selectedStyles?: string[];
  customStyle?: string;
  conversationText?: string;
}): {
  brief: SketchBriefForGuard;
  explicitCategory: SketchBriefForGuard['category'] | null;
  activeStyleLabels: string[];
  activeStylePromptsEn: string[];
  customStyle: string | null;
  customStyleVisualEn: string | null;
} {
  const mergedStyleIds = input.selectedStyles ?? input.brief.selectedStyles ?? [];
  const activeStyles = resolveSelectedStyles(mergedStyleIds);
  const rawCustom = (input.customStyle ?? input.brief.customStyle ?? '').trim();
  const customStyle = rawCustom ? (input.locale === 'zh-TW' ? toTraditionalChinese(rawCustom) : rawCustom) : null;
  const customStyleVisualEn = rawCustom ? translateCustomStyleToVisualEn(rawCustom) : null;

  const activeStyleLabels = activeStyles.map((s) => (input.locale === 'zh-TW' ? s.labelTw : s.labelEn));
  if (customStyle) activeStyleLabels.push(customStyle);
  const activeStylePromptsEn = activeStyles.map((s) => s.promptEn);

  const intentText = [
    input.conversationText ?? input.brief.conversationText ?? '',
    input.brief.storySummary ?? '',
    input.brief.visualElements ?? '',
  ].filter(Boolean).join(' | ');
  const explicitCategory = detectExplicitCategoryFromText(intentText);
  const lockedCategory = explicitCategory ?? input.brief.category;

  let title = input.locale === 'zh-TW' ? toTraditionalChinese(input.brief.title.trim()) : input.brief.title.trim();
  if (isTitleConflictingWithCategory(title, lockedCategory, intentText)) {
    const stylePrefix = activeStyleLabels.join('・');
    if (input.locale === 'zh-TW') {
      title = stylePrefix
        ? `${stylePrefix} ${CATEGORY_LABEL_TW[lockedCategory]}`.slice(0, 80)
        : CATEGORY_LABEL_TW[lockedCategory];
    } else {
      title = stylePrefix
        ? `${stylePrefix} ${CATEGORY_LABEL_EN[lockedCategory]}`.slice(0, 80)
        : CATEGORY_LABEL_EN[lockedCategory];
    }
  }

  let visualElements = input.brief.visualElements.trim();
  const styleJoin = activeStyleLabels.join(' + ');
  if (styleJoin && !visualElements.includes(activeStyleLabels[0])) {
    visualElements = [styleJoin, visualElements].filter(Boolean).join(' — ').slice(0, 500);
  }
  if (input.locale === 'zh-TW') {
    visualElements = toTraditionalChinese(visualElements);
  }

  const canonicalBrief: SketchBriefForGuard = {
    ...input.brief,
    title,
    category: lockedCategory,
    visualElements,
    selectedStyles: activeStyles.map((s) => s.id),
    ...(customStyle ? { customStyle } : {}),
    ...(input.conversationText || input.brief.conversationText
      ? { conversationText: (input.conversationText ?? input.brief.conversationText ?? '').slice(0, 1600) }
      : {}),
  };

  return {
    brief: canonicalBrief,
    explicitCategory,
    activeStyleLabels,
    activeStylePromptsEn,
    customStyle,
    customStyleVisualEn,
  };
}

const PIECE_LOCK_CONSTRAINTS: Record<SketchBriefForGuard['category'], string> = {
  ring: 'STRICT PIECE LOCK (RING ONLY): Draw ONLY a single bespoke finger RING (one 3/4 hero view plus an optional small side/profile view of the EXACT SAME ring). ZERO necklace chain, ZERO pendant bail, ZERO pendant, ZERO bracelet, ZERO earrings, ZERO unrelated animal/pet motifs unless explicitly requested.',
  bracelet: 'STRICT PIECE LOCK (BRACELET ONLY): Draw ONLY a single bespoke BRACELET/BANGLE (one 3/4 hero view plus optional close-up inset of the EXACT SAME bracelet). ZERO ring, ZERO pendant, ZERO necklace chain, ZERO earrings, ZERO unrelated animal/pet motifs unless explicitly requested.',
  pendant: 'STRICT PIECE LOCK (PENDANT NECKLACE ONLY): Draw ONLY a single bespoke PENDANT NECKLACE (one hero view plus optional side/detail view of the EXACT SAME pendant). ZERO ring, ZERO bracelet, ZERO earrings, ZERO unrelated animal/pet motifs unless explicitly requested.',
  earring: 'STRICT PIECE LOCK (EARRING PAIR ONLY): Draw ONLY a matched pair of bespoke EARRINGS. ZERO ring, ZERO pendant, ZERO necklace chain, ZERO bracelet, ZERO unrelated animal/pet motifs unless explicitly requested.',
  custom: 'STRICT PIECE LOCK (SINGLE PIECE ONLY): Depict ONLY the single bespoke jewelry piece requested by the client. Do NOT mix multiple unrelated jewelry categories on the same sheet.',
};

export function compileSketchBlueprint(input: {
  locale: 'en' | 'zh-TW';
  brief: SketchBriefForGuard;
  refinementNote?: string;
}): CompiledSketchBlueprint {
  const canonical = resolveCanonicalBrief({
    locale: input.locale,
    brief: input.brief,
    selectedStyles: input.brief.selectedStyles,
    customStyle: input.brief.customStyle,
    conversationText: input.brief.conversationText,
  });
  const effectiveBrief = canonical.brief;
  const rawSourceText = [
    effectiveBrief.title,
    effectiveBrief.storySummary,
    effectiveBrief.visualElements,
    effectiveBrief.visualPromptEn ?? '',
    effectiveBrief.conversationText ?? '',
    input.refinementNote ?? '',
  ].join(' | ');
  const hay = rawSourceText.toLowerCase();

  const refineHay = (input.refinementNote ?? '').toLowerCase();
  const topology = classifyTopology(effectiveBrief.category, hay);
  const lockedKaratToken = (refineHay ? detectLockedKarat(refineHay) : null) ?? detectLockedKarat(hay);
  const disallowedLowKaratRequested = lockedKaratToken
    ? null
    : ((refineHay ? detectLowKaratRequest(refineHay) : null) ?? detectLowKaratRequest(hay));
  const metalPurityLock =
    (refineHay && detectMetalPurityLock(refineHay, effectiveBrief.tone, lockedKaratToken) && /(?:rose\s*gold|玫瑰金|white\s*gold|白金|platinum|鉑金|铂金|yellow\s*gold|黃金|黄金|黃k|黄k|k黃|k黄|pt\s*9[05]0|s\s*925|sterling)/i.test(refineHay))
      ? detectMetalPurityLock(refineHay, effectiveBrief.tone, lockedKaratToken)
      : detectMetalPurityLock(hay, effectiveBrief.tone, lockedKaratToken);
  const exactStoneSpec = (refineHay ? detectExactStoneSpec(refineHay) : null) ?? detectExactStoneSpec(hay);
  const exactLengthSpec = (refineHay ? detectExactLengthSpec(refineHay) : null) ?? detectExactLengthSpec(hay);

  const hasHiddenClasp = /hidden\s*(?:box\s*)?clasp|concealed\s*clasp|flush\s*clasp|隱藏式|隐藏式|暗扣|隱形扣|隐形扣/i.test(hay);
  const hasDiamondClasp =
    /diamond[- ]set\s*clasp|clasp\s*with\s*diamond|stone[- ]covered\s*clasp|扣頭鑲鑽|扣头镶钻|扣鑲鑽|扣镶钻|隱藏式鑽石扣|隐藏式钻石扣/i.test(hay) ||
    (topology === 'tennis_line_bracelet' && hasHiddenClasp);
  const clientAuthoredRaw = effectiveBrief.conversationText?.trim()
    ? [effectiveBrief.conversationText, input.refinementNote ?? ''].join(' | ')
    : [effectiveBrief.title, effectiveBrief.storySummary, effectiveBrief.visualElements, input.refinementNote ?? ''].join(' | ');
  const clientAuthoredHay = clientAuthoredRaw.toLowerCase();
  const rejectsHallmark = /(?:不要|別刻|别刻|無|无|不刻|不用|去除|移除|no\s+|without\s+)(?:任何)?(?:字印|刻印|刻字|logo|品牌印記|hallmark|engrav)/i.test(clientAuthoredHay);
  const hasHallmarkOrLogo =
    !rejectsHallmark &&
    /hallmark|engrav|logo|stamp|字印|刻印|刻字|網站logo|网站logo|品牌印記|品牌印记/i.test(clientAuthoredHay);
  const wantsBrandHallmarkOnMetal =
    !rejectsHallmark && BRAND_HALLMARK_ON_METAL_REGEX.test(clientAuthoredHay);
  const requestedEngravingText = hasHallmarkOrLogo
    ? extractRequestedEngravingText(clientAuthoredRaw)
    : null;
  const hasCustomMetalEngraving =
    hasHallmarkOrLogo && (!wantsBrandHallmarkOnMetal || Boolean(requestedEngravingText));
  const uniformStoneSize =
    topology === 'tennis_line_bracelet' ||
    topology === 'eternity_band' ||
    /uniform|identical[- ]size|same\s*size|統一大小|统一大小|相同大小|等徑|等径|一致大小/i.test(hay);

  const hasDualSideDetails =
    hasHallmarkOrLogo &&
    (hasHiddenClasp || hasDiamondClasp || topology === 'tennis_line_bracelet' || topology === 'eternity_band');

  const rules = new Set<SketchRuleId>([
    'PIECE_TYPE_LOCK',
    'TWO_SURFACE_SEPARATION',
    'SINGLE_SIDE_VIGNETTE',
    'CALLOUT_GEOMETRY_MATCH',
    'LOCALE_LANGUAGE_LOCK',
  ]);
  const mandatoryConstraints: string[] = [];
  const forbiddenErrors: string[] = [];
  const preflightFixesApplied: string[] = [];

  mandatoryConstraints.push(PIECE_LOCK_CONSTRAINTS[effectiveBrief.category]);
  forbiddenErrors.push(
    'CRITICAL PIECE-TYPE ERROR: Never draw a different jewelry category than requested (e.g., drawing a pendant/necklace when a ring was requested), and NEVER mix two different jewelry categories (such as a pendant on top and a ring at the bottom) on the same sheet.',
  );
  preflightFixesApplied.push(`Locked piece category strictly to ${effectiveBrief.category}`);

  const styleDnaPartsEn = [
    ...canonical.activeStylePromptsEn,
    ...(canonical.customStyleVisualEn ? [canonical.customStyleVisualEn] : []),
  ];
  const styleDnaSummary = styleDnaPartsEn.length > 0
    ? `${canonical.activeStyleLabels.join(' + ')} — ${styleDnaPartsEn.join('; ')}`
    : null;

  if (styleDnaSummary) {
    rules.add('STYLE_DNA_LOCK');
    mandatoryConstraints.push(
      `MANDATORY STYLE & AESTHETIC DNA: Visibly express ALL selected client aesthetics in the silhouette, metalwork, relief engraving, and surface finish: ${styleDnaPartsEn.join('; ')}.`,
    );
    forbiddenErrors.push(
      `CRITICAL STYLE ERROR: Do NOT default to a generic plain bridal solitaire or unrelated motif — visibly express the client's locked aesthetic (${canonical.activeStyleLabels.join(' + ')}) in the silhouette, surface texture, engraving, and metalwork.`,
    );
    preflightFixesApplied.push(`Locked style DNA: ${canonical.activeStyleLabels.join(' + ')}`);
  }

  if (topology === 'tennis_line_bracelet' || topology === 'bangle_cuff' || topology === 'eternity_band' || topology === 'ring_solitaire_or_fashion') {
    rules.add('LOOP_3D_PERSPECTIVE');
  }
  if (uniformStoneSize) rules.add('UNIFORM_LINE_CONTINUITY');
  if (hasHallmarkOrLogo) rules.add('HALLMARK_BACKSIDE_ONLY');
  if (lockedKaratToken) {
    rules.add('KARAT_PURITY_LOCK');
    preflightFixesApplied.push(`Locked metal purity to ${metalPurityLock ?? lockedKaratToken}`);
  }
  if (disallowedLowKaratRequested) {
    mandatoryConstraints.push(
      'NOVORA fine-jewelry standard forbids 9K/10K gold; NEVER render "10K" or "9K" anywhere on the sketch sheet. Propose fine gold tones (14K/18K recommended) without falsely locking 10K.',
    );
    forbiddenErrors.push(
      'CRITICAL INDUSTRY-RULE ERROR: Never label, stamp, or annotate "10K" or "9K" gold anywhere on a NOVORA fine-jewelry sketch.',
    );
    preflightFixesApplied.push(`Rejected disallowed low-karat request (${disallowedLowKaratRequested}); recommended 14K/18K`);
  }
  if (topology === 'earring_pair') rules.add('EARRING_PAIR_SYMMETRY');

  mandatoryConstraints.push(
    'TWO-LAYER BRANDING SEPARATION: Layer 1 (paper sheet letterhead) is strictly blank studio stationery in the top-left paper margin and is NOT physical jewelry engraving. Layer 2 (physical jewelry metal engraving) follows ONLY explicit client opt-in rules below.',
  );

  mandatoryConstraints.push(
    'Two opposite physical surfaces: the OUTER / GEM-SETTING FACE faces away from the skin and carries ALL gemstones; the INNER / WEARING FACE touches the skin and shows ONLY smooth metal gallery undersides, hollow culet back-holes, and flat metal clasp/shank backs.',
  );
  forbiddenErrors.push(
    'Never place any brand logo or engraved hallmark plaque on the outer gemstone face.',
  );

  if (topology === 'tennis_line_bracelet' || topology === 'eternity_band') {
    mandatoryConstraints.push(
      'In the 3/4 oval perspective hero sketch, the NEAR front arc shows the OUTER gem-setting face with an uninterrupted ring of identical-size gemstones. The FAR inner back arc viewed through the opening shows ONLY the INNER wearing face: hollow metal basket undersides and the smooth flat metal back of the clasp.',
    );
    forbiddenErrors.push(
      'CRITICAL 3D ERROR: Never draw small or large diamonds facing inward on the far back inner arc or inner clasp face toward the wrist/finger.',
      'Never draw a blank plain gold nameplate or rectangle on the outer gemstone face interrupting the continuous diamond line.',
    );
    preflightFixesApplied.push('Enforced 3D inner-back-arc metal-only wearing face');
  }

  if (uniformStoneSize) {
    mandatoryConstraints.push(
      exactStoneSpec
        ? `Every stone along the continuous line — including directly on top of the hidden clasp — must match the exact same diameter and setting height (${exactStoneSpec}).`
        : 'Every stone along the continuous line — including directly on top of the hidden clasp — must be identical in diameter, prong basket height, and tight uniform spacing.',
    );
    forbiddenErrors.push(
      'Never shrink clasp stones into tiny micro-pave dots while adjacent links hold larger full-size stones.',
    );
    preflightFixesApplied.push('Locked uniform full-size stones across clasp and body links');
  }

  if (hasHallmarkOrLogo) {
    if (wantsBrandHallmarkOnMetal) {
      const stampParts = ['"NOVORA"'];
      if (lockedKaratToken) stampParts.push(`"${lockedKaratToken}"`);
      if (requestedEngravingText) stampParts.push(`"${requestedEngravingText}"`);
      mandatoryConstraints.push(
        `Discreetly engrave ${stampParts.join(' and ')} ONLY on the smooth flat metal INNER / WEARING FACE (clasp underside or inner ring shank), completely separate from the paper corner studio letterhead.`,
      );
      preflightFixesApplied.push('Isolated brand hallmark engraving onto 180-degree flipped inner wearing face');
    } else {
      const customTarget = requestedEngravingText ? `"${requestedEngravingText}"` : 'the client-requested custom engraving text';
      mandatoryConstraints.push(
        `CUSTOM CLIENT ENGRAVING ONLY (NO BRAND LOGO ON METAL): Discreetly engrave ONLY ${customTarget} on the smooth flat metal INNER / WEARING FACE (clasp underside or inner ring shank). Do NOT stamp "NOVORA", website logos, or unrequested brand hallmarks onto the jewelry metal.`,
      );
      forbiddenErrors.push(
        'CRITICAL UNREQUESTED BRAND STAMP ERROR: Client requested custom engraving only — never stamp "NOVORA" or any brand logo onto the jewelry metal.',
      );
      preflightFixesApplied.push('Isolated client custom engraving onto 180-degree flipped inner wearing face without brand logo');
    }
    forbiddenErrors.push(
      'CRITICAL 2D ERROR: Never draw a back-side engraved metal plate flanked on the left and right by front-facing diamonds on the same strip.',
    );
  } else {
    mandatoryConstraints.push(
      'NO ENGRAVING / NO HALLMARK ON JEWELRY METAL: The client did NOT request any logo, hallmark, or engraving. Keep EVERY metal surface of the jewelry — including the clasp front, clasp underside, and inner band — 100% smooth, plain, and completely unengraved (ZERO "NOVORA", ZERO karat stamp, ZERO engraved text on the metal).',
    );
    forbiddenErrors.push(
      'CRITICAL UNREQUESTED STAMP ERROR: Never engrave or stamp "NOVORA", karat purity numbers, or any logo/hallmark on the clasp or jewelry metal when the client did not ask for engraving.',
    );
  }

  if (topology === 'earring_pair') {
    mandatoryConstraints.push(
      'Show a matched symmetric left-and-right pair with matching stone sizes, setting heights, and aligned posts/backings.',
    );
    forbiddenErrors.push('Never draw mismatched earring sizes or missing opposite earring.');
  }

  if (exactLengthSpec) {
    mandatoryConstraints.push(`Honor the requested total length proportion (${exactLengthSpec}) cleanly in the design notes.`);
  }

  mandatoryConstraints.push(
    'Every handwritten callout arrow must point accurately to and truthfully describe the exact visual feature drawn at its tip.',
  );

  let layoutPlan: string;
  if (hasDualSideDetails) {
    const detailALabel = input.locale === 'zh-TW' ? '正面鑽石扣頭特寫（無字印）' : 'Detail A — Front Gem Face (No Logo)';
    const detailBLabel = wantsBrandHallmarkOnMetal
      ? (input.locale === 'zh-TW' ? '背面佩戴面字印（180°翻面）' : 'Detail B — Inner Wearing Back View (180° Flipped)')
      : (input.locale === 'zh-TW' ? '背面佩戴面客製刻字（180°翻面）' : 'Detail B — Inner Custom Engraving (180° Flipped)');
    const zone3Engraving = wantsBrandHallmarkOnMetal
      ? `engraved cleanly with "NOVORA"${lockedKaratToken ? ` "${lockedKaratToken}"` : ''}${requestedEngravingText ? ` "${requestedEngravingText}"` : ''}`
      : `engraved cleanly with ONLY ${requestedEngravingText ? `"${requestedEngravingText}"` : 'the requested custom client text'} (ZERO "NOVORA" brand stamp)`;
    layoutPlan = [
      'STRICT 3-ZONE VERTICAL SHEET LAYOUT (physically separate front and back so surfaces NEVER mix):',
      '- ZONE 1 (Top / Center Hero): One 3/4 oval perspective sketch of the complete piece. Near front arc = OUTER gem-setting face (uniform full-size diamonds). Far inner back arc seen through the opening = INNER wearing face ONLY (hollow metal basket undersides + plain flat metal clasp back, ZERO inward-facing diamonds).',
      `- ZONE 2 (Lower-Left Close-Up Inset — label "${detailALabel}"): Horizontal straight-on view of the FRONT / OUTER gem-setting face across the closed hidden clasp. ALL links left, center over clasp, and right show uniform identical-size diamonds continuously with ZERO blank gold plate and ZERO logo text.`,
      `- ZONE 3 (Lower-Right Close-Up Inset — label "${detailBLabel}"): Separate horizontal straight-on view with the ENTIRE strip flipped 180° onto its BACK wearing face. The center shows the smooth flat metal clasp underside ${zone3Engraving} and the concealed push-release latch, AND every flanking link on both left and right shows ONLY hollow metal gallery undersides / circular culet back-holes (ZERO front-facing diamonds).`,
    ].join('\n');
    preflightFixesApplied.push('Activated 3-Zone vertical front/back separation sheet layout');
  } else if (hasHallmarkOrLogo) {
    const backLabel = wantsBrandHallmarkOnMetal
      ? (input.locale === 'zh-TW' ? '背面佩戴面字印（180°翻面）' : 'Inner Wearing-Face Back View')
      : (input.locale === 'zh-TW' ? '背面佩戴面客製刻字（180°翻面）' : 'Inner Custom Engraving Back View');
    const backEngraving = wantsBrandHallmarkOnMetal
      ? `the discreet engraved hallmark${lockedKaratToken ? ` ("NOVORA", "${lockedKaratToken}")` : ' ("NOVORA")'}`
      : `ONLY the discreet custom client engraving${requestedEngravingText ? ` ("${requestedEngravingText}")` : ''} with ZERO "NOVORA" brand stamp`;
    layoutPlan = [
      'STRICT 2-ZONE SHEET LAYOUT:',
      '- ZONE 1 (Hero): One 3/4 perspective sketch showing the outer gem-setting face cleanly (ZERO logo on the gemstones or front face).',
      `- ZONE 2 (Small Separate Inset — label "${backLabel}"): Flipped 180° to show ONLY the smooth inner wearing surface (metal basket undersides / inner band) carrying ${backEngraving}.`,
    ].join('\n');
  } else {
    layoutPlan = [
      'STRICT 2-ZONE SHEET LAYOUT:',
      '- ZONE 1 (Hero): One 3/4 perspective sketch obeying strict two-surface anatomy (outer gem face faces away from skin; inner wearing face shows metal undersides only).',
      '- ZONE 2 (Small Detail Inset): One single-side consistent close-up (side profile OR front gem-setting close-up) with generous clean ivory paper breathing room.',
    ].join('\n');
  }

  const { localizedCallouts, localizedDetailCard } = buildLocalizedCalloutsAndCard({
    locale: input.locale,
    brief: effectiveBrief,
    topology,
    activeStyleLabels: canonical.activeStyleLabels,
    metalPurityLock,
    lockedKaratToken,
    disallowedLowKaratRequested,
    requestedEngravingText,
    exactStoneSpec,
    exactLengthSpec,
    flags: {
      hasHiddenClasp,
      hasDiamondClasp,
      hasHallmarkOrLogo,
      wantsBrandHallmarkOnMetal,
      hasCustomMetalEngraving,
      uniformStoneSize,
      hasDualSideDetails,
    },
  });

  return {
    locale: input.locale,
    lockedCategory: effectiveBrief.category,
    topology,
    activeStyleLabels: canonical.activeStyleLabels,
    styleDnaSummary,
    metalPurityLock,
    lockedKaratToken,
    disallowedLowKaratRequested,
    requestedEngravingText,
    exactStoneSpec,
    exactLengthSpec,
    flags: {
      hasHiddenClasp,
      hasDiamondClasp,
      hasHallmarkOrLogo,
      wantsBrandHallmarkOnMetal,
      hasCustomMetalEngraving,
      uniformStoneSize,
      hasDualSideDetails,
    },
    rulesApplied: Array.from(rules),
    layoutPlan,
    mandatoryConstraints,
    forbiddenErrors,
    preflightFixesApplied,
    localizedCallouts,
    localizedDetailCard,
    rawSourceText,
  };
}

export function buildGuardedSketchPrompt(input: {
  locale: 'en' | 'zh-TW';
  brief: SketchBriefForGuard;
  refinementNote?: string;
  isRefinement: boolean;
  hasReferenceImage?: boolean;
  blueprint: CompiledSketchBlueprint;
  qaRepairInstructions?: string[];
}): string {
  const safeStoryRaw = stripDisallowedLowKaratTokens(sanitizePromptText(input.brief.storySummary));
  const safeVisualRaw = stripDisallowedLowKaratTokens(sanitizePromptText(input.brief.visualElements));
  const safeVisualEnRaw = stripDisallowedLowKaratTokens(input.brief.visualPromptEn ? sanitizePromptText(input.brief.visualPromptEn) : '');
  const safeVisualEn = safeVisualEnRaw
    ? (!input.blueprint.flags.hasHallmarkOrLogo
        ? safeVisualEnRaw
            .split(/(?<=[.!?;])\s+/)
            .filter((s) => !/hallmark|engrav|\blogo\b|\bstamp\b|字印|刻印|刻字|\bnovora\b/i.test(s))
            .join(' ')
            .trim()
        : !input.blueprint.flags.wantsBrandHallmarkOnMetal
          ? safeVisualEnRaw
              .split(/(?<=[.!?;])\s+/)
              .filter((s) => !/\bnovora\b|brand\s+hallmark|website\s+logo|網站\s*logo|品牌字印|品牌印記/i.test(s))
              .join(' ')
              .trim()
          : safeVisualEnRaw)
    : safeVisualEnRaw;
  const safeRefineRaw = stripDisallowedLowKaratTokens(input.refinementNote ? sanitizePromptText(input.refinementNote) : '');

  const safeStory = input.locale === 'zh-TW'
    ? toTraditionalChinese(safeStoryRaw)
    : (CJK_REGEX.test(safeStoryRaw) ? '' : safeStoryRaw);
  const safeVisual = input.locale === 'zh-TW'
    ? toTraditionalChinese(safeVisualRaw)
    : (CJK_REGEX.test(safeVisualRaw) ? '' : safeVisualRaw);
  const safeRefine = input.locale === 'zh-TW'
    ? toTraditionalChinese(safeRefineRaw)
    : safeRefineRaw;

  const metalDirection = input.blueprint.metalPurityLock
    ? `${input.blueprint.metalPurityLock} tones (STRICTLY honor ${input.blueprint.lockedKaratToken} in any callout or hallmark — do not substitute any other karat)`
    : `${METAL_COLOR_BY_TONE[input.brief.tone]} tones`;

  const purityExample = input.blueprint.lockedKaratToken ?? 'karat hallmark';
  const paperMarkClause =
    'PAPER MARGIN FOR STUDIO LETTERHEAD: Leave the top-left paper margin (roughly top 12% × left 26%) clean warm blank paper with no text or drawn jewelry, because our print studio stamps the official NOVORA stationery letterhead there AFTER illustration (paper branding ONLY, completely separate from physical jewelry engraving). Do NOT hand-letter or draw your own "NOVORA" corner watermark.';
  const langNote = input.locale === 'zh-TW'
    ? `STRICT LANGUAGE LOCK (TRADITIONAL CHINESE ONLY): Every handwritten annotation, detail heading, and callout on the sketch sheet MUST be strictly in Traditional Chinese (繁體中文). ZERO Simplified Chinese characters and ZERO English descriptive sentences (only the "NOVORA" brand mark, metal purity code like ${purityExample}, and units like ct/cm may use Latin characters). ${paperMarkClause}`
    : `STRICT LANGUAGE LOCK (ENGLISH ONLY): Every handwritten annotation, detail heading, and callout on the sketch sheet MUST be strictly in English. ZERO Chinese characters anywhere on the paper. ${paperMarkClause}`;

  return [
    'Editorial bespoke fine jewelry hand-drawn concept sketch sheet on warm archival ivory cotton paper (#faf9f7).',
    'Medium: delicate graphite pencil construction lines, subtle architectural compass marks, soft colored-pencil & transparent watercolor/gouache washes capturing luminous gemstone facets and gentle metallic sheen.',
    `Piece type: ${input.blueprint.lockedCategory} (${input.blueprint.topology}). Mood & silhouette: ${input.brief.vibe}. Metal & palette direction: ${metalDirection}.`,
    input.blueprint.styleDnaSummary
      ? `LOCKED STYLE DNA (MUST BE VISIBLY EXPRESSED IN METALWORK & SILHOUETTE): ${input.blueprint.styleDnaSummary}`
      : '',
    input.blueprint.exactStoneSpec ? `Stone specification: ${input.blueprint.exactStoneSpec}.` : '',
    input.blueprint.exactLengthSpec ? `Target length proportion: ${input.blueprint.exactLengthSpec}.` : '',
    safeStory ? `Client inspiration & story: ${safeStory}` : '',
    safeVisual ? `Visual details to highlight: ${safeVisual}` : '',
    safeVisualEn ? `Client architectural brief: ${safeVisualEn}` : '',
    input.blueprint.layoutPlan,
    'EXACT HANDWRITTEN CALLOUTS TO RENDER ON PAPER (use ONLY these labels, cleanly placed with thin pencil pointer arrows):',
    ...input.blueprint.localizedCallouts.map((c) => `- ${c}`),
    'MANDATORY JEWELRY ENGINEERING RULES:',
    ...input.blueprint.mandatoryConstraints.map((rule) => `- ${rule}`),
    'FORBIDDEN STRUCTURAL ERRORS (ZERO TOLERANCE):',
    ...input.blueprint.forbiddenErrors.map((err) => `- ${err}`),
    'Silently ensure realistic, wearable, castable fine jewelry proportions (balanced band thickness, secure gem seating, refined symmetry).',
    input.isRefinement && safeRefine
      ? `CRITICAL REFINEMENT CORRECTION on the attached previous sketch: completely fix and redraw every structural, clasp, stone-sizing, placement, or annotation flaw described by the client below, while preserving unaffected elements and ivory cotton paper style: ${safeRefine}`
      : '',
    !input.isRefinement && input.hasReferenceImage
      ? `ATTACHED INSPIRATION PHOTO RULE: Use the attached image ONLY as visual inspiration for aesthetic mood, texture, color palette, or motif vocabulary. Transform those cues cleanly into the LOCKED piece category (${input.blueprint.lockedCategory}) rendered as a hand-drawn NOVORA sketchbook illustration on warm ivory cotton paper — NEVER copy a different jewelry category from the photo.`
      : '',
    input.qaRepairInstructions && input.qaRepairInstructions.length > 0
      ? [
          'PRE-DELIVERY STRUCTURAL QA REPAIR MANDATE (the previous draft failed automated jewelry-geometry inspection — fix EVERY item below):',
          ...input.qaRepairInstructions.map((fix) => `- FIX: ${fix}`),
        ].join('\n')
      : '',
    langNote,
    'Strictly NO prices, NO dollar figures, NO millimeter spec tables, NO extra unrelated jewelry pieces, NO cluttered UI frames.',
  ].filter(Boolean).join('\n');
}

export function auditPromptSelfConsistency(
  prompt: string,
  blueprint: CompiledSketchBlueprint,
): { ok: boolean; conflicts: string[] } {
  const conflicts: string[] = [];
  const lower = prompt.toLowerCase();

  if (!prompt.includes('STRICT PIECE LOCK')) {
    conflicts.push('MISSING_PIECE_TYPE_LOCK');
  }
  if (blueprint.lockedCategory === 'ring' && prompt.includes('Piece type: pendant')) {
    conflicts.push('PIECE_TYPE_CONFLICT_RING_AS_PENDANT');
  }
  if (blueprint.styleDnaSummary && !prompt.includes('LOCKED STYLE DNA')) {
    conflicts.push('MISSING_STYLE_DNA_LOCK');
  }

  if (blueprint.lockedKaratToken === '14K' && !/\b18\s*k\b|18k/i.test(blueprint.rawSourceText) && /\b18k\b/i.test(prompt)) {
    conflicts.push('KARAT_LEAK_18K_IN_14K_LOCK');
  }
  if (blueprint.lockedKaratToken === '18K' && !/\b14\s*k\b|14k/i.test(blueprint.rawSourceText) && /\b14k\b/i.test(prompt)) {
    conflicts.push('KARAT_LEAK_14K_IN_18K_LOCK');
  }
  if (blueprint.flags.hasHallmarkOrLogo && (!lower.includes('180°') || !lower.includes('wearing'))) {
    conflicts.push('MISSING_BACKSIDE_180_SEPARATION');
  } else if (blueprint.flags.hasHallmarkOrLogo && !blueprint.flags.wantsBrandHallmarkOnMetal && !prompt.includes('NO BRAND LOGO ON METAL')) {
    conflicts.push('MISSING_NO_BRAND_LOGO_ON_CUSTOM_ENGRAVING_GUARD');
  } else if (!blueprint.flags.hasHallmarkOrLogo && !prompt.includes('NO ENGRAVING / NO HALLMARK ON JEWELRY METAL')) {
    conflicts.push('MISSING_NO_UNREQUESTED_STAMP_GUARD');
  }
  if (!prompt.includes('PAPER MARGIN FOR STUDIO LETTERHEAD')) {
    conflicts.push('MISSING_BRAND_ENGRAVING_SEPARATION');
  }
  {
    const start = prompt.indexOf('EXACT HANDWRITTEN CALLOUTS');
    const end = prompt.indexOf('MANDATORY JEWELRY ENGINEERING RULES:');
    if (start >= 0 && end > start && /\b(?:9|10)\s*k\b/i.test(prompt.slice(start, end))) {
      conflicts.push('DISALLOWED_LOW_KARAT_LEAK');
    }
  }
  if (blueprint.topology === 'tennis_line_bracelet') {
    if (!lower.includes('never draw small or large diamonds facing inward')) conflicts.push('MISSING_INNER_ARC_GUARD');
    if (!lower.includes('blank plain gold nameplate')) conflicts.push('MISSING_OUTER_GEM_FACE_LOGO_GUARD');
  }
  if (blueprint.locale === 'en') {
    if (!prompt.includes('STRICT LANGUAGE LOCK (ENGLISH ONLY)')) conflicts.push('MISSING_EN_LANGUAGE_LOCK');
    const start = prompt.indexOf('EXACT HANDWRITTEN CALLOUTS');
    const end = prompt.indexOf('MANDATORY JEWELRY ENGINEERING RULES:');
    if (start >= 0 && end > start && CJK_REGEX.test(prompt.slice(start, end))) {
      conflicts.push('CJK_LEAK_IN_EN_CALLOUTS');
    }
  } else {
    if (!prompt.includes('STRICT LANGUAGE LOCK (TRADITIONAL CHINESE ONLY)')) conflicts.push('MISSING_ZHTW_LANGUAGE_LOCK');
    for (const bad of SIMPLIFIED_LEAK_TOKENS) {
      if (prompt.includes(bad)) {
        conflicts.push(`SIMPLIFIED_LEAK_IN_ZHTW:${bad}`);
        break;
      }
    }
  }
  if (!lower.includes('no prices')) conflicts.push('MISSING_NO_PRICE_GUARD');

  return { ok: conflicts.length === 0, conflicts };
}
