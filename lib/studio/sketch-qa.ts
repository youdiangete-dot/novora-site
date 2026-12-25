import type { CompiledSketchBlueprint } from './sketch-guardrails';

export type SketchQaDefectCode =
  | 'INNER_ARC_GEMS'
  | 'MIXED_FRONT_BACK_STRIP'
  | 'LOGO_ON_GEM_FACE'
  | 'BROKEN_STONE_UNIFORMITY'
  | 'KARAT_OR_CALLOUT_CONTRADICTION'
  | 'LOCALE_LANGUAGE_MISMATCH'
  | 'OTHER_STRUCTURAL';

export type SketchQaDefect = {
  code: SketchQaDefectCode;
  severity: 'critical' | 'minor';
  summary: string;
  fixInstruction: string;
};

export type SketchVisionQaResult = {
  audited: boolean;
  passed: boolean;
  defects: SketchQaDefect[];
  usage?: unknown;
  durationMs: number;
  skipReason?: string;
};

const VALID_CODES = new Set<SketchQaDefectCode>([
  'INNER_ARC_GEMS',
  'MIXED_FRONT_BACK_STRIP',
  'LOGO_ON_GEM_FACE',
  'BROKEN_STONE_UNIFORMITY',
  'KARAT_OR_CALLOUT_CONTRADICTION',
  'LOCALE_LANGUAGE_MISMATCH',
  'OTHER_STRUCTURAL',
]);

export function parseVisionQaJson(rawText: string): { passed: boolean; defects: SketchQaDefect[] } | null {
  const unfenced = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const match = /\{[\s\S]*\}/.exec(unfenced);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as { passed?: unknown; defects?: unknown };
    if (typeof parsed.passed !== 'boolean') return null;
    const rawDefects = Array.isArray(parsed.defects) ? parsed.defects : [];
    const defects: SketchQaDefect[] = [];
    for (const item of rawDefects.slice(0, 8)) {
      if (!item || typeof item !== 'object') continue;
      const d = item as Record<string, unknown>;
      if (
        typeof d.code !== 'string' ||
        !VALID_CODES.has(d.code as SketchQaDefectCode) ||
        (d.severity !== 'critical' && d.severity !== 'minor') ||
        typeof d.summary !== 'string' ||
        typeof d.fixInstruction !== 'string'
      ) {
        continue;
      }
      defects.push({
        code: d.code as SketchQaDefectCode,
        severity: d.severity,
        summary: d.summary.trim().slice(0, 260),
        fixInstruction: d.fixInstruction.trim().slice(0, 360),
      });
    }
    return { passed: parsed.passed, defects };
  } catch {
    return null;
  }
}

export function shouldAutoRepairSketch(qa: SketchVisionQaResult): boolean {
  return qa.audited && !qa.passed && qa.defects.some((d) => d.severity === 'critical');
}

export async function auditSketchImageStructure(input: {
  imageBytes: Buffer;
  mimeType: string;
  blueprint: CompiledSketchBlueprint;
  locale: 'en' | 'zh-TW';
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<SketchVisionQaResult> {
  if (process.env.NOVORA_SKETCH_VISION_QA?.trim() === '0') {
    return { audited: false, passed: true, defects: [], durationMs: 0, skipReason: 'disabled_by_env' };
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return { audited: false, passed: true, defects: [], durationMs: 0, skipReason: 'missing_openai_key' };
  }

  const startedAt = Date.now();
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const qaModel = process.env.NOVORA_SKETCH_QA_MODEL?.trim() || process.env.OPENAI_MODEL?.trim() || 'gpt-4.1';
  const timeout = AbortSignal.timeout(input.timeoutMs ?? 18_000);
  const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;

  const qaPrompt = [
    'You are a strict fine-jewelry technical CAD & sketch structural inspector.',
    'Inspect ONLY objective physical / 3D-perspective / 2D-plane structural logic errors in this jewelry concept sketch. Do NOT nitpick watercolor style or paper texture.',
    `Piece topology: ${input.blueprint.topology}.`,
    `Locked metal purity: ${input.blueprint.metalPurityLock ?? 'unspecified'}.`,
    `Dual-side details: ${input.blueprint.flags.hasDualSideDetails}.`,
    'Check specifically for these 6 defects:',
    '1. INNER_ARC_GEMS (CRITICAL): On a 3/4 oval bracelet/ring loop, does the far back INNER arc (facing skin) show diamonds facing inward toward the wrist/finger?',
    '2. MIXED_FRONT_BACK_STRIP (CRITICAL): Does any close-up detail strip show front-facing diamonds flanking a back-side engraved metal logo plate ("NOVORA" or karat) on the same plane?',
    '3. LOGO_ON_GEM_FACE (CRITICAL): Is an engraved brand logo or blank plain metal rectangle stamped on the OUTER gemstone face interrupting a continuous diamond line? (Ignore the subtle paper corner watermark NOVORA signature.)',
    '4. BROKEN_STONE_UNIFORMITY (CRITICAL): If uniform stone continuity over a hidden diamond clasp was requested, are clasp stones conspicuously tiny dots, missing, or replaced by plain gold?',
    '5. KARAT_OR_CALLOUT_CONTRADICTION: Does a callout arrow contradict what is drawn at its tip, show a wrong karat label, or include any price / dollar amount?',
    input.locale === 'en'
      ? '6. LOCALE_LANGUAGE_MISMATCH (CRITICAL): Are there ANY Chinese characters anywhere on this English sketch sheet?'
      : '6. LOCALE_LANGUAGE_MISMATCH (CRITICAL): Are handwritten detail annotations written in English prose instead of Traditional Chinese (繁體中文), OR do they contain Simplified Chinese characters instead of Traditional Chinese?',
    'Respond with ONLY valid JSON (no markdown):',
    '{"passed": boolean, "defects": [{"code": "INNER_ARC_GEMS"|"MIXED_FRONT_BACK_STRIP"|"LOGO_ON_GEM_FACE"|"BROKEN_STONE_UNIFORMITY"|"KARAT_OR_CALLOUT_CONTRADICTION"|"LOCALE_LANGUAGE_MISMATCH"|"OTHER_STRUCTURAL", "severity": "critical"|"minor", "summary": "...", "fixInstruction": "..."}]}',
  ].join('\n');

  try {
    const dataUrl = `data:${input.mimeType};base64,${input.imageBytes.toString('base64')}`;
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: qaModel,
        temperature: 0,
        max_tokens: 450,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: qaPrompt },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
      signal,
    });
    if (!res.ok) {
      return { audited: false, passed: true, defects: [], durationMs: Date.now() - startedAt, skipReason: `http_${res.status}` };
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: unknown;
    };
    const text = json.choices?.[0]?.message?.content ?? '';
    const parsed = parseVisionQaJson(text);
    const durationMs = Date.now() - startedAt;
    if (!parsed) {
      return { audited: false, passed: true, defects: [], usage: json.usage, durationMs, skipReason: 'unparseable_qa_json' };
    }
    const hasCritical = parsed.defects.some((d) => d.severity === 'critical');
    return {
      audited: true,
      passed: parsed.passed && !hasCritical,
      defects: parsed.defects,
      usage: json.usage,
      durationMs,
    };
  } catch {
    return { audited: false, passed: true, defects: [], durationMs: Date.now() - startedAt, skipReason: 'qa_error' };
  }
}
