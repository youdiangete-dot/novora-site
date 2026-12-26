import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, next) {
    if (
      (specifier === './sketchbook' ||
        specifier === './style-archetypes' ||
        specifier === './sketch-guardrails' ||
        specifier === './i18n' ||
        specifier === './pricing' ||
        specifier === './trial-policy') &&
      context.parentURL?.includes('/lib/studio/')
    ) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});

const {
  buildBriefFromDesignSpec,
  detectDisallowedLowKarat,
  detectExplicitCategorySmart,
  detectExplicitToneFromText,
  detectMetalPurityFromText,
  evaluateSpecReadiness,
  extractDesignSpecFromConversation,
} = await import('../lib/studio/design-spec.ts');
const {
  buildDownloadContentDisposition,
  buildSketchBackupEmailContent,
  maskEmailAddress,
} = await import('../lib/studio/sketch-backup-email.ts');
const {
  checkMemoryFixedWindow,
  resetMemoryRateLimitBuckets,
} = await import('../lib/studio/memory-window.ts');
const { loadSketchbookPlates, matchSketchPlate } = await import('../lib/studio/sketchbook.ts');
const {
  buildStyleStarterMessage,
  resolveSelectedStyles,
  STYLE_ARCHETYPES,
} = await import('../lib/studio/style-archetypes.ts');
const {
  auditPromptSelfConsistency,
  buildGuardedSketchPrompt,
  compileSketchBlueprint,
  resolveCanonicalBrief,
  toTraditionalChinese,
} = await import('../lib/studio/sketch-guardrails.ts');
const { parseVisionQaJson, shouldAutoRepairSketch } = await import('../lib/studio/sketch-qa.ts');
const { buildStudioMailtoUrl, NOVORA_STUDIO_EMAIL } = await import('../lib/studio/i18n.ts');
const { stampNovoraLetterheadOnSketch } = await import('../lib/studio/brand-stamp.ts');
const { default: sharp } = await import('sharp');
const {
  DEFAULT_SKETCH_QA_MODEL,
  DEFAULT_STUDIO_CHAT_MODEL,
  evaluateFreeTrialStatus,
  resolveStudioChatModel,
} = await import('../lib/studio/trial-policy.ts');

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

  const pipeSrc = readFileSync(new URL('../lib/studio/sketch-pipeline.ts', import.meta.url), 'utf8');
  assert.ok(pipeSrc.includes('OPENAI_FIRST_PREVIEW_MODEL'), 'Expected sketch-pipeline to reuse OPENAI_FIRST_PREVIEW_MODEL');
  assert.equal(pipeSrc.includes('gpt-image-2.6-sunburst'), false, 'Stale model default gpt-image-2.6-sunburst must be removed');
});

test('ring + western_sacred + custom wasteland style overrides stray corgi pendant brief and locks style DNA', () => {
  const strayBrief = {
    title: '柯基犬黃金墜飾概念稿',
    category: 'pendant',
    vibe: 'sculptural',
    tone: 'warm_gold',
    storySummary: '戒指',
    visualElements: '戒指',
    selectedStyles: ['western_sacred'],
    customStyle: '廢土風',
    conversationText: '戒指',
  };

  const canonical = resolveCanonicalBrief({
    locale: 'zh-TW',
    brief: strayBrief,
    selectedStyles: ['western_sacred'],
    customStyle: '廢土風',
    conversationText: '戒指',
  });
  assert.equal(canonical.brief.category, 'ring');
  assert.equal(canonical.brief.title.includes('柯基'), false);
  assert.equal(canonical.brief.title.includes('墜飾'), false);
  assert.ok(canonical.brief.title.includes('西式信仰'));
  assert.ok(canonical.brief.title.includes('廢土風'));
  assert.ok(canonical.brief.title.includes('戒指'));

  const blueprint = compileSketchBlueprint({ locale: 'zh-TW', brief: canonical.brief });
  assert.equal(blueprint.lockedCategory, 'ring');
  assert.equal(blueprint.topology, 'ring_solitaire_or_fashion');
  assert.ok(blueprint.rulesApplied.includes('PIECE_TYPE_LOCK'));
  assert.ok(blueprint.rulesApplied.includes('STYLE_DNA_LOCK'));

  const prompt = buildGuardedSketchPrompt({
    locale: 'zh-TW',
    brief: canonical.brief,
    isRefinement: false,
    blueprint,
  });
  assert.ok(prompt.includes('Piece type: ring (ring_solitaire_or_fashion)'));
  assert.ok(prompt.includes('STRICT PIECE LOCK (RING ONLY)'));
  assert.ok(prompt.includes('LOCKED STYLE DNA'));
  assert.ok(/wasteland/i.test(prompt));
  assert.equal(auditPromptSelfConsistency(prompt, blueprint).ok, true);

  const plate = matchSketchPlate({ queryText: '戒指', category: 'pendant' });
  assert.equal(plate.category, 'ring');

  const qaBad = parseVisionQaJson(
    '{"passed":false,"defects":[{"code":"WRONG_PIECE_TYPE_OR_MIXED_JEWELRY","severity":"critical","summary":"Drew pendant and ring","fixInstruction":"Draw only the ring."},{"code":"STYLE_DNA_MISSING","severity":"critical","summary":"Missing wasteland sacred relief","fixInstruction":"Apply distressed oxidized sacred wasteland metalwork."}]}',
  );
  assert.equal(qaBad?.defects.length, 2);
  assert.equal(shouldAutoRepairSketch({ audited: true, passed: false, defects: qaBad.defects, durationMs: 600 }), true);
});

test('design-spec handles negations, smart tone inference, readiness gating, refinement override, and reference photo rule', () => {
  assert.equal(detectExplicitCategorySmart('不要戒指，改成吊墜'), 'pendant');
  assert.equal(detectExplicitCategorySmart('不要吊墜，我要戒指'), 'ring');
  assert.equal(detectExplicitCategorySmart('先看項鍊，最後還是做戒指'), 'ring');
  assert.equal(detectExplicitToneFromText('戒指', '廢土風'), 'cool_white');
  assert.equal(detectExplicitToneFromText('14K 黃金廢土風戒指', '廢土風'), 'warm_gold');

  const missingCat = extractDesignSpecFromConversation({
    userMessages: ['喜歡暗黑神秘的感覺'],
    selectedStyles: ['western_sacred'],
    customStyle: '廢土風',
    hasReferenceImage: false,
    lockedCategory: null,
    lockedTone: null,
  });
  assert.equal(evaluateSpecReadiness(missingCat, 1).ready, false);

  const readySpec = extractDesignSpecFromConversation({
    userMessages: ['戒指'],
    selectedStyles: ['western_sacred'],
    customStyle: '廢土風',
    hasReferenceImage: false,
    lockedCategory: null,
    lockedTone: null,
  });
  assert.equal(evaluateSpecReadiness(readySpec, 1).ready, true);
  assert.equal(buildBriefFromDesignSpec({ locale: 'zh-TW', spec: readySpec, userText: '戒指' }).tone, 'cool_white');

  const baseBrief = {
    title: '14K 黃金網球手鍊',
    category: 'bracelet',
    vibe: 'minimal',
    tone: 'warm_gold',
    storySummary: '14K 黃金 30分培育鑽石手鍊',
    visualElements: '14K yellow gold tennis bracelet',
  };
  const refinedBp = compileSketchBlueprint({ locale: 'zh-TW', brief: baseBrief, refinementNote: '換成 18K 白金材質' });
  assert.equal(refinedBp.lockedKaratToken, '18K');
  assert.equal(refinedBp.metalPurityLock, '18K white gold');
  const refinedPrompt = buildGuardedSketchPrompt({ locale: 'zh-TW', brief: baseBrief, refinementNote: '換成 18K 白金材質', isRefinement: true, blueprint: refinedBp });
  assert.equal(auditPromptSelfConsistency(refinedPrompt, refinedBp).ok, true);

  const refPrompt = buildGuardedSketchPrompt({
    locale: 'en',
    brief: { ...baseBrief, title: 'Wasteland Ring', category: 'ring', tone: 'cool_white', storySummary: 'Ring', visualElements: 'Ring' },
    isRefinement: false,
    hasReferenceImage: true,
    blueprint: compileSketchBlueprint({
      locale: 'en',
      brief: { ...baseBrief, title: 'Wasteland Ring', category: 'ring', tone: 'cool_white', storySummary: 'Ring', visualElements: 'Ring' },
    }),
  });
  assert.ok(refPrompt.includes('ATTACHED INSPIRATION PHOTO RULE'));

  const uiSrc = readFileSync(new URL('../components/StudioPreDrawCard.tsx', import.meta.url), 'utf8');
  for (const w of ['定制', '绘制', '联系', '确认', '免费', '坠饰', '手链', '耳饰', '机甲', '赛博']) {
    assert.equal(uiSrc.includes(w), false, `Found Simplified-only token "${w}" in StudioPreDrawCard.tsx`);
  }
  const simpSpec = extractDesignSpecFromConversation({
    userMessages: ['我想定制一条钻石手链'],
    selectedStyles: [],
    customStyle: '',
    hasReferenceImage: false,
    lockedCategory: null,
    lockedTone: null,
  });
  const simpBrief = JSON.stringify(buildBriefFromDesignSpec({ locale: 'zh-TW', spec: simpSpec, userText: '我想定制一条钻石手链' }));
  for (const w of ['定制', '手链', '钻石']) {
    assert.equal(simpBrief.includes(w), false, `Found Simplified-only token "${w}" in buildBriefFromDesignSpec output`);
  }
});

test('mixed-shape vine bracelet without hallmark request forbids unrequested NOVORA/14K stamp even if AI hallucinates one', () => {
  const userMsg = '我想做一条手链 使用椭圆 公主方 水滴 圆形 雷帝恩 马眼 用藤蔓连接起来一条 16.5CM的 手链 14K黄材质 扣头用隐藏式侧开压力扣做开关';
  const brief = {
    title: '藤蔓多形寶石黃K金手鍊',
    category: 'bracelet',
    vibe: 'romantic',
    tone: 'warm_gold',
    storySummary: userMsg,
    visualElements: '自然植藝 · 橢圓、公主方、水滴、圓形、雷帝恩、馬眼藤蔓連接',
    conversationText: userMsg,
    selectedStyles: ['botanical_nature'],
    visualPromptEn: 'Mixed-shape vine bracelet in 14K yellow gold. Include engraved NOVORA 14K hallmark on the clasp back.',
    sketchCallouts: ['14K 黃金藤蔓連接', '背面刻 NOVORA 14K 字印'],
  };

  const bp = compileSketchBlueprint({ locale: 'zh-TW', brief });
  assert.equal(bp.flags.hasHallmarkOrLogo, false);
  assert.equal(bp.topology, 'link_or_motif_bracelet');
  assert.equal(bp.flags.uniformStoneSize, false);
  assert.equal(bp.localizedCallouts.some((c) => /NOVORA|字印|hallmark/i.test(c)), false);

  const prompt = buildGuardedSketchPrompt({ locale: 'zh-TW', brief, isRefinement: false, blueprint: bp });
  assert.ok(prompt.includes('NO ENGRAVING / NO HALLMARK ON JEWELRY METAL'));
  assert.equal(prompt.includes('ZONE 3'), false);
  assert.equal(prompt.includes('engrave "NOVORA"'), false);
  assert.equal(prompt.includes('Include engraved NOVORA 14K hallmark'), false);
  assert.equal(auditPromptSelfConsistency(prompt, bp).ok, true);

  const qaStamp = parseVisionQaJson(
    '{"passed":false,"defects":[{"code":"UNREQUESTED_HALLMARK_STAMP","severity":"critical","summary":"Unrequested NOVORA 14K stamp on clasp","fixInstruction":"Keep clasp completely smooth and unengraved."}]}',
  );
  assert.equal(qaStamp?.defects[0].code, 'UNREQUESTED_HALLMARK_STAMP');
  assert.equal(shouldAutoRepairSketch({ audited: true, passed: false, defects: qaStamp.defects, durationMs: 500 }), true);
});

test('commercial readiness: rate-limit window, POST endpoint guards, icon.svg, and robots disallows', () => {
  resetMemoryRateLimitBuckets();
  const base = 1_700_000_000_000;
  assert.equal(checkMemoryFixedWindow({ key: 'k1', limit: 2, windowSeconds: 60, nowMs: base }).allowed, true);
  assert.equal(checkMemoryFixedWindow({ key: 'k1', limit: 2, windowSeconds: 60, nowMs: base + 1000 }).allowed, true);
  const blocked = checkMemoryFixedWindow({ key: 'k1', limit: 2, windowSeconds: 60, nowMs: base + 2000 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  // Resets cleanly after window expires.
  assert.equal(checkMemoryFixedWindow({ key: 'k1', limit: 2, windowSeconds: 60, nowMs: base + 61_000 }).allowed, true);

  for (const rel of [
    '../app/api/studio-chat/route.ts',
    '../app/api/studio-sketch/route.ts',
    '../app/api/studio-inquiry/route.ts',
    '../app/api/studio-shares/route.ts',
    '../app/api/studio-shares/[shareId]/route.ts',
  ]) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(src.includes('enforceStudioRateLimit'), `Missing enforceStudioRateLimit in ${rel}`);
    assert.ok(src.includes('enforceJsonContentType'), `Missing enforceJsonContentType in ${rel}`);
  }

  const iconSvg = readFileSync(new URL('../app/icon.svg', import.meta.url), 'utf8');
  assert.ok(iconSvg.includes('<svg') && iconSvg.includes('</svg>'));

  const robotsSrc = readFileSync(new URL('../app/robots.ts', import.meta.url), 'utf8');
  for (const blockedPath of ['/admin/', '/api/', '/share/', '/zh-TW/share/', '/design/preview/']) {
    assert.ok(robotsSrc.includes(blockedPath), `robots.ts missing disallow for ${blockedPath}`);
  }

  // Email, terms, and primary CTA alignment checks
  assert.equal(NOVORA_STUDIO_EMAIL, 'privacy@novora.design');
  const defaultMailto = buildStudioMailtoUrl({ locale: 'en', sketchId: 'SKT-1234', title: 'Tennis Bracelet' });
  assert.ok(defaultMailto.startsWith('mailto:privacy%40novora.design?'));

  const termsSrc = readFileSync(new URL('../app/terms/page.tsx', import.meta.url), 'utf8');
  assert.ok(termsSrc.includes('privacy@novora.design'));
  assert.ok(termsSrc.includes('三次免費微調'));
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '订单']) {
    assert.equal(termsSrc.includes(word), false, `Found Simplified-only token "${word}" in app/terms/page.tsx`);
  }

  const homeSrc = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
  assert.ok(homeSrc.includes('NovoraHome') && homeSrc.includes('/novora/novora-wordmark.png'), 'app/page.tsx must render NovoraHome with wordmark');
  const novoraHomeSrc = readFileSync(new URL('../components/NovoraHome.tsx', import.meta.url), 'utf8');
  assert.ok(novoraHomeSrc.includes("localizePath('/studio', locale)"), 'NovoraHome.tsx primary CTA must point to /studio');
  assert.ok(novoraHomeSrc.includes('id="how-it-works"') && novoraHomeSrc.includes('id="concept-vs-cad"'));
  assert.ok(novoraHomeSrc.includes('7 天內享最多 3 份'));
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '注册', '登录', '账号', '订单', '手链', '坠饰']) {
    assert.equal(novoraHomeSrc.includes(word), false, `Found Simplified-only token "${word}" in NovoraHome.tsx`);
  }
  for (const rel of [
    '../public/novora/novora-wordmark.png',
    '../public/novora/proof/solitaire-before.jpg',
    '../public/novora/proof/solitaire-after.jpg',
    '../public/novora/proof/sapphire-before.jpg',
    '../public/novora/proof/sapphire-after.jpg',
    '../public/novora/proof/pink-eternity-before.jpg',
    '../public/novora/proof/pink-eternity-after.jpg',
  ]) {
    assert.ok(existsSync(new URL(rel, import.meta.url)), `Missing homepage asset ${rel}`);
  }
  const novoraHomeCss = readFileSync(new URL('../components/novora-home.module.css', import.meta.url), 'utf8');
  assert.ok(novoraHomeSrc.includes('TurningLeafSegment') && novoraHomeSrc.includes('castShadow'));
  for (const token of ['preserve-3d', 'backface-visibility', 'spineGutter', 'prefers-reduced-motion']) {
    assert.ok(novoraHomeCss.includes(token), `novora-home.module.css missing 3D page-turn token ${token}`);
  }
  const studioCss = readFileSync(new URL('../components/studio-workspace.module.css', import.meta.url), 'utf8');
  for (const token of ['--font-atelier-serif', '--font-atelier-script', '--font-klee-one', '--font-hand-script', 'resize: none', "data-locale='zh-TW'"]) {
    assert.ok(studioCss.includes(token), `studio-workspace.module.css missing option B typography token ${token}`);
  }
  assert.equal(existsSync(new URL('../components/PencilFrame.tsx', import.meta.url)), false, 'PencilFrame.tsx should be removed per Option B clean frame design');
  const layoutSrc = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  assert.ok(layoutSrc.includes('Marck_Script') && layoutSrc.includes('Klee_One'), 'layout.tsx must load Marck_Script and Klee_One for Option B');
  const studioSrc = readFileSync(new URL('../components/StudioWorkspace.tsx', import.meta.url), 'utf8');
  assert.ok(studioSrc.includes('buildDraftSnapshot(true)'), 'StudioWorkspace must mark auth-gated drafts for resume');
  assert.ok(studioSrc.includes('saveReferenceDraftImage(guestDraftKey,'), 'StudioWorkspace must preserve reference image in IndexedDB across auth redirect');
  assert.ok(studioSrc.includes('window.sessionStorage.removeItem(draftStorageKey)'), 'StudioWorkspace must clear draft after drawing or new mood');
  const membershipSrc = readFileSync(new URL('../app/membership/page.tsx', import.meta.url), 'utf8');
  assert.ok(membershipSrc.includes('?resume=1'), 'membership page must link back to studio with ?resume=1 when draft exists');
  const headerSrc = readFileSync(new URL('../components/SiteHeader.tsx', import.meta.url), 'utf8');
  assert.ok(headerSrc.includes("className=\"btn\"") && headerSrc.includes("localizePath('/studio', locale)"), 'SiteHeader.tsx primary CTA must point to /studio');
});

test('cost control: 7-day / 3-sketch free trial cap and gpt-4.1-mini chat routing with gpt-4.1 QA retained', () => {
  assert.equal(DEFAULT_STUDIO_CHAT_MODEL, 'gpt-4.1-mini');
  assert.equal(DEFAULT_SKETCH_QA_MODEL, 'gpt-4.1');
  assert.equal(resolveStudioChatModel({}), 'gpt-4.1-mini');
  assert.equal(resolveStudioChatModel({ OPENAI_MODEL: 'gpt-4.1' }), 'gpt-4.1-mini');
  assert.equal(resolveStudioChatModel({ NOVORA_STUDIO_MODEL: 'gpt-4.1' }), 'gpt-4.1');

  const chatSrc = readFileSync(new URL('../app/api/studio-chat/route.ts', import.meta.url), 'utf8');
  assert.ok(chatSrc.includes('resolveStudioChatModel()'), 'studio-chat must use resolveStudioChatModel()');
  const qaSrc = readFileSync(new URL('../lib/studio/sketch-qa.ts', import.meta.url), 'utf8');
  assert.ok(qaSrc.includes("'gpt-4.1'"), 'sketch-qa must stay on gpt-4.1 for structural QA');

  const t0 = Date.parse('2026-12-25T00:00:00.000Z');
  const created = '2026-12-25T00:00:00.000Z';

  // Day 1: 0 used, not used today -> eligible
  const d1 = evaluateFreeTrialStatus({ memberCreatedAt: created, usedFreeDaysCount: 0, usedFreeToday: false, nowMs: t0 });
  assert.equal(d1.eligibleToday, true);
  assert.equal(d1.reason, 'ready');
  assert.equal(d1.freeRemainingTotal, 3);
  assert.equal(d1.trialDaysRemaining, 7);

  // Day 2: 1 used, already used today -> daily_limit
  const d2 = evaluateFreeTrialStatus({ memberCreatedAt: created, usedFreeDaysCount: 1, usedFreeToday: true, nowMs: t0 + 86_400_000 });
  assert.equal(d2.eligibleToday, false);
  assert.equal(d2.reason, 'daily_limit');
  assert.equal(d2.freeRemainingTotal, 2);

  // Day 4: 3 used, not used today -> trial_cap_reached
  const d4 = evaluateFreeTrialStatus({ memberCreatedAt: created, usedFreeDaysCount: 3, usedFreeToday: false, nowMs: t0 + 3 * 86_400_000 });
  assert.equal(d4.eligibleToday, false);
  assert.equal(d4.reason, 'trial_cap_reached');
  assert.equal(d4.freeRemainingTotal, 0);

  // Day 8: 0 used, not used today -> trial_expired
  const d8 = evaluateFreeTrialStatus({ memberCreatedAt: created, usedFreeDaysCount: 0, usedFreeToday: false, nowMs: t0 + 7 * 86_400_000 });
  assert.equal(d8.eligibleToday, false);
  assert.equal(d8.reason, 'trial_expired');
  assert.equal(d8.trialDaysRemaining, 0);
  assert.equal(d8.freeRemainingTotal, 0);

  // Owner test bypasses cap & expiration
  const owner = evaluateFreeTrialStatus({ memberCreatedAt: created, usedFreeDaysCount: 10, usedFreeToday: true, isOwnerTest: true, nowMs: t0 + 30 * 86_400_000 });
  assert.equal(owner.eligibleToday, true);
  assert.equal(owner.reason, 'owner_unlimited');

  const storeSrc = readFileSync(new URL('../lib/studio/server-store.ts', import.meta.url), 'utf8');
  assert.ok(storeSrc.includes("'TRIAL_CAP_REACHED'"));
  assert.ok(storeSrc.includes("'TRIAL_EXPIRED'"));

  for (const rel of [
    '../lib/studio/i18n.ts',
    '../lib/studio/trial-policy.ts',
    '../app/studio/page.tsx',
    '../components/StudioWorkspace.tsx',
  ]) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    for (const word of ['定制', '绘制', '联系', '确认', '免费', '注册', '登录', '账号', '运费', '关税', '隐私', '订阅', '订单', '坠饰', '手链', '耳饰', '机甲', '赛博']) {
      assert.equal(src.includes(word), false, `Found Simplified-only token "${word}" in ${rel}`);
    }
  }
});

test('live QA regression: single-turn prompt respects hallmark negation and auto-locks free-text preset + custom styles', () => {
  const prompt = '我想訂製一枚西式信仰結合廢土風的冷銀色戒指，不要任何字印';
  const spec = extractDesignSpecFromConversation({
    userMessages: [prompt],
    selectedStyles: [],
    customStyle: '',
    hasReferenceImage: false,
    lockedCategory: null,
    lockedTone: null,
    locale: 'zh-TW',
  });
  assert.equal(spec.category, 'ring');
  assert.equal(spec.tone, 'cool_white');
  assert.ok(spec.selectedStyles.includes('western_sacred'));
  assert.equal(spec.customStyle, '廢土風');
  assert.ok(spec.specialDetails.includes('無字印 / 無刻字'));
  assert.equal(spec.specialDetails.includes('刻字 / 字印'), false);

  const readiness = evaluateSpecReadiness(spec, 1);
  assert.equal(readiness.ready, true);
  assert.equal(readiness.completedCount, 4);

  // User dismissing auto-detected style removes it cleanly
  const dismissedSpec = extractDesignSpecFromConversation({
    userMessages: [prompt],
    selectedStyles: [],
    customStyle: '',
    hasReferenceImage: false,
    lockedCategory: null,
    lockedTone: null,
    locale: 'zh-TW',
    dismissedStyles: ['western_sacred'],
    dismissedCustomStyle: true,
  });
  assert.equal(dismissedSpec.selectedStyles.includes('western_sacred'), false);
  assert.equal(dismissedSpec.customStyle, '');

  // Positive engraving request still records engraving
  const engraveSpec = extractDesignSpecFromConversation({
    userMessages: ['14K 黃金戒指，背面刻字印'],
    selectedStyles: [],
    customStyle: '',
    hasReferenceImage: false,
    lockedCategory: null,
    lockedTone: null,
    locale: 'zh-TW',
  });
  assert.equal(engraveSpec.specialDetails, '客製刻字（背面佩戴面）');
});

test('deterministic brand stamp applies transparent NOVORA wordmark onto top-left sketch margin with zero box', async () => {
  const blankParchment = await sharp({
    create: { width: 1024, height: 1024, channels: 4, background: { r: 250, g: 246, b: 238, alpha: 1 } },
  }).png().toBuffer();

  const stamped = await stampNovoraLetterheadOnSketch(blankParchment);
  const { data, info } = await sharp(stamped).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 1024);
  assert.equal(info.height, 1024);

  // Check top-left letterhead band (x=43..258, y=37..100) has visibly stamped non-paper pixels
  let inkPixels = 0;
  for (let y = 37; y < 100; y++) {
    for (let x = 43; x < 258; x++) {
      const idx = (y * 1024 + x) * 4;
      const diff = Math.abs(data[idx] - 250) + Math.abs(data[idx + 1] - 246) + Math.abs(data[idx + 2] - 238);
      if (diff > 35) inkPixels += 1;
    }
  }
  assert.ok(inkPixels > 250, `Expected >250 wordmark ink pixels in top-left margin, got ${inkPixels}`);

  // Check far top-left corner (x=20, y=20) stays exact cream parchment (no grey rectangular box)
  const cornerIdx = (20 * 1024 + 20) * 4;
  assert.equal(data[cornerIdx], 250);
  assert.equal(data[cornerIdx + 1], 246);
  assert.equal(data[cornerIdx + 2], 238);

  const pipeSrc = readFileSync(new URL('../lib/studio/sketch-pipeline.ts', import.meta.url), 'utf8');
  assert.ok(pipeSrc.includes('stampNovoraLetterheadOnSketch(finalBytes)'));
  const nextCfg = readFileSync(new URL('../next.config.mjs', import.meta.url), 'utf8');
  assert.ok(nextCfg.includes("'/api/studio-sketch'") && nextCfg.includes('novora-wordmark.png'));
});

test('member sketch gallery, PNG download headers, and email backup security invariants', () => {
  const disp = buildDownloadContentDisposition('SKT-ABCD1234', '聖殿/廢土"戒<script>');
  assert.ok(disp.startsWith('attachment; filename="novora-sketch-SKT-ABCD1234.png"; filename*=UTF-8\'\''));
  assert.equal(disp.includes('\r') || disp.includes('\n'), false);

  assert.equal(maskEmailAddress('alice@example.com'), 'al***@example.com');
  assert.equal(maskEmailAddress('a@example.com'), 'a***@example.com');

  const emailTw = buildSketchBackupEmailContent({
    locale: 'zh-TW',
    title: '冰冷聖殿之戒 <script>alert(1)</script>',
    sketchId: 'SKT-AABB1122',
    assetId: '11111111-1111-4111-8111-111111111111',
    createdAt: '2026-12-25T10:00:00.000Z',
    detailNotes: {
      heading: '設計要素',
      items: [{ label: '品類', value: '戒指' }],
    },
  });
  assert.equal(emailTw.html.includes('<script>'), false);
  assert.ok(emailTw.html.includes('&lt;script&gt;'));
  assert.ok(emailTw.html.includes('/zh-TW/membership'));
  assert.ok(emailTw.html.includes('/zh-TW/studio?sketch=11111111-1111-4111-8111-111111111111'));
  assert.ok(emailTw.text.includes('SKT-AABB1122'));
  assert.equal(emailTw.attachmentFilename, 'novora-sketch-SKT-AABB1122.png');
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载']) {
    assert.equal(emailTw.subject.includes(word) || emailTw.text.includes(word), false, `Found Simplified-only token "${word}" in zh-TW backup email`);
  }

  const emailEn = buildSketchBackupEmailContent({
    locale: 'en',
    title: 'Temple Ring',
    sketchId: 'SKT-CCDD3344',
    assetId: '22222222-2222-4222-8222-222222222222',
  });
  assert.ok(emailEn.html.includes('/membership'));
  assert.ok(emailEn.html.includes('/studio?sketch=22222222-2222-4222-8222-222222222222'));

  const backupRouteSrc = readFileSync(new URL('../app/api/studio-sketches/backup-email/route.ts', import.meta.url), 'utf8');
  for (const token of ['enforceStudioOrigin', 'enforceJsonContentType', 'enforceStudioRateLimit', 'readStudioMember', 'toEmail: member.email']) {
    assert.ok(backupRouteSrc.includes(token), `backup-email route missing security guard ${token}`);
  }
  assert.equal(/body\.(email|to|recipient)/i.test(backupRouteSrc), false, 'backup-email route must never accept client-supplied recipient email');

  const assetRouteSrc = readFileSync(new URL('../app/api/studio-assets/[assetId]/route.ts', import.meta.url), 'utf8');
  assert.ok(assetRouteSrc.includes('buildDownloadContentDisposition'));

  const membershipSrc = readFileSync(new URL('../app/membership/page.tsx', import.meta.url), 'utf8');
  assert.ok(membershipSrc.includes('MemberStudioGallery'));

  const gallerySrc = readFileSync(new URL('../components/MemberStudioGallery.tsx', import.meta.url), 'utf8');
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载']) {
    assert.equal(gallerySrc.includes(word), false, `Found Simplified-only token "${word}" in MemberStudioGallery.tsx`);
  }
});

test('P1 audit fixes: share locale, studio sketch deep-link, bilingual terms, pro-cad CTA, sitemap, and membership trial copy', () => {
  const shareSrc = readFileSync(new URL('../components/StudioShareClient.tsx', import.meta.url), 'utf8');
  assert.ok(shareSrc.includes('data-locale={locale}'), 'StudioShareClient must pass data-locale={locale}');

  const studioSrc = readFileSync(new URL('../components/StudioWorkspace.tsx', import.meta.url), 'utf8');
  assert.ok(studioSrc.includes('hasExplicitSketch') && studioSrc.includes("params.has('sketch')"), 'StudioWorkspace must not overwrite ?sketch= with stale drafts');
  assert.ok(studioSrc.includes('setBackupNotice(null);') && studioSrc.includes('setBackupError(null);'), 'StudioWorkspace must reset backup banner on sketch switch');

  const routingSrc = readFileSync(new URL('../lib/i18n/routing.ts', import.meta.url), 'utf8');
  assert.ok(routingSrc.includes('"/terms"'), 'routing.ts must include "/terms" in PHASE_1_STATIC_PATHS');

  const termsSrc = readFileSync(new URL('../app/terms/page.tsx', import.meta.url), 'utf8');
  assert.ok(termsSrc.includes('Back to NOVORA Home') && termsSrc.includes('返回 NOVORA 首頁'));
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载']) {
    assert.equal(termsSrc.includes(word), false, `Found Simplified-only token "${word}" in app/terms/page.tsx`);
  }

  const proCadSrc = readFileSync(new URL('../app/design/pro-cad/page.tsx', import.meta.url), 'utf8');
  assert.ok(proCadSrc.includes("localizePath('/studio', locale)"), 'pro-cad CTA must point to /studio');
  assert.equal(proCadSrc.includes("'/design/start'"), false);

  const sitemapSrc = readFileSync(new URL('../app/sitemap.ts', import.meta.url), 'utf8');
  assert.ok(sitemapSrc.includes("'/zh-TW/terms'"));
  assert.equal(sitemapSrc.includes("'/design/start'"), false);

  const membershipSrc = readFileSync(new URL('../app/membership/page.tsx', import.meta.url), 'utf8');
  assert.ok(membershipSrc.includes('membership.module.css') && membershipSrc.includes('7 天內享最多 3 份免費'));
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载']) {
    assert.equal(membershipSrc.includes(word), false, `Found Simplified-only token "${word}" in app/membership/page.tsx`);
  }
});

test('reference photo without required piece category blocks draw and every sketch emails order-ready PNG backup', () => {
  const photoNoCat = extractDesignSpecFromConversation({
    userMessages: ['喜歡自然光影與清新活力的感覺'],
    selectedStyles: [],
    customStyle: '',
    hasReferenceImage: true,
    lockedCategory: null,
    lockedTone: null,
    locale: 'zh-TW',
    proposedBrief: { category: 'pendant', tone: 'warm_gold' },
  });
  assert.equal(photoNoCat.category, null, 'AI-guessed proposedBrief.category must never fill required Piece Type');
  const readiness = evaluateSpecReadiness(photoNoCat, 2);
  assert.equal(readiness.missingCategory, true);
  assert.equal(readiness.ready, false);

  assert.equal(detectExplicitCategorySmart('想做一枚胸針'), 'custom');
  const customCat = extractDesignSpecFromConversation({
    userMessages: ['想做一枚胸針'],
    selectedStyles: [],
    customStyle: '',
    hasReferenceImage: true,
    lockedCategory: null,
    lockedTone: null,
    locale: 'zh-TW',
  });
  assert.equal(customCat.category, 'custom');
  assert.equal(evaluateSpecReadiness(customCat, 1).ready, true);

  const chatSrc = readFileSync(new URL('../app/api/studio-chat/route.ts', import.meta.url), 'utf8');
  assert.ok(chatSrc.includes('const localizedBrief = !detectedCategory'), 'studio-chat must suppress proposedBrief when category is missing');
  assert.ok(chatSrc.includes('detectExplicitCategorySmart(allUserText)'));

  const sketchSrc = readFileSync(new URL('../app/api/studio-sketch/route.ts', import.meta.url), 'utf8');
  assert.ok(sketchSrc.includes("code: 'MISSING_CATEGORY'"), 'studio-sketch must reject missing brief.category');
  assert.equal(sketchSrc.includes('if (!isRefinement) {\n      const backup = await sendStudioSketchBackupEmail'), false, 'studio-sketch must auto-email backups for both initial and refined sketches');

  const studioSrc = readFileSync(new URL('../components/StudioWorkspace.tsx', import.meta.url), 'utf8');
  assert.ok(studioSrc.includes('{proposedBrief && specReadiness.ready && !generated ?'), 'left draw banner must require specReadiness.ready');
  assert.ok(studioSrc.includes('initialOpenCad'), 'StudioWorkspace must support ?action=cad deep-link');

  const emailTw = buildSketchBackupEmailContent({
    locale: 'zh-TW',
    title: '專屬戒款',
    sketchId: 'SKT-TEST0001',
    assetId: '33333333-3333-4333-8333-333333333333',
  });
  assert.ok(emailTw.html.includes('action=cad') && emailTw.text.includes('action=cad'));
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载', '后续', '下单']) {
    assert.equal(emailTw.subject.includes(word) || emailTw.text.includes(word), false, `Found Simplified-only token "${word}" in zh-TW order backup email`);
  }

  const emailEn = buildSketchBackupEmailContent({
    locale: 'en',
    title: 'Bespoke Ring',
    sketchId: 'SKT-TEST0002',
    assetId: '44444444-4444-4444-8444-444444444444',
  });
  assert.ok(emailEn.html.includes('action=cad') && emailEn.text.includes('action=cad'));
});

test('pre-draw checklist sits above clearly badged studio sample and guest CTA prompts sign-in', () => {
  const studioSrc = readFileSync(new URL('../components/StudioWorkspace.tsx', import.meta.url), 'utf8');
  const preDrawIdx = studioSrc.indexOf('<StudioPreDrawCard');
  const sampleBadgeIdx = studioSrc.indexOf('參考樣本 · 非您的專屬手繪稿');
  assert.ok(preDrawIdx > 0 && sampleBadgeIdx > preDrawIdx, 'StudioPreDrawCard must render before the static studio sample card');
  assert.ok(studioSrc.includes('Studio Sample · Not Your Sketch'));
  assert.ok(studioSrc.includes('✓ 您的專屬手繪稿'));
  assert.ok(studioSrc.includes('專屬測試帳號（不限次）'));
  for (const word of ['参考样本', '专属', '测试账号', '确认', '免费']) {
    assert.equal(studioSrc.includes(word), false, `Found Simplified-only token "${word}" in StudioWorkspace.tsx`);
  }

  const cardSrc = readFileSync(new URL('../components/StudioPreDrawCard.tsx', import.meta.url), 'utf8');
  assert.ok(cardSrc.includes('確認要素，登入後免費繪製手繪稿'));
  assert.ok(cardSrc.includes('Confirm & Sign In to Draw Free Sketch'));
});

test('all remaining public pages share unified NOVORA atelier styling and localized links', () => {
  const proCadSrc = readFileSync(new URL('../app/design/pro-cad/page.tsx', import.meta.url), 'utf8');
  assert.ok(proCadSrc.includes('pro-cad.module.css') && proCadSrc.includes('data-locale={locale}'));
  assert.ok(proCadSrc.includes('getStudioPricing(') && proCadSrc.includes('pricing.cadPrice') && proCadSrc.includes("localizePath('/studio', locale)"));
  for (const word of ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载']) {
    assert.equal(proCadSrc.includes(word), false, `Found Simplified-only token "${word}" in app/design/pro-cad/page.tsx`);
  }

  const ordersSrc = readFileSync(new URL('../components/MemberOrders.tsx', import.meta.url), 'utf8');
  assert.ok(ordersSrc.includes('localizePath("/terms", locale)'));
});

test('industry rules forbid 10K/9K gold and strictly separate paper letterhead from client metal engraving', () => {
  // 1) 10K / 9K disallowed in design-spec and guardrails
  assert.equal(detectDisallowedLowKarat('我想做 10K 黃金戒指'), '10K');
  assert.equal(detectDisallowedLowKarat('9k rose gold pendant'), '9K');
  assert.equal(detectMetalPurityFromText('10K yellow gold ring'), null);
  assert.equal(detectMetalPurityFromText('9K gold band'), null);
  assert.equal(detectMetalPurityFromText('14K yellow gold ring'), '14K');

  const lowKaratBrief = {
    title: '10K 黃金素圈戒指',
    category: 'ring',
    vibe: 'minimal',
    tone: 'warm_gold',
    storySummary: '想要一枚 10K 黃金簡約戒指',
    visualElements: '10K 黃金極簡戒圈',
    conversationText: '想要一枚 10K 黃金簡約戒指',
    visualPromptEn: 'Minimal 10K yellow gold band ring.',
    sketchCallouts: ['10K 黃金戒圈', '柔和拋光'],
  };
  const lowKaratBp = compileSketchBlueprint({ locale: 'zh-TW', brief: lowKaratBrief });
  assert.equal(lowKaratBp.lockedKaratToken, null);
  assert.equal(lowKaratBp.disallowedLowKaratRequested, '10K');
  assert.equal(lowKaratBp.localizedCallouts.some((c) => /10K|9K/i.test(c)), false);
  const lowKaratCardText = JSON.stringify(lowKaratBp.localizedDetailCard);
  assert.ok(lowKaratCardText.includes('不製作 10K/9K') && lowKaratCardText.includes('14K/18K'));
  const lowKaratPrompt = buildGuardedSketchPrompt({ locale: 'zh-TW', brief: lowKaratBrief, isRefinement: false, blueprint: lowKaratBp });
  assert.ok(lowKaratPrompt.includes('forbids 9K/10K gold'));
  assert.equal(auditPromptSelfConsistency(lowKaratPrompt, lowKaratBp).ok, true);

  // 2) Client custom engraving ONLY: MUST NOT stamp NOVORA onto jewelry metal, while keeping paper letterhead separate
  const customEngraveBrief = {
    title: '14K 黃金訂製戒指',
    category: 'ring',
    vibe: 'minimal',
    tone: 'warm_gold',
    storySummary: '14K 黃金戒指 內圈刻字「L&M」',
    visualElements: '14K 黃金戒圈，內圈刻字',
    conversationText: '14K 黃金戒指 內圈刻字「L&M」',
    visualPromptEn: '14K yellow gold band with inner custom engraving "L&M". Include NOVORA brand hallmark.',
    sketchCallouts: ['14K 黃金戒圈', '背面刻 NOVORA 字印'],
  };
  const customBp = compileSketchBlueprint({ locale: 'zh-TW', brief: customEngraveBrief });
  assert.equal(customBp.flags.hasHallmarkOrLogo, true);
  assert.equal(customBp.flags.wantsBrandHallmarkOnMetal, false);
  assert.equal(customBp.flags.hasCustomMetalEngraving, true);
  assert.equal(customBp.requestedEngravingText, 'L&M');
  assert.equal(customBp.localizedCallouts.some((c) => /NOVORA/i.test(c)), false);
  assert.ok(customBp.localizedCallouts.some((c) => c.includes('L&M')));
  const customPrompt = buildGuardedSketchPrompt({ locale: 'zh-TW', brief: customEngraveBrief, isRefinement: false, blueprint: customBp });
  assert.ok(customPrompt.includes('CUSTOM CLIENT ENGRAVING ONLY (NO BRAND LOGO ON METAL)'));
  assert.ok(customPrompt.includes('TWO-LAYER BRANDING SEPARATION'));
  assert.ok(customPrompt.includes('PAPER MARGIN FOR STUDIO LETTERHEAD'));
  assert.equal(customPrompt.includes('Include NOVORA brand hallmark'), false);
  assert.equal(auditPromptSelfConsistency(customPrompt, customBp).ok, true);

  // 3) Explicit brand hallmark request sets wantsBrandHallmarkOnMetal=true
  const brandBrief = {
    title: '14K 網球手鍊',
    category: 'bracelet',
    vibe: 'minimal',
    tone: 'warm_gold',
    storySummary: '14K 黃金網球手鍊 隱藏式扣頭 背面字印 刻網站logo',
    visualElements: '14K 黃金網球手鍊，背面佩戴面刻網站logo字印',
    conversationText: '14K 黃金網球手鍊 隱藏式扣頭 背面字印 刻網站logo',
  };
  const brandBp = compileSketchBlueprint({ locale: 'zh-TW', brief: brandBrief });
  assert.equal(brandBp.flags.wantsBrandHallmarkOnMetal, true);
  assert.equal(brandBp.flags.hasDualSideDetails, true);
  assert.ok(brandBp.localizedCallouts.some((c) => c.includes('NOVORA')));

  // 4) Unengraved piece explicitly notes top-left letterhead is stationery only
  const plainBrief = {
    title: '18K 白金素圈戒指',
    category: 'ring',
    vibe: 'minimal',
    tone: 'cool_white',
    storySummary: '18K 白金素圈戒指',
    visualElements: '18K 白金素圈戒指',
    conversationText: '18K 白金素圈戒指',
  };
  const plainBp = compileSketchBlueprint({ locale: 'zh-TW', brief: plainBrief });
  assert.equal(plainBp.flags.hasHallmarkOrLogo, false);
  assert.ok(JSON.stringify(plainBp.localizedDetailCard).includes('圖紙左上角僅為工作室抬頭標誌，非實物刻字'));

  // 5) Chat & QA prompts enforce 10K/9K policy and branding separation
  const chatSrc = readFileSync(new URL('../app/api/studio-chat/route.ts', import.meta.url), 'utf8');
  assert.ok(chatSrc.includes('FINE-JEWELRY KARAT POLICY') && chatSrc.includes('NEVER 9K or 10K gold'));
  const qaSrc = readFileSync(new URL('../lib/studio/sketch-qa.ts', import.meta.url), 'utf8');
  assert.ok(qaSrc.includes('disallowed low-karat gold ("10K" or "9K")'));
  assert.ok(qaSrc.includes('IMPORTANT BRANDING SEPARATION'));
});
