import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const { loadSketchbookPlates } = await import('../lib/studio/sketchbook.ts');
const {
  buildStyleStarterMessage,
  resolveSelectedStyles,
  STYLE_ARCHETYPES,
} = await import('../lib/studio/style-archetypes.ts');
const {
  auditPromptSelfConsistency,
  buildGuardedSketchPrompt,
  compileSketchBlueprint,
  toTraditionalChinese,
} = await import('../lib/studio/sketch-guardrails.ts');
const { parseVisionQaJson, shouldAutoRepairSketch } = await import('../lib/studio/sketch-qa.ts');
const { buildStudioMailtoUrl } = await import('../lib/studio/i18n.ts');

test('all 18 style archetypes map to real 59-plate assets, support custom fusion, and have zero Simplified-only tokens', () => {
  assert.equal(STYLE_ARCHETYPES.length, 18);
  const plateIds = new Set(loadSketchbookPlates().map((p) => p.id));
  for (const s of STYLE_ARCHETYPES) {
    assert.ok(plateIds.has(s.previewPlateId), `Missing plate ${s.previewPlateId} for ${s.id}`);
  }
  const blend = resolveSelectedStyles(['mecha_armor', 'biker_gothic_silver']);
  assert.equal(blend.length, 2);
  assert.ok(buildStyleStarterMessage([], 'zh-TW', '蒸氣龐克齒輪').includes('蒸氣龐克齒輪'));
  assert.ok(buildStyleStarterMessage(blend, 'en', 'Norse runes').includes('Norse runes'));

  for (const rel of ['../lib/studio/style-archetypes.ts', '../lib/studio/i18n.ts']) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    for (const word of ['定制', '绘制', '联系', '确认', '免费', '注册', '登录', '账号', '运费', '关税', '隐私', '订阅', '订单', '坠饰', '手链', '耳饰', '机甲', '赛博']) {
      assert.equal(src.includes(word), false, `Found Simplified-only token "${word}" in ${rel}`);
    }
  }
});

test('tennis bracelet 14K hidden diamond clasp locks 3-zone layout, karat, and strict locale script', () => {
  const briefTw = {
    title: '30分培育鑽石黃金網球手鏈',
    category: 'bracelet',
    vibe: 'minimal',
    tone: 'warm_gold',
    storySummary: '我想做一条 30分的培育钻石的网球手链 隐藏式开关 扣头镶钻 长度16.5cm 14k黄材质 字印 刻网站logo',
    visualElements: '等徑培育鑽石連續排布，隱藏式鑽石扣頭，背面佩戴面刻網站logo字印。',
  };
  const bpTw = compileSketchBlueprint({ locale: 'zh-TW', brief: briefTw });
  assert.equal(bpTw.lockedKaratToken, '14K');
  assert.equal(bpTw.flags.hasDualSideDetails, true);
  const promptTw = buildGuardedSketchPrompt({ locale: 'zh-TW', brief: briefTw, isRefinement: false, blueprint: bpTw });
  assert.equal(/\b18K\b/i.test(promptTw), false);
  assert.equal(auditPromptSelfConsistency(promptTw, bpTw).ok, true);

  const briefEn = { ...briefTw, title: 'Tennis Bracelet', visualElements: '14K yellow gold tennis bracelet with uniform 0.30ct lab diamonds.' };
  const bpEn = compileSketchBlueprint({ locale: 'en', brief: briefEn });
  const promptEn = buildGuardedSketchPrompt({ locale: 'en', brief: briefEn, isRefinement: false, blueprint: bpEn });
  assert.equal(/[\u4e00-\u9fff]/.test(promptEn), false);
  assert.equal(auditPromptSelfConsistency(promptEn, bpEn).ok, true);
});

test('Vision QA parser gates critical defects and mailto builder encodes sketch details', () => {
  const parsed = parseVisionQaJson('```json\n{"passed":false,"defects":[{"code":"MIXED_FRONT_BACK_STRIP","severity":"critical","summary":"mixed","fixInstruction":"flip 180"}]}\n```');
  assert.equal(shouldAutoRepairSketch({ audited: true, passed: false, defects: parsed.defects, durationMs: 500 }), true);
  assert.equal(shouldAutoRepairSketch({ audited: false, passed: true, defects: [], durationMs: 0 }), false);
  const mailto = buildStudioMailtoUrl({ to: 'studio@novora.design', locale: 'en', sketchId: 'SKT-1234', title: 'Tennis Bracelet' });
  assert.ok(mailto.startsWith('mailto:studio%40novora.design?'));
  assert.ok(mailto.includes('SKT-1234'));
});

test('toTraditionalChinese normalizes common Simplified terms and studio-sketch reuses OPENAI_FIRST_PREVIEW_MODEL', () => {
  const converted = toTraditionalChinese('钻石网球手链定制设计');
  assert.equal(converted, '鑽石網球手鍊客製設計');
  for (const ch of ['钻', '网', '链', '定', '设', '计']) {
    assert.equal(converted.includes(ch), false, `Found Simplified char "${ch}" in "${converted}"`);
  }

  const routeSrc = readFileSync(new URL('../app/api/studio-sketch/route.ts', import.meta.url), 'utf8');
  assert.ok(routeSrc.includes('OPENAI_FIRST_PREVIEW_MODEL'), 'Expected studio-sketch route to reuse OPENAI_FIRST_PREVIEW_MODEL');
  assert.equal(routeSrc.includes('gpt-image-2.6-sunburst'), false, 'Stale model default gpt-image-2.6-sunburst must be removed');
});
