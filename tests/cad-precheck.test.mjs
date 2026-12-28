import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, next) {
    if (
      (specifier === './pricing' ||
        specifier === './sketch-guardrails' ||
        specifier === './style-archetypes' ||
        specifier === './sketchbook' ||
        specifier === './i18n') &&
      context.parentURL?.includes('/lib/studio/')
    ) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const {
  BAILS,
  BANDS,
  buildCadPrecheckSnapshot,
  buildCadPrecheckSummary,
  CAD_HERO_PLATES,
  CHAINS,
  CLASPS,
  computeCadPrecheckIssues,
  computeCadReceiptFingerprint,
  createDefaultCadPrecheckState,
  CUSTOM_BACKS,
  CUTS,
  EAR_BACKS,
  FINISHES,
  formatCadSpecForInquiry,
  getAllowedClasps,
  getAllowedPearlMounts,
  getAllowedSettings,
  getCadTileUrl,
  getCutOverlayUrl,
  getPearlOverlayUrl,
  HAND_SCALE_BASE_URL,
  HEIGHTS,
  PEARL_MOUNTS,
  PEARL_SHAPES,
  SETTINGS,
  sanitizeCadPrecheckState,
  validateCadPrecheckPayload,
} = await import('../lib/studio/cad-precheck.ts');

test('1. Full 5×6 matrix runs cleanly and every physical WebP & hero plate asset exists', () => {
  const allOptionSets = [
    FINISHES,
    CUTS,
    SETTINGS,
    PEARL_SHAPES,
    PEARL_MOUNTS,
    BANDS,
    HEIGHTS,
    BAILS,
    CHAINS,
    CLASPS,
    EAR_BACKS,
    CUSTOM_BACKS,
  ];
  for (const set of allOptionSets) {
    for (const item of set) {
      const url = getCadTileUrl(item.img);
      const diskPath = path.join(repoRoot, 'public', url);
      assert.ok(existsSync(diskPath), `Missing tile asset: ${url}`);
    }
  }
  assert.ok(existsSync(path.join(repoRoot, 'public', HAND_SCALE_BASE_URL)), 'Missing hand_scale_base.webp');
  for (const cut of CUTS) {
    const ov = getCutOverlayUrl(cut.id);
    assert.ok(existsSync(path.join(repoRoot, 'public', ov)), `Missing cut overlay: ${ov}`);
  }
  for (const ps of PEARL_SHAPES) {
    const ov = getPearlOverlayUrl(ps.id);
    assert.ok(existsSync(path.join(repoRoot, 'public', ov)), `Missing pearl overlay: ${ov}`);
  }
  for (const [cat, src] of Object.entries(CAD_HERO_PLATES)) {
    assert.ok(existsSync(path.join(repoRoot, 'public', src)), `Missing hero plate for ${cat}: ${src}`);
  }

  const cats = ['ring', 'pendant', 'bracelet', 'earring', 'custom'];
  const stoneModes = [
    { hasStones: true, stoneSource: 'lab_diamond' },
    { hasStones: true, stoneSource: 'natural_diamond' },
    { hasStones: true, stoneSource: 'sapphire' },
    { hasStones: true, stoneSource: 'emerald' },
    { hasStones: true, stoneSource: 'pearl' },
    { hasStones: false, stoneSource: 'lab_diamond' },
  ];

  let count = 0;
  for (const category of cats) {
    for (const sm of stoneModes) {
      const state = sanitizeCadPrecheckState({
        ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
        category,
        hasStones: sm.hasStones,
        stoneSource: sm.stoneSource,
      });
      const summary = buildCadPrecheckSummary(state);
      const snap = buildCadPrecheckSnapshot(state);
      for (const row of [...summary.confirmed, ...summary.delegated]) {
        assert.ok(row.label && row.value, `${category}/${sm.stoneSource}: empty summary row`);
        assert.equal(/\bundefined\b|\bNaN\b|\bnull\b/.test(`${row.label}: ${row.value}`), false);
      }
      assert.equal(/\bNaN\b|"undefined"/.test(JSON.stringify(snap)), false);
      count += 1;
    }
  }
  assert.equal(count, 30);
});

test('2. V-prong visibility and sanitization match pointed vs non-pointed cuts', () => {
  for (const cut of ['round', 'oval', 'emerald', 'radiant', 'cushion']) {
    const s = sanitizeCadPrecheckState({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
      category: 'ring',
      stoneLogic: 'solitaire',
      cut,
      setting: 'vprong',
    });
    assert.equal(s.setting, '4prong', `cut=${cut} should reset vprong to 4prong`);
    assert.equal(getAllowedSettings(s).some((x) => x.id === 'vprong'), false);
  }
  for (const cut of ['pear', 'marquise', 'princess']) {
    const s = sanitizeCadPrecheckState({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
      category: 'ring',
      stoneLogic: 'solitaire',
      cut,
      setting: 'vprong',
    });
    assert.equal(s.setting, 'vprong', `cut=${cut} should keep vprong`);
    assert.equal(getAllowedSettings(s).some((x) => x.id === 'vprong'), true);
  }
});

test('3. Pearl exclusive branch hides full_drill on ring/earring and outputs mm only', () => {
  for (const category of ['ring', 'earring']) {
    const s = sanitizeCadPrecheckState({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
      category,
      stoneSource: 'pearl',
      pearlMount: 'full_drill',
    });
    assert.equal(s.pearlMount, 'peg_cup');
    assert.equal(getAllowedPearlMounts(s).some((m) => m.id === 'full_drill'), false);
    const sumJson = JSON.stringify(buildCadPrecheckSummary(s));
    assert.equal(/\b\d+\.\d+\s*ct\b/i.test(sumJson), false);
    assert.ok(/\bmm\b/i.test(sumJson));
  }
  for (const category of ['pendant', 'bracelet']) {
    const s = sanitizeCadPrecheckState({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
      category,
      stoneSource: 'pearl',
      pearlMount: 'full_drill',
    });
    assert.equal(s.pearlMount, 'full_drill');
    assert.equal(getAllowedPearlMounts(s).some((m) => m.id === 'full_drill'), true);
  }
});

test('4. Bracelet vs Bangle strict isolation and category switch reset', () => {
  const bangle = sanitizeCadPrecheckState({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    category: 'bracelet',
    braceletStyle: 'bangle',
    clasp: 'lobster',
    claspStones: 'set',
  });
  assert.deepEqual(
    getAllowedClasps(bangle).map((c) => c.id),
    ['hinge', 'open_cuff', 'none'],
  );
  assert.equal(bangle.clasp, 'hinge');
  assert.equal(bangle.claspStones, 'none');

  const toPendant = sanitizeCadPrecheckState({ ...bangle, category: 'pendant' });
  assert.equal(toPendant.clasp, 'lobster');

  const tennis = sanitizeCadPrecheckState({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    category: 'bracelet',
    braceletStyle: 'tennis',
    clasp: 'hinge',
  });
  assert.equal(getAllowedClasps(tennis).length, 5);
  assert.equal(tennis.clasp, 'hidden_box');
});

test('5. stoneLogic & hidden_halo filtering rules', () => {
  for (const stoneLogic of ['solitaire', 'center_plus_accent']) {
    const s = sanitizeCadPrecheckState({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
      category: 'ring',
      stoneLogic,
      setting: 'channel',
    });
    const ids = getAllowedSettings(s).map((x) => x.id);
    assert.equal(ids.includes('channel'), false);
    assert.equal(ids.includes('pave'), false);
    assert.equal(ids.includes('hidden_halo'), true);
    assert.notEqual(s.setting, 'channel');
  }
  const line = sanitizeCadPrecheckState({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    category: 'ring',
    stoneLogic: 'continuous_line',
    setting: 'hidden_halo',
  });
  assert.deepEqual(
    getAllowedSettings(line).map((x) => x.id),
    ['4prong', 'bezel_full', 'channel', 'pave'],
  );
  assert.notEqual(line.setting, 'hidden_halo');

  for (const category of ['pendant', 'bracelet', 'earring', 'custom']) {
    const s = sanitizeCadPrecheckState({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
      category,
      stoneLogic: 'solitaire',
      setting: 'hidden_halo',
    });
    assert.equal(getAllowedSettings(s).some((x) => x.id === 'hidden_halo'), false);
    assert.notEqual(s.setting, 'hidden_halo');
  }
});

test('6. Guardrails, delegation clearing, and smart brief prefill (never 9K/10K)', () => {
  const prefilled = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    brief: {
      title: '10K 玫瑰金網球排鑽手鍊',
      category: 'bracelet',
      vibe: 'architectural',
      tone: 'rose_gold',
      storySummary: '想做 10K 玫瑰金網球手鍊，低調閃耀',
      visualElements: 'tennis diamond bracelet',
    },
  });
  assert.equal(prefilled.category, 'bracelet');
  assert.equal(prefilled.braceletStyle, 'tennis');
  assert.equal(prefilled.stoneLogic, 'continuous_line');
  assert.equal(prefilled.metal, '18k_rose');
  assert.equal(prefilled.metal.includes('10k') || prefilled.metal.includes('9k'), false);

  const emptyEng = {
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    engravingMode: 'custom',
    engravingText: '  ',
  };
  assert.ok(computeCadPrecheckIssues(emptyEng).blocking.length > 0);
  assert.equal(
    computeCadPrecheckIssues({ ...emptyEng, delegated: { engraving: true } }).blocking.length,
    0,
  );

  const rawTennisNone = {
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    category: 'bracelet',
    braceletStyle: 'tennis',
    clasp: 'none',
  };
  assert.ok(computeCadPrecheckIssues(rawTennisNone).blocking.length > 0);

  const oxidizedGold = {
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    metal: '14k_yellow',
    finish: 'oxidized',
  };
  assert.ok(computeCadPrecheckIssues(oxidizedGold).advisories.some((m) => m.includes('黑銠')));

  const lowFlush = {
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    category: 'ring',
    height: 'low',
    ringStacking: 'flush',
  };
  assert.ok(computeCadPrecheckIssues(lowFlush).advisories.length > 0);

  const slimHeavy = {
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    category: 'ring',
    bandWidth: '1.5-1.8mm',
    stoneScaleIdx: 5,
  };
  assert.ok(computeCadPrecheckIssues(slimHeavy).advisories.length > 0);
});

test('7. Structured snapshot keys, deterministic CAD receipt, and inquiry formatter', () => {
  const s = sanitizeCadPrecheckState({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW' }),
    category: 'ring',
    stoneLogic: 'center_plus_accent',
    accentStyle: 'halo',
    engravingMode: 'custom',
    engravingText: 'N & V',
    engravingPos: 'inner',
    engravingFont: 'script',
    productionConcernNote: '日常配戴希望不勾毛衣',
  });
  const snap = buildCadPrecheckSnapshot(s);
  assert.equal(snap.accentStyle, 'halo');
  assert.equal(snap.engravingPos, 'inner');
  assert.equal(snap.engravingFont, 'script');
  assert.equal(snap.engravingText, 'N & V');
  assert.equal(snap.productionConcernNote, '日常配戴希望不勾毛衣');
  assert.deepEqual(snap.disallowedLowKaratBlocked, ['9K', '10K']);

  const r1 = computeCadReceiptFingerprint(snap);
  const r2 = computeCadReceiptFingerprint(buildCadPrecheckSnapshot(s));
  assert.match(r1, /^CAD-[A-Z0-9]{8}$/);
  assert.equal(r1, r2);

  const formatted = formatCadSpecForInquiry(snap, r1, 'zh-TW');
  assert.ok(formatted.briefSummaryLine.includes(r1));
  assert.ok(formatted.messageBlock.includes('NT$1,299'));
  assert.ok(formatted.messageBlock.includes('N & V'));
  assert.equal(formatted.messageBlock.includes('US$'), false);
});

test('8. Strict Option B dual-market currency isolation & zero Simplified-only tokens', () => {
  const twSnap = buildCadPrecheckSnapshot(createDefaultCadPrecheckState({ locale: 'zh-TW' }));
  assert.equal(twSnap.currency, 'TWD');
  assert.equal(twSnap.cadFee, 'NT$1,299');
  assert.equal(JSON.stringify(twSnap).includes('US$'), false);

  const enSnap = buildCadPrecheckSnapshot(createDefaultCadPrecheckState({ locale: 'en' }));
  assert.equal(enSnap.currency, 'USD');
  assert.equal(enSnap.cadFee, 'US$39.90');
  assert.equal(JSON.stringify(enSnap).includes('NT$'), false);

  const simplifiedTokens = ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载', '钻', '链', '镶'];
  for (const rel of [
    'lib/studio/cad-precheck.ts',
    'components/CadPrecheckCard.tsx',
    'app/design/pro-cad/page.tsx',
  ]) {
    const src = readFileSync(path.join(repoRoot, rel), 'utf8');
    for (const token of simplifiedTokens) {
      assert.equal(src.includes(token), false, `Found Simplified token "${token}" in ${rel}`);
    }
  }
});

test('9. Server payload validation rejects 9K/10K & malformed receipts; inquiry route stays fail-closed', () => {
  const validSnap = buildCadPrecheckSnapshot(createDefaultCadPrecheckState({ locale: 'zh-TW' }));
  const validReceipt = computeCadReceiptFingerprint(validSnap);
  const ok = validateCadPrecheckPayload({ cadSpec: validSnap, cadReceipt: validReceipt });
  assert.equal(ok.ok, true);

  const lowKarat = validateCadPrecheckPayload({
    cadSpec: { ...validSnap, metalPurity: '10K' },
    cadReceipt: validReceipt,
  });
  assert.equal(lowKarat.ok, false);

  const badReceipt = validateCadPrecheckPayload({
    cadSpec: validSnap,
    cadReceipt: 'BAD-123',
  });
  assert.equal(badReceipt.ok, false);

  const routeSrc = readFileSync(path.join(repoRoot, 'app/api/studio-inquiry/route.ts'), 'utf8');
  assert.ok(routeSrc.includes('validateCadPrecheckPayload('));
  assert.ok(routeSrc.includes('formatCadSpecForInquiry('));
  assert.ok(routeSrc.includes("code: 'INQUIRY_UNAVAILABLE'"));
});
