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
  confirmAllDisplayedDefaults,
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
  getRequiredSlotKeys,
  HAND_SCALE_BASE_URL,
  HEIGHTS,
  METALS,
  PEARL_MOUNTS,
  PEARL_SHAPES,
  resolveActiveStoneMetrics,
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
      // cut_custom uses inline geometric SVG in CadPrecheckCard.tsx
      if (item.img === 'cut_custom') continue;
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
      const state = confirmAllDisplayedDefaults(
        sanitizeCadPrecheckState({
          ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
          category,
          hasStones: sm.hasStones,
          stoneSource: sm.stoneSource,
        }),
      );
      const summary = buildCadPrecheckSummary(state);
      assert.equal(summary.pending.length, 0, `${category}/${sm.stoneSource}: unexpected pending slots`);
      const snap = buildCadPrecheckSnapshot(state);
      for (const row of [...summary.confirmed, ...summary.delegated]) {
        assert.ok(row.slotKey && row.label && row.value, `${category}/${sm.stoneSource}: empty summary row`);
        assert.equal(/\bundefined\b|\bNaN\b|\bnull\b/.test(`${row.label}: ${row.value}`), false);
      }
      assert.equal(/\bNaN\b|"undefined"/.test(JSON.stringify(snap)), false);
      count += 1;
    }
  }
  assert.equal(count, 30);
});

test('2. Fix 1 — Sketch-to-CAD handoff preserves half-circle, double-row, 0.2ct, and emerald cut without overwrite', () => {
  const halfDouble = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '14K 玫瑰金半圈雙排排鑽戒指',
      category: 'ring',
      vibe: 'minimal',
      tone: 'rose_gold',
      storySummary: '想要半圈、雙排、每顆 0.2ct 培育鑽石，14K 玫瑰金',
      visualElements: 'double-row half eternity band with 0.2ct lab diamonds',
    },
    detailNotes: {
      locale: 'zh-TW',
      heading: '細節',
      items: [{ label: '主石切割', value: '祖母綠切割培育鑽石' }],
      callouts: ['苯環之外也可考慮祖母綠切'],
    },
  });
  assert.equal(halfDouble.category, 'ring');
  assert.equal(halfDouble.metal, '14k_rose', 'Must preserve 14K Rose Gold instead of forcing 18K');
  assert.equal(halfDouble.stoneLogic, 'continuous_line');
  assert.equal(halfDouble.lineRows, 'double', 'Must preserve double-row instead of overwriting to single');
  assert.equal(halfDouble.lineCoverage, 'half', 'Must preserve half-circle instead of overwriting to full');
  assert.equal(halfDouble.stoneSource, 'lab_diamond', 'Must NOT misread emerald cut as emerald gemstone');
  const metrics = resolveActiveStoneMetrics(halfDouble);
  assert.equal(metrics.ct, 0.2, 'Must preserve 0.2ct instead of overwriting to 1.0ct');
  assert.equal(halfDouble.confirmedFields.metal, 'sketch');
  assert.equal(halfDouble.confirmedFields.stoneSize, 'sketch');
  // Unmentioned ring size must remain pending, NOT auto-confirmed!
  assert.equal(halfDouble.confirmedFields.ringSize, undefined);

  // Explicit emerald cut on diamond ring
  const emCutDiamond = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '祖母綠切割鑽戒',
      category: 'ring',
      vibe: 'architectural',
      tone: 'cool_white',
      storySummary: '想要一顆 10ct 祖母綠切割培育鑽石，14K 白金',
      visualElements: '10ct emerald-cut lab diamond solitaire ring',
    },
  });
  assert.equal(emCutDiamond.stoneSource, 'lab_diamond', 'emerald-cut diamond must stay lab_diamond');
  assert.equal(emCutDiamond.cut, 'emerald');
  assert.equal(resolveActiveStoneMetrics(emCutDiamond).ct, 10);

  // True emerald gemstone stays emerald
  const trueEmerald = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '祖母綠寶石吊墜',
      category: 'pendant',
      vibe: 'heirloom',
      tone: 'color_gem',
      storySummary: '想訂製一顆哥倫比亞祖母綠主石吊墜',
      visualElements: 'emerald gemstone pendant',
    },
  });
  assert.equal(trueEmerald.stoneSource, 'emerald');

  // Benzene / hexagon cut prefill
  const benzene = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '苯環切割鑽戒',
      category: 'ring',
      vibe: 'architectural',
      tone: 'cool_white',
      storySummary: '希望主石用苯環切割六角形',
      visualElements: 'benzene hexagon diamond ring',
    },
  });
  assert.equal(benzene.cut, 'custom_cut');
  assert.ok(benzene.customCutName.includes('苯環'));
});

test('3. Fix 2 — Complete catalog: 14K rose gold, custom_cut (benzene), 0.10–10.00 ct, custom ct/mm', () => {
  assert.ok(METALS.some((m) => m.id === '14k_rose'));
  assert.ok(CUTS.some((c) => c.id === 'custom_cut'));
  assert.ok(STONE_SCALES.some((s) => s.ct === '0.20'));
  assert.ok(STONE_SCALES.some((s) => s.ct === '10.00'));

  const customSize = {
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    stoneSizeMode: 'custom',
    customStoneCt: '10.00',
    customStoneMm: '',
  };
  const m = resolveActiveStoneMetrics(customSize);
  assert.equal(m.valid, true);
  assert.equal(m.ct, 10);
  assert.ok(m.mm >= 13.5 && m.mm <= 14.5);

  const customCutState = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    cut: 'custom_cut',
    customCutName: '苯環切割（六角形）',
    setting: 'vprong',
  });
  assert.equal(getAllowedSettings(customCutState).some((s) => s.id === 'vprong'), true);
  assert.equal(computeCadPrecheckIssues(customCutState).blocking.length, 0);

  const blankCustomCut = { ...customCutState, customCutName: '   ' };
  assert.ok(computeCadPrecheckIssues(blankCustomCut).blocking.some((msg) => msg.includes('特殊')));
});

test('4. Fix 3 — Hard physical craft conflict interception (double-row 1ct micro-pave 2-2.5mm, etc.)', () => {
  // Exact scenario reported from live test: double-row 1ct + micro-pavé + 2.0-2.5mm band
  const conflicting = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    category: 'ring',
    hasStones: true,
    stoneSource: 'lab_diamond',
    stoneLogic: 'continuous_line',
    lineRows: 'double',
    lineCoverage: 'full',
    stoneSizeMode: 'preset',
    stoneScaleIdx: STONE_SCALES.findIndex((s) => s.ct === '1.00'),
    setting: 'pave',
    bandWidth: '2.0-2.5mm',
  });
  const issues = computeCadPrecheckIssues(conflicting);
  assert.ok(issues.blocking.some((m) => m.includes('微釘密鑲') && m.includes('0.20 ct')), 'Must block micro-pave > 3.8mm');
  assert.ok(issues.blocking.some((m) => m.includes('雙排') && m.includes('14.2 mm')), 'Must block double-row 1ct on 2.0-2.5mm band');

  // Same double-row sketch brought in from brief MUST preserve conflicting fields and block
  const fromBrief = createDefaultCadPrecheckState({
    locale: 'zh-TW',
    mode: 'studio',
    brief: {
      title: '雙排 1ct 微鑲戒指',
      category: 'ring',
      vibe: 'minimal',
      tone: 'cool_white',
      storySummary: '雙排 1ct 微鑲 2.5mm 戒臂',
      visualElements: 'double row 1ct micro-pave ring',
    },
  });
  assert.equal(fromBrief.lineRows, 'double');
  assert.equal(fromBrief.setting, 'pave');
  const briefIssues = computeCadPrecheckIssues(fromBrief);
  assert.ok(briefIssues.blocking.some((m) => m.includes('微釘密鑲')));
  assert.ok(briefIssues.blocking.some((m) => m.includes('物理尺寸衝突')));

  // Ultra-slim 1.5-1.8mm band + 3.0ct stone -> BLOCKING
  const slim3ct = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    category: 'ring',
    stoneLogic: 'solitaire',
    stoneSizeMode: 'preset',
    stoneScaleIdx: STONE_SCALES.findIndex((s) => s.ct === '3.00'),
    bandWidth: '1.5-1.8mm',
  });
  assert.ok(computeCadPrecheckIssues(slim3ct).blocking.some((m) => m.includes('結構強度不足')));

  // Safe micro-pave 0.10ct single-row on 3.0-5.0mm band -> ZERO blocking
  const safePave = confirmAllDisplayedDefaults({
    ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
    category: 'ring',
    stoneLogic: 'continuous_line',
    lineRows: 'single',
    lineCoverage: 'half',
    stoneSizeMode: 'preset',
    stoneScaleIdx: STONE_SCALES.findIndex((s) => s.ct === '0.10'),
    setting: 'pave',
    bandWidth: '3.0-5.0mm',
  });
  assert.equal(computeCadPrecheckIssues(safePave).blocking.length, 0);
});

test('5. Fix 4 — Honest 0/N confirmation on fresh load & delegated metal nulls metalPurity in JSON', () => {
  const fresh = createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' });
  const freshSum = buildCadPrecheckSummary(fresh);
  const req = getRequiredSlotKeys(fresh);
  assert.equal(freshSum.confirmed.length, 0, 'Fresh untouched form MUST show 0 confirmed (NOT 12/12)');
  assert.equal(freshSum.pending.length, req.length);
  assert.ok(computeCadPrecheckIssues(fresh).blocking.some((m) => m.includes('尚未確認') || m.includes('未經您確認')));

  // Explicitly confirm all defaults, then delegate metal -> metalId and metalPurity MUST be null!
  const confirmed = confirmAllDisplayedDefaults(fresh);
  const delMetal = {
    ...confirmed,
    delegated: { ...confirmed.delegated, metal: true },
    confirmedFields: { ...confirmed.confirmedFields },
  };
  delete delMetal.confirmedFields.metal;
  const snap = buildCadPrecheckSnapshot(delMetal);
  assert.equal(snap.specVersion, 'cad_precheck_snapshot_v2');
  assert.equal(snap.metalId, null, 'Delegated metalId MUST be null');
  assert.equal(snap.metalPurity, null, 'Delegated metalPurity MUST be null (never 14K)');
  assert.ok(snap.delegatedKeys.includes('metal'));
  assert.equal(computeCadPrecheckIssues(delMetal).blocking.length, 0);

  // Valid receipt accepts delegated metal cleanly on server
  const receipt = computeCadReceiptFingerprint(snap);
  const check = validateCadPrecheckPayload({ cadSpec: snap, cadReceipt: receipt });
  assert.equal(check.ok, true);
  assert.ok(formatCadSpecForInquiry(snap, receipt, 'zh-TW').briefSummaryLine.includes('metal-delegated'));
});

test('6. Existing craft isolations (V-prong, pearl, bracelet/bangle, hidden_halo)', () => {
  const base = createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' });
  for (const cut of ['round', 'oval', 'emerald', 'radiant', 'cushion']) {
    const s = sanitizeCadPrecheckState({ ...base, category: 'ring', stoneLogic: 'solitaire', cut, setting: 'vprong' });
    assert.equal(s.setting, '4prong');
    assert.equal(getAllowedSettings(s).some((x) => x.id === 'vprong'), false);
  }
  const pearlRing = sanitizeCadPrecheckState({ ...base, category: 'ring', stoneSource: 'pearl', pearlMount: 'full_drill' });
  assert.equal(pearlRing.pearlMount, 'peg_cup');
  assert.equal(getAllowedPearlMounts(pearlRing).some((m) => m.id === 'full_drill'), false);

  const bangle = sanitizeCadPrecheckState({ ...base, category: 'bracelet', braceletStyle: 'bangle', clasp: 'lobster', claspStones: 'set' });
  assert.deepEqual(getAllowedClasps(bangle).map((c) => c.id), ['hinge', 'open_cuff', 'none']);
  assert.equal(bangle.clasp, 'hinge');
  assert.equal(bangle.claspStones, 'none');

  const pendantHalo = sanitizeCadPrecheckState({ ...base, category: 'pendant', stoneLogic: 'solitaire', setting: 'hidden_halo' });
  assert.equal(getAllowedSettings(pendantHalo).some((x) => x.id === 'hidden_halo'), false);
});

test('7. Fix 5 — Airtight server validation rejects all 12 anomalous/tampered payloads', () => {
  const makeValidRing = () => {
    const s = confirmAllDisplayedDefaults({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
      category: 'ring',
      metal: '14k_rose',
    });
    const spec = buildCadPrecheckSnapshot(s);
    const receipt = computeCadReceiptFingerprint(spec);
    return { spec, receipt };
  };
  const makeValidBracelet = () => {
    const s = confirmAllDisplayedDefaults({
      ...createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }),
      category: 'bracelet',
      braceletStyle: 'tennis',
      stoneLogic: 'continuous_line',
      stoneScaleIdx: STONE_SCALES.findIndex((x) => x.ct === '0.20'),
      setting: '4prong',
    });
    const spec = buildCadPrecheckSnapshot(s);
    const receipt = computeCadReceiptFingerprint(spec);
    return { spec, receipt };
  };

  // Sanity: valid payloads pass
  const vr = makeValidRing();
  assert.equal(validateCadPrecheckPayload({ cadSpec: vr.spec, cadReceipt: vr.receipt }).ok, true);
  const vb = makeValidBracelet();
  assert.equal(validateCadPrecheckPayload({ cadSpec: vb.spec, cadReceipt: vb.receipt }).ok, true);

  const reHash = (spec) => computeCadReceiptFingerprint(spec);

  const badCases = [
    ['1. Old v1 specVersion', { cadSpec: { ...vr.spec, specVersion: 'cad_precheck_snapshot_v1' }, cadReceipt: vr.receipt }],
    ['2. Wrong receipt format', { cadSpec: vr.spec, cadReceipt: 'BAD-123' }],
    ['3. Tampered receipt mismatch', { cadSpec: { ...vr.spec, metalPurity: '18K', metalId: '18k_yellow' }, cadReceipt: vr.receipt }],
    ['4. Forbidden 10K purity', { cadSpec: { ...vr.spec, metalPurity: '10K' }, cadReceipt: reHash({ ...vr.spec, metalPurity: '10K' }) }],
    ['5. Cross-currency USD inside zh-TW', { cadSpec: { ...vr.spec, currency: 'USD', cadFee: 'US$39.90' }, cadReceipt: reHash({ ...vr.spec, currency: 'USD', cadFee: 'US$39.90' }) }],
    ['6. Missing required ringSizeHk', { cadSpec: { ...vr.spec, ringSizeHk: null }, cadReceipt: reHash({ ...vr.spec, ringSizeHk: null }) }],
    ['7. Delegated metal yet metalPurity still 14K', { cadSpec: { ...vr.spec, delegatedKeys: ['metal'], metalId: null, metalPurity: '14K' }, cadReceipt: reHash({ ...vr.spec, delegatedKeys: ['metal'], metalId: null, metalPurity: '14K' }) }],
    ['8. Missing confirmed slot (empty confirmed)', { cadSpec: { ...vr.spec, confirmed: [] }, cadReceipt: reHash({ ...vr.spec, confirmed: [] }) }],
    ['9. Tennis bracelet with clasp=none', { cadSpec: { ...vb.spec, clasp: 'none' }, cadReceipt: reHash({ ...vb.spec, clasp: 'none' }) }],
    ['10. No clasp (none) with stone-set clasp', { cadSpec: { ...vb.spec, braceletStyle: 'bangle', bangleInnerMm: 56, bangleShape: 'oval', wristCm: null, wristFitAdd: null, clasp: 'none', claspStones: 'set' }, cadReceipt: vr.receipt }],
    ['11. Double-row 1ct micro-pave on 2.0-2.5mm ring', (() => {
      const bad = { ...vr.spec, stoneLogic: 'continuous_line', lineRows: 'double', lineCoverage: 'full', stoneCt: 1, stoneMm: 6.5, setting: 'pave', bandWidth: '2.0-2.5mm' };
      return { cadSpec: bad, cadReceipt: reHash(bad) };
    })()],
    ['12. Custom engraving with empty text', (() => {
      const bad = { ...vr.spec, engravingMode: 'custom', engravingText: '' };
      return { cadSpec: bad, cadReceipt: reHash(bad) };
    })()],
  ];

  for (const [label, payload] of badCases) {
    const res = validateCadPrecheckPayload(payload);
    assert.equal(res.ok, false, `Expected REJECT for case "${label}", but got ok=true`);
  }
});

test('8. Strict Option B dual-market currency isolation & zero Simplified-only tokens', () => {
  const twState = confirmAllDisplayedDefaults(createDefaultCadPrecheckState({ locale: 'zh-TW', mode: 'standalone' }));
  const twSnap = buildCadPrecheckSnapshot(twState);
  assert.equal(twSnap.currency, 'TWD');
  assert.equal(twSnap.cadFee, 'NT$1,299');
  assert.equal(JSON.stringify(twSnap).includes('US$'), false);

  const enState = confirmAllDisplayedDefaults(createDefaultCadPrecheckState({ locale: 'en', mode: 'standalone' }));
  const enSnap = buildCadPrecheckSnapshot(enState);
  assert.equal(enSnap.currency, 'USD');
  assert.equal(enSnap.cadFee, 'US$39.90');
  assert.equal(JSON.stringify(enSnap).includes('NT$'), false);

  const simplifiedTokens = ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载', '钻', '链', '镶', '双排', '环切', '苯环'];
  for (const rel of [
    'lib/studio/cad-precheck.ts',
    'components/CadPrecheckCard.tsx',
    'app/design/pro-cad/page.tsx',
  ]) {
    const src = readFileSync(path.join(repoRoot, rel), 'utf8');
    // Check only customer-facing code outside regex matching blocks where Simplified input synonyms are intentionally accepted
    const strippedRegex = rel === 'lib/studio/cad-precheck.ts'
      ? src.replace(/\/[^/\n]+\/[gimsuy]*/g, '')
      : src;
    for (const token of simplifiedTokens) {
      assert.equal(strippedRegex.includes(token), false, `Found Simplified token "${token}" in ${rel}`);
    }
  }
});

test('9. studio-inquiry route enforces locale parity and keeps INQUIRY_UNAVAILABLE fail-closed', () => {
  const routeSrc = readFileSync(path.join(repoRoot, 'app/api/studio-inquiry/route.ts'), 'utf8');
  assert.ok(routeSrc.includes('validateCadPrecheckPayload('));
  assert.ok(routeSrc.includes('body.locale !== cadCheck.spec.locale'));
  assert.ok(routeSrc.includes("code: 'INVALID_CAD_SPEC'"));
  assert.ok(routeSrc.includes("code: 'INQUIRY_UNAVAILABLE'"));
});
