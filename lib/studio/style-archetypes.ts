import type { SketchTone, SketchVibe } from './sketchbook';

export type StudioLocale = 'en' | 'zh-TW';
export type StyleGroup = 'classic' | 'trend' | 'future' | 'culture';

export type StyleArchetype = {
  id: string;
  group: StyleGroup;
  labelEn: string;
  labelTw: string;
  taglineEn: string;
  taglineTw: string;
  studioVibe: SketchVibe;
  defaultTone: SketchTone;
  previewPlateId: string;
  promptEn: string;
};

export const STYLE_ARCHETYPES: readonly StyleArchetype[] = [
  {
    id: 'quiet_minimal',
    group: 'classic',
    labelEn: 'Quiet Minimal',
    labelTw: '極簡留白',
    taglineEn: 'Pure geometry, fine lines, effortless daily wear.',
    taglineTw: '純淨線條、克制留白，耐看百搭的日常質感。',
    studioVibe: 'minimal',
    defaultTone: 'cool_white',
    previewPlateId: 'plate-31-studio-study-05',
    promptEn: 'quiet minimalist fine jewelry silhouette, razor-clean proportions, airy negative space, subtle flush or micro-prong detailing, understated luxury',
  },
  {
    id: 'botanical_nature',
    group: 'classic',
    labelEn: 'Nature & Botanical',
    labelTw: '自然植藝',
    taglineEn: 'Soft vines, dew-like stones, organic flowing stems.',
    taglineTw: '柔美藤蔓、花葉脈絡與露珠般的自然靈氣。',
    studioVibe: 'romantic',
    defaultTone: 'rose_gold',
    previewPlateId: 'plate-03-rose-vine-ring',
    promptEn: 'organic botanical fine jewelry inspired by delicate vines, leaf veins, budding petals, and morning dewdrop gemstone accents with graceful asymmetry',
  },
  {
    id: 'heirloom_vintage',
    group: 'classic',
    labelEn: 'Vintage Heirloom',
    labelTw: '復古傳世',
    taglineEn: 'Antique elegance, warm tones, timeless gallery grace.',
    taglineTw: '溫潤年代感、優雅復古韻味與值得傳承的氣質。',
    studioVibe: 'heirloom',
    defaultTone: 'color_gem',
    previewPlateId: 'plate-05-emerald-sketch-to-finished',
    promptEn: 'heirloom vintage-inspired fine jewelry with delicate milgrain edges, refined gallery scrollwork, balanced classic proportions, and rich centerpiece gemstone character',
  },
  {
    id: 'art_deco',
    group: 'classic',
    labelEn: 'Art Deco Geometric',
    labelTw: '裝飾藝術幾何',
    taglineEn: 'Stepped symmetry, crisp baguette lines, gilded poise.',
    taglineTw: '對稱階梯幾何、俐落長階梯切面與復古摩登張力。',
    studioVibe: 'architectural',
    defaultTone: 'warm_gold',
    previewPlateId: 'plate-14-art-deco-drop-earrings',
    promptEn: 'Art Deco fine jewelry featuring symmetrical stepped facets, crisp octagonal or fan geometry, rhythmic linear accents, and high-fashion poise',
  },
  {
    id: 'old_money_quiet',
    group: 'classic',
    labelEn: 'Old Money & Parisian Chic',
    labelTw: '老錢風 · 法式優雅',
    taglineEn: 'Warm gold poise, understated wealth, effortless grace.',
    taglineTw: '低調溫潤的法式貴氣，不張揚卻自帶高級鬆弛感。',
    studioVibe: 'minimal',
    defaultTone: 'warm_gold',
    previewPlateId: 'plate-18-carousel-ring-study',
    promptEn: 'old-money Parisian quiet-luxury fine jewelry featuring buttery polished yellow gold, refined classic proportions, discreet radiant diamonds, and timeless heirloom poise',
  },
  {
    id: 'biker_gothic_silver',
    group: 'trend',
    labelEn: 'Heavy Silver & Rock Gothic',
    labelTw: '重工銀飾 · 搖滾十字',
    taglineEn: 'Oxidized heavy silver, carved crosses, biker luxury.',
    taglineTw: '做舊重工銀雕、立體十字與鳶尾浮雕的搖滾街頭張力。',
    studioVibe: 'sculptural',
    defaultTone: 'cool_white',
    previewPlateId: 'plate-06-wolf-tooth-pendant',
    promptEn: 'original heavyweight rock-gothic atelier fine silver/white-gold jewelry featuring deep hand-carved flared cross reliefs, sculpted fleur-de-lis or botanical scroll motifs, blackened oxidized recessed patina contrasting bright raised ridges, and bold biker-luxury presence (100% original design with zero third-party trademark stamps)',
  },
  {
    id: 'dark_gothic',
    group: 'trend',
    labelEn: 'Dark Gothic',
    labelTw: '暗黑哥德',
    taglineEn: 'Cathedral silhouettes, sharp thorns, moody contrast.',
    taglineTw: '銳利拱廊輪廓、冷冽黑銀對比與深邃暗黑美學。',
    studioVibe: 'sculptural',
    defaultTone: 'cool_white',
    previewPlateId: 'plate-07-gothic-cat-pendant',
    promptEn: 'dark gothic fine jewelry with pointed cathedral arches, sharp sculptural filigree, blackened/oxidized white-metal contrast, and brooding crimson, onyx, or deep sapphire accents',
  },
  {
    id: 'y2k_liquid_chrome',
    group: 'trend',
    labelEn: 'Y2K Liquid Chrome',
    labelTw: 'Y2K 液態金屬 · 甜酷',
    taglineEn: 'Mirror-smooth curves, playful stars, neo-2000s shine.',
    taglineTw: '鏡面流動金屬、星形與愛心廓形的千禧甜酷風。',
    studioVibe: 'sculptural',
    defaultTone: 'cool_white',
    previewPlateId: 'plate-17-modern-bangle-bracelet',
    promptEn: 'Y2K liquid-chrome fine jewelry featuring glossy puffed metallic contours, playful sleek star or curved heart accents, bright polished platinum/silver sheen, and cool edgy pop sensibility',
  },
  {
    id: 'hiphop_iced',
    group: 'trend',
    labelEn: 'Street Bold & Iced Pavé',
    labelTw: '街頭潮奢 · 滿鑽張力',
    taglineEn: 'Substantial links, dense radiance, statement confidence.',
    taglineTw: '份量感鍊節與密集鑲鑽火彩，耀眼自信的街頭氣場。',
    studioVibe: 'architectural',
    defaultTone: 'cool_white',
    previewPlateId: 'plate-16-gem-link-bracelet',
    promptEn: 'bold contemporary street-luxury fine jewelry featuring substantial interlocking links, crisp architectural bezels, lush closely-set iced pave diamond sparkle, and confident high-impact wearability',
  },
  {
    id: 'raw_metal',
    group: 'trend',
    labelEn: 'Raw Metal & Industrial',
    labelTw: '金屬工業風',
    taglineEn: 'Bold solid planes, brushed sheen, sculptural weight.',
    taglineTw: '厚實金屬塊面、拉絲錘紋質感與冷峻個性。',
    studioVibe: 'architectural',
    defaultTone: 'warm_gold',
    previewPlateId: 'plate-09-modern-bold-statement-ring',
    promptEn: 'bold raw-metal industrial fine jewelry featuring heavy sculptural planes, subtle brushed or hammered satin metal texture, confident chamfered edges, and minimal restrained stone use',
  },
  {
    id: 'mecha_armor',
    group: 'future',
    labelEn: 'Mecha & Armor',
    labelTw: '機甲裝甲',
    taglineEn: 'Chamfered plates, crisp seams, wearable precision.',
    taglineTw: '俐落斜切裝甲層次、精工接縫與未來戰甲張力。',
    studioVibe: 'architectural',
    defaultTone: 'cool_white',
    previewPlateId: 'plate-13-modern-bold-kite-ring',
    promptEn: 'mecha-inspired armor fine jewelry featuring chamfered interlocking metal plates, crisp angular bevel seams, structural shield facets, and precision-engineered wearable balance',
  },
  {
    id: 'cyberpunk_future',
    group: 'future',
    labelEn: 'Cyberpunk & Neo-Tech',
    labelTw: '賽博龐克未來',
    taglineEn: 'Electric color accents, sleek channels, neon poise.',
    taglineTw: '前衛幾何軌道、冷冽金屬與霓虹電光感寶石撞色。',
    studioVibe: 'sculptural',
    defaultTone: 'color_gem',
    previewPlateId: 'plate-10-modern-bold-geometric-necklace',
    promptEn: 'cyberpunk neo-futuristic fine jewelry combining sleek faceted channel lines, asymmetrical cyber-lattice geometry, brushed platinum/dark rhodium accents, and vivid electric cyan, blue-violet, or magenta gemstone highlights',
  },
  {
    id: 'sculptural_fluid',
    group: 'future',
    labelEn: 'Liquid Sculptural',
    labelTw: '流動雕塑',
    taglineEn: 'Molten curves, water-like waves, tactile warmth.',
    taglineTw: '如水波與融金般自然流轉，貼合手部曲線的雕塑感。',
    studioVibe: 'sculptural',
    defaultTone: 'color_gem',
    previewPlateId: 'plate-02-ocean-harmony-ring',
    promptEn: 'liquid molten sculptural fine jewelry with smooth undulating waves, organic asymmetric contour wrapping gracefully around the skin, and luminous flowing gemstone placement',
  },
  {
    id: 'japanese_zen',
    group: 'culture',
    labelEn: 'Japanese Zen & Wabi-Sabi',
    labelTw: '日式禪意 · 侘寂',
    taglineEn: 'Quiet imperfection, soft matte gold, serene stillness.',
    taglineTw: '侘寂留白、溫潤霧金肌理與如靜水般的克制之美。',
    studioVibe: 'minimal',
    defaultTone: 'warm_gold',
    previewPlateId: 'plate-01-water-in-motion-ring',
    promptEn: 'Japanese Zen wabi-sabi fine jewelry featuring serene asymmetry, gentle hand-forged organic contours, soft satin matte gold finish, understated poetic negative space, and calm quiet balance',
  },
  {
    id: 'western_sacred',
    group: 'culture',
    labelEn: 'Western Sacred & Faith',
    labelTw: '西式信仰 · 聖殿',
    taglineEn: 'Cross motifs, haloed light, timeless devotion.',
    taglineTw: '十字架、聖殿拱窗與光環意象的典雅信仰符碼。',
    studioVibe: 'heirloom',
    defaultTone: 'warm_gold',
    previewPlateId: 'plate-24-carousel-stud-earrings',
    promptEn: 'Western sacred faith-inspired fine jewelry incorporating refined cross silhouettes, delicate rose-window or Gothic-arch gallery detailing, luminous radiant stones, and dignified devotional elegance',
  },
  {
    id: 'celestial_cosmic',
    group: 'culture',
    labelEn: 'Celestial & Starlight',
    labelTw: '星月宇宙',
    taglineEn: 'Crescent arcs, radial starlight, dreamy night hues.',
    taglineTw: '新月弧光、放射星芒與靜謐夜空般的藍金色調。',
    studioVibe: 'romantic',
    defaultTone: 'color_gem',
    previewPlateId: 'plate-28-studio-study-02',
    promptEn: 'celestial starlight fine jewelry featuring delicate crescent curves, subtle starburst engraving, deep twilight blue or teal center gemstones, and airy floating diamond sparkles',
  },
  {
    id: 'baroque_pearl',
    group: 'culture',
    labelEn: 'Romantic Pearl & Fairycore',
    labelTw: '巴洛克珍珠 · 仙氣',
    taglineEn: 'Iridescent luster, organic silhouettes, soft poetry.',
    taglineTw: '天然珍珠柔光、輕盈有機線條與溫柔仙氣韻味。',
    studioVibe: 'romantic',
    defaultTone: 'cool_white',
    previewPlateId: 'plate-30-studio-study-04',
    promptEn: 'romantic Baroque pearl and ethereal fairycore fine jewelry featuring luminous organic pearl luster, whisper-thin sculptural metal cradles, soft sparkling accents, and poetic lightness',
  },
  {
    id: 'totem_pet',
    group: 'culture',
    labelEn: 'Totem & Companion',
    labelTw: '圖騰與萌寵',
    taglineEn: 'Meaningful animals, protective emblems, personal icons.',
    taglineTw: '毛孩紀念、狼牙羽翼或專屬圖騰，把故事隨身佩帶。',
    studioVibe: 'sculptural',
    defaultTone: 'warm_gold',
    previewPlateId: 'plate-58-studio-study-32',
    promptEn: 'bespoke sculpted totem or beloved companion animal fine jewelry rendered in refined miniature relief with crisp expressive contours, optional subtle enamel pigment, and fine-jewelry polish',
  },
];

export function findStyleArchetype(id?: string | null): StyleArchetype | undefined {
  if (!id) return undefined;
  return STYLE_ARCHETYPES.find((item) => item.id === id);
}

export function resolveSelectedStyles(ids?: readonly string[]): StyleArchetype[] {
  if (!ids?.length) return [];
  const seen = new Set<string>();
  const out: StyleArchetype[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const match = findStyleArchetype(id);
    if (match) {
      seen.add(id);
      out.push(match);
    }
  }
  return out;
}

export function buildStyleStarterMessage(
  styles: readonly StyleArchetype[],
  locale: StudioLocale,
  customStyle?: string,
): string {
  const custom = customStyle?.trim() ?? '';
  if (!styles.length && !custom) {
    return locale === 'zh-TW'
      ? '我還沒有特別明確的靈感，可以先幫我推薦幾種方向嗎？'
      : 'I do not have a fixed idea yet — could you suggest a few inspiring directions?';
  }
  if (!styles.length && custom) {
    return locale === 'zh-TW'
      ? `我還沒有定型圖樣，但想嘗試「${custom}」這個風格方向，可以從這裡引導我嗎？`
      : `I do not have a fixed sketch yet, but I would love to explore "${custom}" — could you guide me from here?`;
  }
  const names = styles.map((s) => (locale === 'zh-TW' ? s.labelTw : s.labelEn));
  if (custom) {
    names.push(custom);
  }
  if (names.length === 1) {
    return locale === 'zh-TW'
      ? `我還沒有明確的想法，但很喜歡「${names[0]}」的氣質，可以從這個方向引導我嗎？`
      : `I do not have a fixed design yet, but I am drawn to ${names[0]} — could you guide me from here?`;
  }
  return locale === 'zh-TW'
    ? `我還沒有明確的想法，但想把「${names.join(' ＋ ')}」的感覺融合起來，可以引導我嗎？`
    : `I do not have a fixed design yet, but I would love to blend ${names.join(' + ')} — could you guide me from here?`;
}
