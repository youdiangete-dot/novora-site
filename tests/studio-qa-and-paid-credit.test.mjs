import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const { evaluateSketchReleaseGate, parseVisionQaJson } = await import('../lib/studio/sketch-qa.ts');
const { getStudioPricing } = await import('../lib/studio/pricing.ts');
const { stampNovoraLetterheadOnSketch } = await import('../lib/studio/brand-stamp.ts');
const {
  createStudioPaidCreditManager,
  isStudioPaidCreditConsumeEnabled,
  resolveStudioPaidCreditEnvironment,
} = await import('../lib/studio/paid-credit.ts');

function createInMemoryPaidLedger(initialOrders) {
  const orders = initialOrders.map((o) => ({ ...o }));
  const attempts = new Map();
  return {
    attempts,
    driver: {
      async listGrantedOrders(memberId, environment) {
        return orders
          .filter((o) => o.memberId === memberId && o.environment === environment && o.granted && o.units > 0)
          .map((o) => ({ orderId: o.orderId, units: o.units }));
      },
      async listActiveOrderIds(orderIds) {
        const set = new Set();
        for (const a of attempts.values()) {
          if (orderIds.includes(a.orderId) && (a.state === 'reserved' || a.state === 'used')) {
            set.add(a.orderId);
          }
        }
        return set;
      },
      async tryInsertReservedAttempt({ attemptId, orderId }) {
        // Mirror Postgres partial unique index novora_credit_attempt_active_order
        for (const a of attempts.values()) {
          if (a.orderId === orderId && (a.state === 'reserved' || a.state === 'used')) {
            return 'conflict';
          }
        }
        attempts.set(attemptId, { attemptId, orderId, state: 'reserved' });
        return 'reserved';
      },
      async settleAttempt({ attemptId, state }) {
        const row = attempts.get(attemptId);
        if (!row || row.state !== 'reserved') return false;
        row.state = state;
        return true;
      },
    },
  };
}

test('hard fail-closed Vision QA release gate rejects defective and unaudited sketches before save/email', () => {
  const rejectedCritical = evaluateSketchReleaseGate({
    audited: true,
    passed: false,
    defects: [
      {
        code: 'WRONG_PIECE_TYPE_OR_MIXED_JEWELRY',
        severity: 'critical',
        summary: 'Drew pendant instead of ring',
        fixInstruction: 'Draw ring only',
      },
    ],
    durationMs: 900,
  });
  assert.deepEqual(rejectedCritical, {
    allowRelease: false,
    reason: 'critical_defects',
    defectSummaries: ['Drew pendant instead of ring'],
  });

  const rejectedFailed = evaluateSketchReleaseGate({
    audited: true,
    passed: false,
    defects: [],
    durationMs: 700,
  });
  assert.equal(rejectedFailed.allowRelease, false);
  assert.equal(rejectedFailed.reason, 'qa_failed');

  const rejectedTimeout = evaluateSketchReleaseGate({
    audited: false,
    passed: false,
    defects: [],
    durationMs: 20000,
    skipReason: 'qa_error',
  });
  assert.equal(rejectedTimeout.allowRelease, false);
  assert.equal(rejectedTimeout.reason, 'qa_unavailable');

  const allowedVerified = evaluateSketchReleaseGate({
    audited: true,
    passed: true,
    defects: [],
    durationMs: 850,
  });
  assert.deepEqual(allowedVerified, { allowRelease: true, qaVerified: true });

  const allowedDisabled = evaluateSketchReleaseGate({
    audited: false,
    passed: true,
    defects: [],
    durationMs: 0,
    skipReason: 'disabled_by_env',
  });
  assert.deepEqual(allowedDisabled, { allowRelease: true, qaVerified: false });

  // Source-order invariant: release gate runs strictly BEFORE stamp, storage upload, DB insert, and email backup.
  const routeSrc = readFileSync(new URL('../app/api/studio-sketch/route.ts', import.meta.url), 'utf8');
  assert.ok(routeSrc.includes('runGuardedSketchGeneration('));
  const pipeSrc = readFileSync(new URL('../lib/studio/sketch-pipeline.ts', import.meta.url), 'utf8');
  const gateIdx = pipeSrc.indexOf('evaluateSketchReleaseGate(');
  const stampIdx = pipeSrc.indexOf('stampNovoraLetterheadOnSketch(');
  const saveIdx = pipeSrc.indexOf('saveStudioAssetBytes(');
  const recordIdx = pipeSrc.indexOf('recordStudioSketch(');
  const emailIdx = pipeSrc.indexOf('sendStudioSketchBackupEmail(');
  assert.ok(gateIdx > 0);
  assert.ok(gateIdx < stampIdx && stampIdx < saveIdx && saveIdx < recordIdx && recordIdx < emailIdx);
  assert.ok(pipeSrc.includes("code: 'SKETCH_QA_REJECTED'") && pipeSrc.includes('status: 422'));
  assert.ok(pipeSrc.includes('await finalizeStudioAllowance(member, reservation, false);'));
});

test('NewebPay paid credit lifecycle: zero double-spend, QA-failure refund, and multi-order settlement', async () => {
  let seq = 0;
  const ledger = createInMemoryPaidLedger([
    { memberId: 'm-1', orderId: 'order-1', environment: 'production', granted: true, units: 1 },
    { memberId: 'm-1', orderId: 'order-2', environment: 'production', granted: true, units: 1 },
    { memberId: 'm-1', orderId: 'order-unpaid', environment: 'production', granted: false, units: 1 },
    { memberId: 'm-1', orderId: 'order-sandbox', environment: 'sandbox', granted: true, units: 1 },
  ]);
  const manager = createStudioPaidCreditManager(ledger.driver, () => `att-${++seq}`);

  // Only granted production orders count (2 available, not unpaid or sandbox).
  assert.equal(await manager.countAvailableCredits('m-1', 'production'), 2);

  // Reserve order-1
  const r1 = await manager.reserveOneCredit('m-1', 'production');
  assert.deepEqual(r1, { orderId: 'order-1', attemptId: 'att-1' });
  assert.equal(await manager.countAvailableCredits('m-1', 'production'), 1);

  // Simulated QA failure refunds order-1 cleanly
  assert.equal(await manager.settleCredit('att-1', false), 'returned');
  assert.equal(await manager.countAvailableCredits('m-1', 'production'), 2);

  // Idempotent duplicate settle does nothing
  assert.equal(await manager.settleCredit('att-1', true), 'noop');

  // Re-reserve succeeds with a new attemptId
  const r1Retry = await manager.reserveOneCredit('m-1', 'production');
  assert.deepEqual(r1Retry, { orderId: 'order-1', attemptId: 'att-2' });
  assert.equal(await manager.settleCredit('att-2', true), 'used');
  assert.equal(await manager.countAvailableCredits('m-1', 'production'), 1);

  // Reserve order-2 and settle as used -> 0 left
  const r2 = await manager.reserveOneCredit('m-1', 'production');
  assert.deepEqual(r2, { orderId: 'order-2', attemptId: 'att-3' });
  assert.equal(await manager.settleCredit('att-3', true), 'used');
  assert.equal(await manager.countAvailableCredits('m-1', 'production'), 0);
  assert.equal(await manager.reserveOneCredit('m-1', 'production'), null);

  // Direct conflict barrier test on single-order ledger
  const single = createInMemoryPaidLedger([
    { memberId: 'm-2', orderId: 'solo', environment: 'production', granted: true, units: 1 },
  ]);
  const c1 = await single.driver.tryInsertReservedAttempt({ attemptId: 'a1', orderId: 'solo' });
  const c2 = await single.driver.tryInsertReservedAttempt({ attemptId: 'a2', orderId: 'solo' });
  assert.equal(c1, 'reserved');
  assert.equal(c2, 'conflict');

  // Environment gates remain fail-closed on production until explicitly opened
  assert.equal(isStudioPaidCreditConsumeEnabled({ VERCEL_ENV: 'production' }), false);
  assert.equal(
    isStudioPaidCreditConsumeEnabled({
      VERCEL_ENV: 'production',
      NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED: 'true',
    }),
    false,
  );
  assert.equal(
    isStudioPaidCreditConsumeEnabled({
      VERCEL_ENV: 'production',
      NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED: 'true',
      NOVORA_FORMAL_PAID_CONSUME_ENABLED: 'true',
    }),
    true,
  );
  assert.equal(resolveStudioPaidCreditEnvironment({ VERCEL_ENV: 'production' }), 'production');
  assert.equal(resolveStudioPaidCreditEnvironment({ VERCEL_ENV: 'preview' }), 'sandbox');
});

test('finalized Option B dual-market pricing matches across home, terms, membership, and pro-cad with zero currency mixing', () => {
  const en = getStudioPricing('en');
  const tw = getStudioPricing('zh-TW');

  assert.equal(en.currencyCode, 'USD');
  assert.deepEqual(en.packs.map((p) => p.price), ['US$2.99', 'US$6.99', 'US$9.99']);
  assert.equal(en.cadPrice, 'US$39.90');
  assert.ok(!en.packsInline.includes('NT$') && !en.cadPrice.includes('NT$'));

  assert.equal(tw.currencyCode, 'TWD');
  assert.deepEqual(tw.packs.map((p) => p.price), ['NT$99', 'NT$229', 'NT$329']);
  assert.equal(tw.cadPrice, 'NT$1,299');
  assert.ok(!tw.packsInline.includes('US$') && !tw.cadPrice.includes('US$'));

  for (const rel of [
    '../components/NovoraHome.tsx',
    '../app/terms/page.tsx',
    '../app/membership/page.tsx',
    '../app/design/pro-cad/page.tsx',
    '../components/DesignAllowanceCard.tsx',
    '../lib/studio/i18n.ts',
    '../lib/studio/sketch-backup-email.ts',
  ]) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(src.includes('getStudioPricing('), `${rel} should read from getStudioPricing`);
    assert.ok(!src.includes('NT$130') && !src.includes('$39 USD'), `${rel} should not contain legacy hardcoded mixed prices`);
  }
});

test('production Vision QA gate stays fail-closed even when disabled/fail-open flags are set', () => {
  const prodDisabled = evaluateSketchReleaseGate(
    { audited: false, passed: true, defects: [], durationMs: 0, skipReason: 'disabled_by_env' },
    { isProduction: true, failOpenWhenUnaudited: true },
  );
  assert.deepEqual(prodDisabled, { allowRelease: false, reason: 'qa_unavailable', defectSummaries: [] });

  const prodError = evaluateSketchReleaseGate(
    { audited: false, passed: false, defects: [], durationMs: 1200, skipReason: 'qa_error' },
    { isProduction: true, failOpenWhenUnaudited: true },
  );
  assert.deepEqual(prodError, { allowRelease: false, reason: 'qa_unavailable', defectSummaries: [] });

  const parsedNewDefects = parseVisionQaJson(
    JSON.stringify({
      passed: false,
      defects: [
        {
          code: 'MULTIVIEW_CONTRADICTION',
          severity: 'critical',
          summary: 'Side view stone shape disagrees with hero view',
          fixInstruction: 'Align side profile with hero oval center stone',
        },
        {
          code: 'BROKEN_STRUCTURE_OR_CLASP',
          severity: 'critical',
          summary: 'Floating clasp disconnected from loop',
          fixInstruction: 'Attach clasp seamlessly to bracelet ends',
        },
      ],
    }),
  );
  assert.ok(parsedNewDefects && parsedNewDefects.defects.length === 2);
});

test('brand stamp rejects corrupt sketch buffers and sketch/inquiry routes enforce strict failure invariants', async () => {
  await assert.rejects(() => stampNovoraLetterheadOnSketch(Buffer.alloc(0)), /empty/i);
  await assert.rejects(() => stampNovoraLetterheadOnSketch(Buffer.from('not-a-valid-png')));

  const pipeSrc = readFileSync(new URL('../lib/studio/sketch-pipeline.ts', import.meta.url), 'utf8');
  assert.ok(!pipeSrc.includes('return callOpenAiImage({ ...input, editBlob: null })'));
  assert.ok(pipeSrc.includes('deleteStudioSketchBestEffort(recordedSketchId)'));
  assert.ok(pipeSrc.includes("isProduction: process.env.NODE_ENV === 'production'"));
  const settleIdx = pipeSrc.indexOf('await finalizeStudioAllowance(member, reservation, true);');
  const emailTryIdx = pipeSrc.indexOf('sendStudioSketchBackupEmail(');
  assert.ok(settleIdx > 0 && settleIdx < emailTryIdx);

  const inquiryRoute = readFileSync(new URL('../app/api/studio-inquiry/route.ts', import.meta.url), 'utf8');
  assert.ok(inquiryRoute.includes('const { inquiry, persisted } = await recordStudioInquiry('));
  assert.ok(inquiryRoute.includes("code: 'INQUIRY_UNAVAILABLE'"));
});
