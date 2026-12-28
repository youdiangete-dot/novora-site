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

test('8. Full 14-case real business order stress matrix & EN punctuation cleanliness', () => {
  const validateRoundTrip = (state) => {
    const snap = buildCadPrecheckSnapshot(state);
    const receipt = computeCadReceiptFingerprint(snap);
    const res = validateCadPrecheckPayload({ cadSpec: snap, cadReceipt: receipt });
    assert.equal(res.ok, true, `Server validation failed: ${res.ok ? '' : res.error}`);
    return { snap, receipt };
  };

  // #01 Mom Ring (auto-delegation, zero leaked defaults, server-valid)
  const c1 = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'ring', storySummary: '想給媽媽做一枚舒服好看的戒指，其他交給設計師' },
  });
  assert.equal(c1.delegated.metal, true);
  assert.equal(c1.delegated.ringSize, true);
  assert.equal(c1.delegated.stoneConfig, true);
  assert.equal(c1.band, 'comfort');
  assert.equal(c1.confirmedFields.band, 'sketch');
  const r1 = validateRoundTrip(c1);
  assert.equal(r1.snap.metalPurity, null);
  assert.equal(r1.snap.ringSizeHk, null);
  assert.equal(r1.snap.hasStones, null);

  // #02 Benzene Full-Eternity Ring 0.2ct HK20 PT950 (auto-sized bandWidth passes server validation)
  const c2 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '苯環滿圈排戒，每顆 0.2ct 苯環切割培育鑽石，港圍 20，PT950 鉑金，圓肚舒適內壁',
      },
    }),
  );
  assert.equal(c2.stoneLogic, 'continuous_line');
  assert.equal(c2.lineCoverage, 'full');
  assert.equal(c2.cut, 'custom_cut');
  assert.ok(c2.customCutName.includes('苯環'));
  assert.equal(resolveActiveStoneMetrics(c2).ct, 0.2);
  assert.equal(RING_SIZES[c2.ringSizeIdx].hk, 20);
  assert.equal(c2.metal, 'pt950');
  assert.equal(c2.band, 'comfort');
  assert.equal(c2.bandWidth, '3.0-5.0mm');
  validateRoundTrip(c2);

  // #03 0.3ct Cross Bracelet (hidden_box, 18cm, 6-stone cross)
  const c3 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'bracelet',
        storySummary: '0.3ct 十字架手鍊，14K白金，鏈長18cm，隱藏式盒扣，十字架六石佈局，配石尺寸委託設計師決定',
      },
    }),
  );
  assert.equal(c3.clasp, 'hidden_box');
  assert.ok(Math.abs(c3.wristCm + c3.wristFitAdd - 18) < 0.05);
  assert.equal(c3.metal, '14k_white');
  assert.equal(resolveActiveStoneMetrics(c3).ct, 0.3);
  assert.ok(c3.preservedSketchRequirements.some((r) => r.includes('十字架')));
  assert.ok(c3.preservedSketchRequirements.some((r) => r.includes('配石')));
  validateRoundTrip(c3);

  // #04 Six-Stone Cross Pendant (0275 chain, 39.5/37/35cm, hidden bail preserved after delegateAll)
  const c4 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'pendant',
        storySummary: '六石十字架吊墜，18K黃金，配0275鏈，三段調節長度 39.5 / 37 / 35 cm，隱藏背面孔穿鏈',
      },
    }),
  );
  assert.equal(c4.customChainSpec, '0275 鏈');
  assert.equal(c4.customChainLen, '39.5 / 37 / 35 cm');
  assert.equal(c4.metal, '18k_yellow');
  assert.equal(c4.bail, 'hidden');
  assert.equal(c4.confirmedFields.bail, 'sketch');
  const r4 = validateRoundTrip(c4);
  assert.equal(r4.snap.customChainSpec, '0275 鏈');
  assert.equal(r4.snap.customChainLen, '39.5 / 37 / 35 cm');
  assert.equal(r4.snap.bail, 'hidden');

  // #05 2ct 6-Prong Stud Earrings (external large disc ear back, flush culet)
  const c5 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'earring',
        storySummary: '2ct 六爪圓鑽耳釘，18K白金，採用外採大型圓盤耳迫，鑲口要求與底尖齊平不凸出',
      },
    }),
  );
  assert.equal(c5.setting, '6prong');
  assert.equal(resolveActiveStoneMetrics(c5).ct, 2);
  assert.equal(c5.earBack, 'external_sourced');
  assert.ok(c5.preservedSketchRequirements.some((r) => r.includes('底尖齊平')));
  validateRoundTrip(c5);

  // #06 Plain Band 素圈 Wedding Ring + Inner Engraving L&M
  const c6 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '素圈婚戒，18K玫瑰金，港圍14，內圈刻字 L&M',
        visualElements: 'plain band inner',
      },
    }),
  );
  assert.equal(c6.hasStones, false);
  assert.equal(c6.engravingMode, 'custom');
  assert.equal(c6.engravingText, 'L&M');
  assert.equal(RING_SIZES[c6.ringSizeIdx].hk, 14);
  assert.equal(c6.metal, '18k_rose');
  validateRoundTrip(c6);

  // #07 Double-Row 1ct + Micro-Pavé + 2.0-2.5mm Conflict & Solution A
  const c7 = {
    ...confirmAllDisplayedDefaults(createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' })),
    hasStones: true,
    stoneLogic: 'continuous_line',
    lineRows: 'double',
    stoneScaleIdx: STONE_SCALES.findIndex((s) => s.ct === '1.00'),
    setting: 'pave',
    bandWidth: '2.0-2.5mm',
  };
  const i7 = computeCadPrecheckIssues(c7);
  assert.ok(i7.blocking.length >= 2);
  assert.ok(i7.resolutions.length >= 3);
  const c7Fixed = { ...c7, ...i7.resolutions[0].patch };
  assert.equal(computeCadPrecheckIssues(c7Fixed).blocking.length, 0);
  validateRoundTrip(c7Fixed);

  // #08 Half-Circle Emerald-Cut Diamond Ring (14K Rose, US 6.5)
  const c8 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '半圈祖母綠切割培育鑽石排戒，14K玫瑰金，美碼 US 6.5，微鑲',
      },
    }),
  );
  assert.equal(c8.lineCoverage, 'half');
  assert.equal(c8.stoneSource, 'lab_diamond');
  assert.equal(c8.cut, 'emerald');
  assert.equal(c8.metal, '14k_rose');
  assert.equal(RING_SIZES[c8.ringSizeIdx].us, 6.5);

  // #09 10ct Pear Solitaire on 1.5mm Thin Band + High Crown (retains stone specs after delegateAll and STILL blocks)
  const c9 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '10ct 水滴形梨形大主石戒指，極細 1.5mm 戒臂，皇冠高托，PT950 鉑金',
      },
    }),
  );
  assert.equal(c9.cut, 'pear');
  assert.equal(resolveActiveStoneMetrics(c9).ct, 10);
  assert.equal(c9.bandWidth, '1.5-1.8mm');
  assert.equal(c9.height, 'high');
  assert.equal(c9.confirmedFields.height, 'sketch');
  const i9 = computeCadPrecheckIssues(c9);
  assert.ok(i9.blocking.some((b) => b.includes('1.5–1.8 mm')));
  assert.ok(i9.resolutions.length >= 1);
  const c9Fixed = { ...c9, ...i9.resolutions[0].patch };
  assert.equal(computeCadPrecheckIssues(c9Fixed).blocking.length, 0);
  validateRoundTrip(c9Fixed);

  // #10 South Sea Golden Baroque Pearl 11mm Slide-Through Pendant
  const c10 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'pendant',
        storySummary: '南洋濃金巴洛克珍珠吊墜，11mm 珠徑，通孔貫穿滑動配鏈，18K黃金，45cm 項鍊',
      },
    }),
  );
  assert.equal(c10.stoneSource, 'pearl');
  assert.equal(c10.pearlType, 'south_sea_gold');
  assert.equal(c10.pearlShape, 'baroque');
  assert.equal(c10.pearlMmIdx, 3);
  assert.equal(c10.pearlMount, 'full_drill');
  assert.equal(c10.chainLen, '45cm');
  validateRoundTrip(c10);

  // #11 Warm Gold Oxidized Auto-Blackening + No NOVORA Engraving Leak
  const c11 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '18K黃金做舊氧化復古浮雕男戒，左上角紙頭為 NOVORA 品牌標誌，無刻字',
      },
    }),
  );
  assert.equal(c11.engravingMode, 'none');
  assert.equal(c11.engravingText, '');
  const r11 = validateRoundTrip(c11);
  assert.ok(computeCadPrecheckIssues(c11).studioAutoNotes.some((n) => n.includes('黑銠')));
  const p11 = buildJewelerHandoffPackage({ snapshot: r11.snap, receipt: r11.receipt, locale: 'zh-TW' });
  assert.ok(p11.handoffText.includes('[自動工藝]'));

  // #12 Closed Bangle + Stone-Set Clasp Rejection
  const c12 = {
    ...confirmAllDisplayedDefaults(
      createDefaultCadPrecheckState({
        locale: 'zh-TW',
        mode: 'studio',
        brief: { category: 'bracelet', storySummary: '18K黃金手鐲，閉口圈' },
      }),
    ),
    braceletStyle: 'bangle',
    clasp: 'none',
    claspStones: 'set',
  };
  assert.ok(computeCadPrecheckIssues(c12).blocking.length >= 1);
  const s12 = buildCadPrecheckSnapshot(c12);
  const t12 = { ...s12, claspStones: 'set' };
  assert.equal(validateCadPrecheckPayload({ cadSpec: t12, cadReceipt: computeCadReceiptFingerprint(t12) }).ok, false);

  // #13 Oval Bangle Inner Diameter 58mm + 一體無扣 + 拉絲
  const c13 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'bracelet',
        storySummary: '18K黃金橢圓形貴妃手鐲，內徑 58mm，一體無扣素面拉絲',
      },
    }),
  );
  assert.equal(c13.braceletStyle, 'bangle');
  assert.equal(c13.bangleShape, 'oval');
  assert.equal(c13.bangleInnerMm, 58);
  assert.equal(c13.clasp, 'none');
  assert.equal(c13.finish, 'satin');
  validateRoundTrip(c13);

  // #14 Custom Brooch 35x25mm + Safety Pin + Chinese Engraving 「永恆」
  const c14 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'custom',
        storySummary: '訂製銀杏葉胸針，尺寸約 35 × 25 mm，背面用安全旋轉別針，18K黃金，背面刻字「永恆」',
      },
    }),
  );
  assert.equal(c14.customDim, '35 × 25 mm');
  assert.equal(c14.customBack, 'brooch_pin');
  assert.equal(c14.confirmedFields.customBack, 'sketch');
  assert.equal(c14.engravingMode, 'custom');
  assert.equal(c14.engravingText, '永恆');
  validateRoundTrip(c14);

  // EN Locale punctuation & CJK cleanliness check
  const enFresh = createDefaultCadPrecheckState({ locale: 'en', mode: 'standalone' });
  const enFreshIssues = computeCadPrecheckIssues(enFresh);
  assert.equal(/[\u4e00-\u9fff、（）「」]/.test(enFreshIssues.blocking.join('\n')), false);

  const enConfirmed = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'en', mode: 'standalone' }),
    cut: 'custom_cut',
    customCutName: 'Hexagon Cut',
    metal: '14k_yellow',
    finish: 'oxidized',
    engravingMode: 'custom',
    engravingText: 'L&M',
  });
  const enSumText = JSON.stringify(buildCadPrecheckSummary(enConfirmed));
  assert.equal(/[\u4e00-\u9fff、（）「」]/.test(enSumText), false, `Found CJK/fullwidth punctuation in EN summary: ${enSumText}`);

  const enSnap = buildCadPrecheckSnapshot(enConfirmed);
  const enPkg = buildJewelerHandoffPackage({
    snapshot: enSnap,
    receipt: computeCadReceiptFingerprint(enSnap),
    locale: 'en',
  });
  assert.equal(/[\u4e00-\u9fff、（）「」]/.test(enPkg.handoffText), false, `Found CJK/fullwidth punctuation in EN handoff: ${enPkg.handoffText}`);
  assert.ok(enPkg.handoffText.includes('[Auto-Craft]'));
});

test('9. 24-scenario GPT audit — revisions, negations, child-preserving delegation, verbatim handoff & persistence', () => {
  const validateRoundTrip = (state) => {
    const snap = buildCadPrecheckSnapshot(state);
    const receipt = computeCadReceiptFingerprint(snap);
    const res = validateCadPrecheckPayload({ cadSpec: snap, cadReceipt: receipt });
    assert.equal(res.ok, true, `Server validation failed: ${res.ok ? '' : res.error}`);
    return { snap, receipt };
  };

  // 1. Cross bracelet: hidden box + diamond-set clasp + cross accent requirement preserved
  const s1 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'bracelet',
        storySummary: '十字架手鍊，隱藏式盒扣，鑲鑽扣面，十字架配石由設計師配',
      },
    }),
  );
  assert.equal(s1.clasp, 'hidden_box');
  assert.equal(s1.claspStones, 'set');
  assert.equal(s1.confirmedFields.claspStones, 'sketch');
  assert.ok(s1.preservedSketchRequirements.some((r) => r.includes('十字架') && r.includes('配石')));
  validateRoundTrip(s1);

  // 2. Cross pendant: order-agnostic 0275 chain + delegateAllPendingCraft delegates stoneConfig (stoneSource: null) while PRESERVING 0.5ct & lobster clasp!
  const s2 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'pendant',
        storySummary: '十字吊墜，0275 細鏈，0.5ct，龍蝦扣',
      },
    }),
  );
  assert.equal(s2.customChainSpec, '0275 鏈');
  assert.equal(s2.clasp, 'lobster');
  assert.equal(resolveActiveStoneMetrics(s2).ct, 0.5);
  assert.equal(s2.delegated.stoneConfig, true, 'stoneConfig must stay delegated when origin/layout was unspecified');
  const r2 = validateRoundTrip(s2);
  assert.equal(r2.snap.stoneSource, null, 'Must NOT fake-lock lab_diamond when stoneConfig is delegated');
  assert.equal(r2.snap.hasStones, true);
  assert.equal(r2.snap.stoneCt, 0.5);
  assert.equal(r2.snap.clasp, 'lobster');
  assert.equal(r2.snap.customChainSpec, '0275 鏈');

  // Also test "鏈號 0275" order variant
  const s2b = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'pendant', storySummary: '十字架吊墜，鏈號 0275，龍蝦扣' },
  });
  assert.equal(s2b.customChainSpec, '0275 鏈');

  // 3. 6-prong stud earrings: exact wording "耳迫外採、底尖與鑲口底齊平"
  const s3 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'earring',
        storySummary: '六爪耳釘，耳迫外採、底尖與鑲口底齊平',
      },
    }),
  );
  assert.equal(s3.setting, '6prong');
  assert.equal(s3.earBack, 'external_sourced');
  assert.ok(s3.preservedSketchRequirements.some((r) => r.includes('底尖與鑲口底齊平')));
  const r3 = validateRoundTrip(s3);
  const pkg3 = buildJewelerHandoffPackage({
    snapshot: r3.snap,
    receipt: r3.receipt,
    locale: 'zh-TW',
    originalSketchContext: {
      storySummary: '六爪耳釘，耳迫外採、底尖與鑲口底齊平',
    },
  });
  assert.ok(pkg3.handoffText.includes('底尖與鑲口底齊平'));

  // 4. Multi-turn revision & negation: 2ct halo 18K white engraving A&B -> 1ct, cancel halo, 14K rose, cancel engraving
  const s4 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '想要 2ct 圍鑲 18K白金戒指，內圈刻字 A&B',
        conversationText: '想要 2ct 圍鑲 18K白金戒指，內圈刻字 A&B\n把 2ct 改成 1ct，取消圍鑲，改 14K玫瑰金，取消刻字',
      },
    }),
  );
  assert.equal(resolveActiveStoneMetrics(s4).ct, 1.0, 'Latest 1ct must override old 2ct');
  assert.equal(s4.stoneLogic, 'solitaire', 'Cancelled halo must downgrade to solitaire');
  assert.equal(s4.accentStyle, 'none');
  assert.equal(s4.metal, '14k_rose');
  assert.equal(s4.engravingMode, 'none');
  assert.equal(s4.engravingText, '');
  validateRoundTrip(s4);

  // 5. Single-sentence inline revisions: "原本六爪改四爪，港圍12改港圍20，橢圓改圓形"
  const s5 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '原本六爪改四爪，港圍12改港圍20，橢圓改圓形',
      },
    }),
  );
  assert.equal(s5.setting, '4prong');
  assert.equal(RING_SIZES[s5.ringSizeIdx].hk, 20);
  assert.equal(s5.cut, 'round');
  validateRoundTrip(s5);

  // 6. Novel custom jeweler requirement preserved verbatim in both preservedSketchRequirements & handoff Section ①/④
  const novelText = '戒托內側需預留 0.8mm 透氣鏤空，不可碰觸指節';
  const s6 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '極簡素雅女戒',
        conversationText: novelText,
      },
    }),
  );
  assert.ok(s6.preservedSketchRequirements.some((r) => r.includes('透氣鏤空')));
  const r6 = validateRoundTrip(s6);
  const pkg6 = buildJewelerHandoffPackage({
    snapshot: r6.snap,
    receipt: r6.receipt,
    locale: 'zh-TW',
    originalSketchContext: { conversationText: novelText },
  });
  assert.ok(pkg6.handoffText.includes('原始對話全文'));
  assert.ok(pkg6.handoffText.includes(novelText));

  // 7. Delegated stoneConfig with preserved 10ct on 1.5mm band STILL triggers thin-band blocking conflict & 1-click resolution
  const s7 = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '10ct，極細 1.5mm 戒臂',
      },
    }),
  );
  assert.equal(s7.delegated.stoneConfig, true);
  assert.equal(resolveActiveStoneMetrics(s7).ct, 10);
  const i7 = computeCadPrecheckIssues(s7);
  assert.ok(i7.blocking.some((b) => b.includes('1.5–1.8 mm')), `Expected slim band conflict, got: ${i7.blocking.join(' | ')}`);
  assert.ok(i7.resolutions.length >= 1);
  const snap7 = buildCadPrecheckSnapshot(s7);
  assert.equal(validateCadPrecheckPayload({ cadSpec: snap7, cadReceipt: computeCadReceiptFingerprint(snap7) }).ok, false);
  const s7Fixed = { ...s7, ...i7.resolutions[0].patch };
  assert.equal(computeCadPrecheckIssues(s7Fixed).blocking.length, 0);
  validateRoundTrip(s7Fixed);

  // 8. Route persistence invariant & refinementNote propagation
  const routeSrc = readFileSync(path.join(repoRoot, 'app/api/studio-inquiry/route.ts'), 'utf8');
  assert.ok(routeSrc.includes('(validatedCad && !persisted)'));
  assert.ok(routeSrc.includes('conversationText:'));

  const pipeSrc = readFileSync(path.join(repoRoot, 'lib/studio/sketch-pipeline.ts'), 'utf8');
  assert.ok(pipeSrc.includes('mergedConversationText'));
  assert.ok(pipeSrc.includes('refinementNote'));

  // 9. Adversarial edge cases: engraving pivot revisions, explicit yellow gold override, numeric prongs, EN & Simplified revisions
  const advEng1 = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'ring', storySummary: '內圈刻字 L&M', conversationText: '現在改成刻 J&K' },
  });
  assert.equal(advEng1.engravingText, 'J&K');

  const advEng2 = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'ring', storySummary: '內圈刻字 L&M', conversationText: '換成刻字「永恆」' },
  });
  assert.equal(advEng2.engravingText, '永恆');

  const advMetal = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'ring', storySummary: '14K白金戒指', conversationText: '不要白金，要 18K 黃金' },
  });
  assert.equal(advMetal.metal, '18k_yellow');

  const advProng = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'ring', storySummary: '6爪 1ct 戒指', conversationText: '不要 6爪，改 4爪' },
  });
  assert.equal(advProng.setting, '4prong');

  const advEn = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'en',
      mode: 'studio',
      brief: {
        category: 'ring',
        storySummary: '18K rose gold 2ct halo ring',
        conversationText: 'switch from 2ct halo to 1ct solitaire, 4-prong, US 7, engrave "Forever"',
      },
    }),
  );
  assert.equal(advEn.metal, '18k_rose');
  assert.equal(resolveActiveStoneMetrics(advEn).ct, 1);
  assert.equal(advEn.stoneLogic, 'solitaire');
  assert.equal(advEn.setting, '4prong');
  assert.equal(RING_SIZES[advEn.ringSizeIdx].us, 7);
  assert.equal(advEn.engravingText, 'Forever');
  validateRoundTrip(advEn);

  const advSimpRing = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'ring', storySummary: '2ct 围镶戒指', conversationText: '把2ct改成1ct，取消围镶，港围20' },
  });
  assert.equal(resolveActiveStoneMetrics(advSimpRing).ct, 1);
  assert.equal(advSimpRing.stoneLogic, 'solitaire');
  assert.equal(RING_SIZES[advSimpRing.ringSizeIdx].hk, 20);

  const advSimpEar = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: { category: 'earring', storySummary: '2ct 六爪耳钉，耳迫外采，底尖与镶口底齐平' },
  });
  assert.equal(advSimpEar.earBack, 'external_sourced');
  assert.ok(advSimpEar.preservedSketchRequirements.some((r) => r.includes('齐平') || r.includes('齊平')));
});

test('10. Stage 2 modeler sign-off block & ownership-verified PNG attachment in studio-inquiry', () => {
  // zh-TW with stones includes measured stone L x W x Depth, earring check, and weight line
  const earState = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: { category: 'earring', storySummary: '2ct 六爪耳釘，耳迫外採，底尖與鑲口底齊平' },
    }),
  );
  const earSnap = buildCadPrecheckSnapshot(earState);
  const earPkg = buildJewelerHandoffPackage({
    snapshot: earSnap,
    receipt: computeCadReceiptFingerprint(earSnap),
    locale: 'zh-TW',
  });
  assert.ok(earPkg.handoffText.includes('[起版師 Stage 2 回填欄（噴蠟前確認）]'));
  assert.ok(earPkg.handoffText.includes('實石實測尺寸'));
  assert.ok(earPkg.handoffText.includes('外採耳迫實物核對'));
  assert.ok(earPkg.handoffText.includes('預估金重與結構報價'));

  // Plain metal omits measured stone line cleanly
  const plainRing = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: { category: 'ring', storySummary: '素圈婚戒，18K玫瑰金，港圍14' },
    }),
  );
  const plainSnap = buildCadPrecheckSnapshot(plainRing);
  const plainPkg = buildJewelerHandoffPackage({
    snapshot: plainSnap,
    receipt: computeCadReceiptFingerprint(plainSnap),
    locale: 'zh-TW',
  });
  assert.equal(plainPkg.handoffText.includes('實石實測尺寸'), false);
  assert.ok(plainPkg.handoffText.includes('戒臂寬度與最小壁厚確認'));
  assert.ok(plainPkg.handoffText.includes('預估金重與結構報價'));

  // EN locale stays strictly free of CJK characters & fullwidth punctuation
  const enPend = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'en',
      mode: 'studio',
      brief: { category: 'pendant', storySummary: '18K yellow gold 0.5ct pendant, 0275 chain' },
    }),
  );
  const enSnap = buildCadPrecheckSnapshot(enPend);
  const enPkg = buildJewelerHandoffPackage({
    snapshot: enSnap,
    receipt: computeCadReceiptFingerprint(enSnap),
    locale: 'en',
  });
  assert.ok(enPkg.handoffText.includes('[Stage 2 Modeler Sign-Off (Before Wax Print)]'));
  assert.ok(enPkg.handoffText.includes('Bail clearance & chain code check'));
  assert.equal(/[\u4e00-\u9fff、（）「」]/.test(enPkg.handoffText), false, `Found CJK/fullwidth in EN Stage 2 handoff: ${enPkg.handoffText}`);

  // Route enforces ownership-verified attachment & returns sketchAttached
  const routeSrc = readFileSync(path.join(repoRoot, 'app/api/studio-inquiry/route.ts'), 'utf8');
  assert.ok(routeSrc.includes('readStudioAssetBytes({ assetId, memberId: member.id })'));
  assert.ok(routeSrc.includes('attachments: [emailAttachment]'));
  assert.ok(routeSrc.includes('sketchAttached:'));
});

test('11. Plain-metal & no-center-stone rings hide center-stone height requirements and UI options', () => {
  // Plain metal / 無主石素金戒
  const plainNoCenter = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: { category: 'ring', storySummary: '無主石素金戒，18K黃金，港圍14' },
    }),
  );
  assert.equal(plainNoCenter.hasStones, false);
  const plainSnap = buildCadPrecheckSnapshot(plainNoCenter);
  assert.equal(plainSnap.height, null);
  assert.equal(plainSnap.ringStacking, null);
  const plainVal = validateCadPrecheckPayload({
    cadSpec: plainSnap,
    cadReceipt: computeCadReceiptFingerprint(plainSnap),
  });
  assert.equal(plainVal.ok, true, `Plain no-center-stone ring should validate: ${plainVal.ok ? '' : plainVal.error}`);
  const plainSummary = buildCadPrecheckSummary(plainNoCenter);
  assert.equal(plainSummary.confirmed.some((r) => r.slotKey === 'height'), false);

  // 無主石排鑽戒 -> hasStones: true, continuous_line, label avoids 主石
  const paveNoCenter = delegateAllPendingCraft(
    createDefaultCadPrecheckState({
      locale: 'zh-TW',
      mode: 'studio',
      brief: { category: 'ring', storySummary: '無主石排鑽戒，全圈微鑲，14K白金，港圍12' },
    }),
  );
  assert.equal(paveNoCenter.hasStones, true);
  assert.equal(paveNoCenter.stoneLogic, 'continuous_line');
  const paveSummary = buildCadPrecheckSummary(paveNoCenter);
  assert.equal(paveSummary.confirmed.some((r) => r.label.includes('主石')), false);

  // UI hides height strip when !hasStones && !delegated.stoneConfig
  const cardSrc = readFileSync(path.join(repoRoot, 'components/CadPrecheckCard.tsx'), 'utf8');
  assert.ok(cardSrc.includes('current.hasStones || current.delegated.stoneConfig ?'));
  assert.ok(cardSrc.includes('純金屬素金（無寶石／無主石）'));
  assert.ok(cardSrc.includes('單顆排鑽尺寸比例尺（無主石'));
});
