import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const { evaluateSketchReleaseGate } = await import('../lib/studio/sketch-qa.ts');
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
  const gateIdx = routeSrc.indexOf('evaluateSketchReleaseGate(');
  const stampIdx = routeSrc.indexOf('stampNovoraLetterheadOnSketch(');
  const saveIdx = routeSrc.indexOf('saveStudioAssetBytes(');
  const recordIdx = routeSrc.indexOf('recordStudioSketch(');
  const emailIdx = routeSrc.indexOf('sendStudioSketchBackupEmail(');
  assert.ok(gateIdx > 0);
  assert.ok(gateIdx < stampIdx && stampIdx < saveIdx && saveIdx < recordIdx && recordIdx < emailIdx);
  assert.ok(routeSrc.includes("code: 'SKETCH_QA_REJECTED'") && routeSrc.includes('status: 422'));
  assert.ok(routeSrc.includes('await finalizeStudioAllowance(member, reservation, false);'));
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

test('finalized commercial baseline matches across home, terms, and membership pages', () => {
  const home = readFileSync(new URL('../components/NovoraHome.tsx', import.meta.url), 'utf8');
  const terms = readFileSync(new URL('../app/terms/page.tsx', import.meta.url), 'utf8');
  const membership = readFileSync(new URL('../app/membership/page.tsx', import.meta.url), 'utf8');

  assert.ok(home.includes('$39 USD') && home.includes('7 天內享最多 3 份免費'));
  assert.ok(terms.includes('$39 USD') && terms.includes('NT$130') && terms.includes('NT$390') && terms.includes('NT$650'));
  assert.ok(membership.includes('$39 USD') && membership.includes('NT$130') && membership.includes('NT$390') && membership.includes('NT$650') && membership.includes('7 天內享最多 3 份免費'));
});
