import sketchbook59 from './sketchbook-59.json' with { type: 'json' };

export type SketchCategory = 'ring' | 'pendant' | 'earring' | 'bracelet' | 'custom';
export type SketchVibe = 'minimal' | 'romantic' | 'architectural' | 'heirloom' | 'sculptural';
export type SketchTone = 'warm_gold' | 'cool_white' | 'rose_gold' | 'color_gem';

export type SketchPlate = {
  id: string;
  src: string;
  titleEn: string;
  titleTw: string;
  category: SketchCategory;
  vibe: SketchVibe;
  tone: SketchTone;
  tags: string[];
};

const SIMPLIFIED_TO_TRADITIONAL_QUERY_MAP: Record<string, string> = {
  '\u7f51': '\u7db2',
  '\u94fe': '\u934a',
  '\u94bb': '\u947d',
  '\u7eff': '\u7da0',
  '\u84dd': '\u85cd',
  '\u5170': '\u85cd',
  '\u5760': '\u589c',
  '\u9970': '\u98fe',
  '\u73af': '\u74b0',
  '\u7ebf': '\u7dda',
  '\u732b': '\u8c93',
  '\u8ba2': '\u8a02',
  '\u5236': '\u88fd',
  '\u8ba1': '\u8a08',
  '\u9ec4': '\u9ec3',
  '\u7ea2': '\u7d05',
  '\u5b9d': '\u5bf6',
  '\u9897': '\u9846',
  '\u7ea4': '\u7e96',
  '\u7ec6': '\u7d30',
  '\u9576': '\u9472',
  '\u956f': '\u9432',
  '\u590d': '\u5fa9',
};

function normalizeQueryToTraditional(input: string): string {
  let out = '';
  for (const ch of input) {
    out += SIMPLIFIED_TO_TRADITIONAL_QUERY_MAP[ch] ?? ch;
  }
  return out;
}

export const SKETCHBOOK_PLATES: SketchPlate[] = sketchbook59 as SketchPlate[];

export function loadSketchbookPlates(): SketchPlate[] {
  return SKETCHBOOK_PLATES;
}

export function findSketchPlateById(id?: string | null): SketchPlate | undefined {
  if (!id) return undefined;
  return SKETCHBOOK_PLATES.find((p) => p.id === id);
}

export function matchSketchPlate(criteria: {
  category?: string;
  vibe?: string;
  tone?: string;
  queryText?: string;
  plates?: SketchPlate[];
}): SketchPlate {
  const pool = criteria.plates?.length ? criteria.plates : SKETCHBOOK_PLATES;
  const rawQuery = criteria.queryText ?? '';
  const normalizedQuery = normalizeQueryToTraditional(rawQuery);
  const hay = `${criteria.category ?? ''} ${criteria.vibe ?? ''} ${criteria.tone ?? ''} ${rawQuery} ${normalizedQuery}`.toLowerCase();

  let best = pool[0];
  let bestScore = -1;

  for (const plate of pool) {
    let score = 0;
    if (criteria.category && plate.category === criteria.category) score += 8;
    if (criteria.vibe && plate.vibe === criteria.vibe) score += 4;
    if (criteria.tone && plate.tone === criteria.tone) score += 3;
    for (const tag of plate.tags) {
      if (hay.includes(tag.toLowerCase())) score += 2.5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = plate;
    }
  }

  return best;
}
