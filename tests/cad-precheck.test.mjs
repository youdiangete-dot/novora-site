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
  buildJewelerHandoffPackage,
  CAD_HERO_PLATES,
  CHAINS,
  CLASPS,
  computeCadPrecheckIssues,
  computeCadReceiptFingerprint,
  confirmAllDisplayedDefaults,
  createDefaultCadPrecheckState,
  CUSTOM_BACKS,
  CUTS,
  delegateAllPendingCraft,
  EAR_BACKS,
  FINISHES,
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
  resolveActiveStoneMetrics,
  RING_SIZES,
  SETTINGS,
  sanitizeCadPrecheckState,
  STONE_SCALES,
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
      if (item.img === 'cut_custom' || item.img === 'ear_external') continue;
      const url = getCadTileUrl(item.img);
      assert.ok(existsSync(path.join(repoRoot, 'public', url)), `Missing tile asset: ${url}`);
    }
  }
  assert.ok(existsSync(path.join(repoRoot, 'public', HAND_SCALE_BASE_URL)));
  for (const cut of CUTS) assert.ok(existsSync(path.join(repoRoot, 'public', getCutOverlayUrl(cut.id))));
  for (const ps of PEARL_SHAPES) assert.ok(existsSync(path.join(repoRoot, 'public', getPearlOverlayUrl(ps.id))));
  for (const src of Object.values(CAD_HERO_PLATES)) assert.ok(existsSync(path.join(repoRoot, 'public', src)));

  const cats = ['ring', 'pendant', 'bracelet', 'earring', 'custom'];
  const stoneModes = [
    { hasStones: true, stoneSource: 'lab_diamond' },
    { hasStones: true, stoneSource: 'natural_diamond' },
    { hasStones: true, stoneSource: 'sapphire' },
    { hasStones: true, stoneSource: 'emerald' },
    { hasStones: true, stoneSource: 'pearl' },
    { hasStones: false, stoneSource: 'lab_diamond' },
  ];
  for (const category of cats) {
    for (const sm of stoneModes) {
      const s = confirmAllDisplayedDefaults(
        sanitizeCadPrecheckState({
          ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
          category,
          ...sm,
        }),
      );
      assert.equal(buildCadPrecheckSummary(s).pending.length, 0);
      assert.equal(/\bNaN\b|"undefined"/.test(JSON.stringify(buildCadPrecheckSnapshot(s))), false);
    }
  }
});

test('2. GPT Audit — All 5 real historical NOVORA order cases captured losslessly', () => {
  // Case A: 苯環滿圈排戒 · 0.2ct · 港圍 20
  const caseA = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '苯環滿圈排戒',
      category: 'ring',
      vibe: 'architectural',
      tone: 'cool_white',
      storySummary: '想要苯環切割滿圈排戒，每顆 0.2ct 培育鑽石，港圍 20，14K 白金',
      visualElements: 'benzene cut full eternity band 0.2ct',
    },
  });
  assert.equal(caseA.stoneLogic, 'continuous_line', 'Must classify 滿圈排戒 as continuous_line, NOT solitaire');
  assert.equal(caseA.lineCoverage, 'full');
  assert.equal(caseA.cut, 'custom_cut');
  assert.ok(caseA.customCutName.includes('苯環'));
  assert.equal(resolveActiveStoneMetrics(caseA).ct, 0.2);
  assert.equal(RING_SIZES[caseA.ringSizeIdx].hk, 20, 'Must preserve 港圍 20 instead of defaulting to 12');

  // Case B: 0.3ct 十字架手鍊 · 隱藏式盒扣 · 十字架六石佈局 · 配石尺寸委託設計師
  const caseB = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '0.3ct 十字架手鍊',
      category: 'bracelet',
      vibe: 'architectural',
      tone: 'cool_white',
      storySummary: '14K 白金十字架六石手鍊，主石 0.3ct，配石尺寸委託設計師，隱藏式盒扣，鏈長 18cm',
      visualElements: '0.3ct cross bracelet six-stone layout hidden box clasp',
    },
  });
  assert.equal(caseB.clasp, 'hidden_box', 'Must preserve hidden_box even when braceletStyle is link');
  assert.equal(resolveActiveStoneMetrics(caseB).ct, 0.3);
  assert.equal(caseB.stoneLogic, 'center_plus_accent');
  assert.ok(Math.abs(caseB.wristCm + caseB.wristFitAdd - 18) < 0.01);
  assert.ok(caseB.preservedSketchRequirements.some((r) => r.includes('十字架六石')));
  assert.ok(caseB.preservedSketchRequirements.some((r) => r.includes('配石尺寸委託')));

  // Case C: 六石十字吊墜 · 0275 鏈 · 39.5/37/35cm 三段長度
  const caseC = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '六石十字吊墜',
      category: 'pendant',
      vibe: 'heirloom',
      tone: 'warm_gold',
      storySummary: '18K 黃金六石十字架吊墜，配 0275 鏈，長度 39.5/37/35cm 三段調節',
      visualElements: 'six-stone cross pendant 0275 chain',
    },
  });
  assert.equal(caseC.customChainSpec, '0275 鏈');
  assert.equal(caseC.customChainLen, '39.5 / 37 / 35 cm');
  assert.ok(caseC.preservedSketchRequirements.some((r) => r.includes('0275')));
  assert.ok(caseC.preservedSketchRequirements.some((r) => r.includes('39.5 / 37 / 35 cm')));
  assert.ok(caseC.preservedSketchRequirements.some((r) => r.includes('十字架六石')));

  // Case D: 2ct 六爪耳釘 · 外採耳迫 · 底尖齊平
  const caseD = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '2ct 六爪耳釘',
      category: 'earring',
      vibe: 'minimal',
      tone: 'cool_white',
      storySummary: 'PT950 2ct 六爪耳釘，外採耳迫，要求底尖齊平不頂耳',
      visualElements: '2ct 6-prong stud earrings flush culet',
    },
  });
  assert.equal(resolveActiveStoneMetrics(caseD).ct, 2);
  assert.equal(caseD.setting, '6prong');
  assert.equal(caseD.earBack, 'external_sourced');
  assert.ok(caseD.preservedSketchRequirements.some((r) => r.includes('外採')));
  assert.ok(caseD.preservedSketchRequirements.some((r) => r.includes('底尖齊平')));

  // Case E: 內圈刻字 L&M
  const caseE = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '素金紀念戒',
      category: 'ring',
      vibe: 'minimal',
      tone: 'rose_gold',
      storySummary: '14K 玫瑰金戒指，內圈刻字 L&M',
      visualElements: 'plain band inner engraving',
    },
  });
  assert.equal(caseE.metal, '14k_rose');
  assert.equal(caseE.engravingMode, 'custom');
  assert.equal(caseE.engravingText, 'L&M');
  assert.equal(caseE.engravingPos, 'inner');
  assert.equal(caseE.confirmedFields.engraving, 'sketch');
});

test('3. Standard 1 — Mom Ring one-click delegation never locks defaults and passes server validation', () => {
  const momRing = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '送給媽媽的戒指',
      category: 'ring',
      vibe: 'minimal',
      tone: 'warm_gold',
      storySummary: '想給媽媽做一枚舒服好看的戒指，其他交給設計師',
      visualElements: 'comfortable everyday ring',
    },
  });
  assert.equal(buildCadPrecheckSummary(momRing).pending.length, 0, 'Global delegation clears all pending craft items');
  assert.equal(computeCadPrecheckIssues(momRing).blocking.length, 0);
  const snap = buildCadPrecheckSnapshot(momRing);
  assert.equal(snap.hasStones, null, 'Delegated stoneConfig MUST null hasStones');
  assert.equal(snap.stoneSource, null, 'Delegated stoneConfig MUST null stoneSource');
  assert.equal(snap.ringSizeHk, null, 'Delegated ringSize MUST null ringSizeHk');
  assert.ok(snap.preservedSketchRequirements.some((r) => r.includes('舒適貼合')));

  // Also test fresh standalone form -> delegateAllPendingCraft()
  const fresh = createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' });
  assert.equal(buildCadPrecheckSummary(fresh).confirmed.length, 0);
  const delegatedFresh = delegateAllPendingCraft(fresh);
  const freshSnap = buildCadPrecheckSnapshot(delegatedFresh);
  assert.equal(freshSnap.metalPurity, null);
  assert.equal(freshSnap.hasStones, null);
  assert.equal(freshSnap.ringSizeHk, null);
  const receipt = computeCadReceiptFingerprint(freshSnap);
  assert.equal(validateCadPrecheckPayload({ cadSpec: freshSnap, cadReceipt: receipt }).ok, true);

  // Verify 5-section Internal Jeweler Handoff Checklist
  const handoff = buildJewelerHandoffPackage({
    snapshot: snap,
    receipt: computeCadReceiptFingerprint(snap),
    locale: 'zh-TW',
    sketchId: 'NOV-SK-101',
    assetId: '11111111-1111-1111-1111-111111111111',
    sketchTitle: '送給媽媽的戒指',
    originalSketchContext: {
      storySummary: '想給媽媽做一枚舒服好看的戒指，其他交給設計師',
      visualElements: 'comfortable ring',
    },
  });
  assert.ok(handoff.handoffText.includes('① 原稿依據'));
  assert.ok(handoff.handoffText.includes('② 客戶已確認規格'));
  assert.ok(handoff.handoffText.includes('③ 委託 NOVORA 接管之工藝項'));
  assert.ok(handoff.handoffText.includes('④ 原始特殊需求與客戶備註'));
  assert.ok(handoff.handoffText.includes('⑤ 工藝處理與風險備忘'));
  assert.ok(handoff.handoffText.includes('舒適貼合'));
});

test('4. Standard 3 — Craft conflicts offer 1-click resolutions & separate studioAutoNotes', () => {
  const conflicting = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    category: 'ring',
    hasStones: true,
    stoneSource: 'lab_diamond',
    stoneLogic: 'continuous_line',
    lineRows: 'double',
    stoneScaleIdx: STONE_SCALES.findIndex((s) => s.ct === '1.00'),
    setting: 'pave',
    bandWidth: '2.0-2.5mm',
  });
  const iss = computeCadPrecheckIssues(conflicting);
  assert.ok(iss.blocking.some((m) => m.includes('微釘密鑲')));
  assert.ok(iss.blocking.some((m) => m.includes('14.2 mm')));
  assert.ok(iss.resolutions.length >= 2, 'Expected actionable 1-click resolution options');

  // Verify applying Option A immediately clears all blocking conflicts!
  const optA = iss.resolutions[0];
  const fixedA = { ...conflicting, ...optA.patch };
  assert.equal(computeCadPrecheckIssues(fixedA).blocking.length, 0, 'Option A must eliminate blocking conflicts');

  // Verify applying Option B immediately clears all blocking conflicts!
  const optB = iss.resolutions[1];
  const fixedB = { ...conflicting, ...optB.patch };
  assert.equal(computeCadPrecheckIssues(fixedB).blocking.length, 0, 'Option B must eliminate blocking conflicts');

  // Verify warm gold oxidized is classified as studioAutoNotes (NOT client-facing blocking)
  const oxGold = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    metal: '14k_yellow',
    finish: 'oxidized',
  });
  const oxIss = computeCadPrecheckIssues(oxGold);
  assert.equal(oxIss.blocking.length, 0);
  assert.ok(oxIss.studioAutoNotes.some((n) => n.includes('黑銠')));
});

test('5. Server validation rejects all 14 anomalous/tampered payloads', () => {
  const vrState = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    category: 'ring',
    metal: '14k_rose',
  });
  const vr = { spec: buildCadPrecheckSnapshot(vrState), receipt: computeCadReceiptFingerprint(buildCadPrecheckSnapshot(vrState)) };
  assert.equal(validateCadPrecheckPayload({ cadSpec: vr.spec, cadReceipt: vr.receipt }).ok, true);

  const vbState = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    category: 'bracelet',
    braceletStyle: 'tennis',
    stoneLogic: 'continuous_line',
    stoneScaleIdx: STONE_SCALES.findIndex((x) => x.ct === '0.20'),
    setting: '4prong',
  });
  const vb = { spec: buildCadPrecheckSnapshot(vbState), receipt: computeCadReceiptFingerprint(buildCadPrecheckSnapshot(vbState)) };
  assert.equal(validateCadPrecheckPayload({ cadSpec: vb.spec, cadReceipt: vb.receipt }).ok, true);

  const reHash = (spec) => computeCadReceiptFingerprint(spec);
  const badCases = [
    ['1. Old v1 version', { cadSpec: { ...vr.spec, specVersion: 'cad_precheck_snapshot_v1' }, cadReceipt: vr.receipt }],
    ['2. Bad receipt format', { cadSpec: vr.spec, cadReceipt: 'BAD-123' }],
    ['3. Receipt hash mismatch', { cadSpec: { ...vr.spec, metalPurity: '18K', metalId: '18k_yellow' }, cadReceipt: vr.receipt }],
    ['4. Forbidden 10K purity', { cadSpec: { ...vr.spec, metalPurity: '10K' }, cadReceipt: reHash({ ...vr.spec, metalPurity: '10K' }) }],
    ['5. Cross-currency USD in zh-TW', { cadSpec: { ...vr.spec, currency: 'USD', cadFee: 'US$39.90' }, cadReceipt: reHash({ ...vr.spec, currency: 'USD', cadFee: 'US$39.90' }) }],
    ['6. Missing ringSizeHk', { cadSpec: { ...vr.spec, ringSizeHk: null }, cadReceipt: reHash({ ...vr.spec, ringSizeHk: null }) }],
    ['7. Delegated metal with 14K purity', { cadSpec: { ...vr.spec, delegatedKeys: ['metal'], metalId: null, metalPurity: '14K' }, cadReceipt: reHash({ ...vr.spec, delegatedKeys: ['metal'], metalId: null, metalPurity: '14K' }) }],
    ['8. Empty confirmed rows', { cadSpec: { ...vr.spec, confirmed: [] }, cadReceipt: reHash({ ...vr.spec, confirmed: [] }) }],
    ['9. Tennis bracelet clasp=none', { cadSpec: { ...vb.spec, clasp: 'none' }, cadReceipt: reHash({ ...vb.spec, clasp: 'none' }) }],
    ['10. Closed clasp with stone-set clasp', { cadSpec: { ...vb.spec, braceletStyle: 'bangle', bangleInnerMm: 56, bangleShape: 'oval', wristCm: null, wristFitAdd: null, clasp: 'none', claspStones: 'set' }, cadReceipt: vb.receipt }],
    ['11. Double-row 1ct micro-pave 2-2.5mm', (() => { const bad = { ...vr.spec, stoneLogic: 'continuous_line', lineRows: 'double', lineCoverage: 'full', stoneCt: 1, stoneMm: 6.5, setting: 'pave', bandWidth: '2.0-2.5mm' }; return { cadSpec: bad, cadReceipt: reHash(bad) }; })()],
    ['12. Empty custom engraving', (() => { const bad = { ...vr.spec, engravingMode: 'custom', engravingText: '' }; return { cadSpec: bad, cadReceipt: reHash(bad) }; })()],
    ['13. Delegated stoneConfig with non-null stoneSource', (() => { const bad = { ...vr.spec, delegatedKeys: ['stoneConfig'], hasStones: null, stoneSource: 'lab_diamond' }; return { cadSpec: bad, cadReceipt: reHash(bad) }; })()],
    ['14. Pearl ring with full_drill', (() => { const bad = { ...vr.spec, stoneSource: 'pearl', stoneLogic: null, cut: null, stoneCt: null, stoneMm: null, setting: null, pearlType: 'akoya', pearlShape: 'round', pearlMm: 8, pearlMount: 'full_drill' }; return { cadSpec: bad, cadReceipt: reHash(bad) }; })()],
  ];

  for (const [label, payload] of badCases) {
    assert.equal(validateCadPrecheckPayload(payload).ok, false, `Expected REJECT for "${label}"`);
  }
});

test('6. Option B dual-market currency isolation & zero Simplified-only tokens', () => {
  const twSnap = buildCadPrecheckSnapshot(delegateAllPendingCraft(createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' })));
  assert.equal(twSnap.currency, 'TWD');
  assert.equal(twSnap.cadFee, 'NT$1,299');
  assert.equal(JSON.stringify(twSnap).includes('US$'), false);

  const enSnap = buildCadPrecheckSnapshot(delegateAllPendingCraft(createDefaultCadPrecheckState({ locale: 'en', mode: 'standalone' })));
  assert.equal(enSnap.currency, 'USD');
  assert.equal(enSnap.cadFee, 'US$39.90');
  assert.equal(JSON.stringify(enSnap).includes('NT$'), false);

  const simplifiedTokens = ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载', '钻', '链', '镶', '双排', '环切', '苯环', '采耳'];
  for (const rel of ['lib/studio/cad-precheck.ts', 'components/CadPrecheckCard.tsx', 'app/design/pro-cad/page.tsx']) {
    const src = readFileSync(path.join(repoRoot, rel), 'utf8');
    const stripped = rel === 'lib/studio/cad-precheck.ts' ? src.replace(/\/[^/\n]+\/[gimsuy]*/g, '') : src;
    for (const tok of simplifiedTokens) {
      assert.equal(stripped.includes(tok), false, `Found Simplified token "${tok}" in ${rel}`);
    }
  }
});

test('7. Craft isolations (V-prong, pearl ring, bangle, hidden_halo) & inquiry route handoff integration', () => {
  const base = createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' });
  assert.equal(sanitizeCadPrecheckState({ ...base, cut: 'round', setting: 'vprong' }).setting, '4prong');
  assert.equal(getAllowedPearlMounts({ category: 'ring' }).some((m) => m.id === 'full_drill'), false);
  assert.deepEqual(getAllowedClasps({ category: 'bracelet', braceletStyle: 'bangle' }).map((c) => c.id), ['hinge', 'open_cuff', 'none']);
  assert.equal(getAllowedSettings({ category: 'pendant', stoneLogic: 'solitaire', cut: 'round' }).some((s) => s.id === 'hidden_halo'), false);

  const routeSrc = readFileSync(path.join(repoRoot, 'app/api/studio-inquiry/route.ts'), 'utf8');
  assert.ok(routeSrc.includes('buildJewelerHandoffPackage('));
  assert.ok(routeSrc.includes('validateCadPrecheckPayload('));
  assert.ok(routeSrc.includes("code: 'INQUIRY_UNAVAILABLE'"));
});
