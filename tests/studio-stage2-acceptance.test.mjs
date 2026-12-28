import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, next) {
    if (
      specifier === '../server/supabase' ||
      specifier === './server-store' ||
      specifier === 'server-only'
    ) {
      return { url: `data:text/javascript,//stub:${encodeURIComponent(specifier)}`, shortCircuit: true };
    }
    if (
      (specifier === './pricing' ||
        specifier === './style-archetypes' ||
        specifier === './pack-store' ||
        specifier === './paid-credit') &&
      context.parentURL?.includes('/lib/studio/')
    ) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith('data:text/javascript,//stub:')) {
      const key = decodeURIComponent(url.slice('data:text/javascript,//stub:'.length));
      if (key === '../server/supabase') {
        return {
          format: 'module',
          source: 'export function createSupabaseAdminClientOrNull() { return null; }',
          shortCircuit: true,
        };
      }
      if (key === './server-store') {
        return {
          format: 'module',
          source: `
            export async function finalizeStudioAllowance() {}
            export async function findStudioSketchByAsset() { return null; }
            export async function readStudioMemberTrialStatus() { return null; }
            export async function readStudioMemberPaidCredits() { return { available: 0, usable: false }; }
            export async function reconcileOrphanStudioReservations() { return { returnedPackUsages: 0, returnedDailyFree: 0, returnedPaidCredits: 0, repairedRefinementRoots: 0, total: 0 }; }
          `,
          shortCircuit: true,
        };
      }
      return { format: 'module', source: 'export default {};', shortCircuit: true };
    }
    return next(url, context);
  },
});

const { findStudioPackSku, isStudioPackCheckoutEnabled, isStudioPackMemberAllowed } = await import('../lib/studio/pack-catalog.ts');
const { createNewebPayPackAdapter, readNewebPayPackSettings } = await import('../lib/studio/newebpay-pack.ts');
const { createInMemoryStudioPackLedger } = await import('../lib/studio/pack-store.ts');
const {
  computeAuthoritativeFreeRefinementsUsed,
  createInMemorySketchJobStore,
  reconcileOrphanedReservedIds,
} = await import('../lib/studio/sketch-jobs.ts');

const TEST_KEY = '12345678901234567890123456789012'; // 32 ASCII bytes
const TEST_IV = '1234567890123456'; // 16 ASCII bytes
const TEST_MERCHANT = 'MS999999999';

function buildSignedNewebPayNotice({
  merchantId = TEST_MERCHANT,
  merchantOrderNo,
  amt,
  tradeNo = '2612250000012345',
  status = 'SUCCESS',
  respondCode = '00',
  paymentType = 'CREDIT',
  key = TEST_KEY,
  iv = TEST_IV,
}) {
  const payload = JSON.stringify({
    Status: status,
    Message: status === 'SUCCESS' ? '授權成功' : '授權失敗',
    Result: {
      MerchantID: merchantId,
      Amt: amt,
      TradeNo: tradeNo,
      MerchantOrderNo: merchantOrderNo,
      PaymentType: paymentType,
      RespondCode: respondCode,
      PaymentMethod: 'CREDIT',
    },
  });
  const cipher = createCipheriv('aes-256-cbc', Buffer.from(key), Buffer.from(iv));
  const tradeInfo = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]).toString('hex');
  const tradeSha = createHash('sha256')
    .update(`HashKey=${key}&${tradeInfo}&HashIV=${iv}`, 'utf8')
    .digest('hex')
    .toUpperCase();
  return new TextEncoder().encode(
    new URLSearchParams({
      Status: status,
      MerchantID: merchantId,
      Version: '2.3',
      EncryptType: '0',
      TradeInfo: tradeInfo,
      TradeSha: tradeSha,
    }).toString(),
  );
}

test('Scenario 1 (Normal): multi-SKU NewebPay round-trip, repeat purchase, unit-by-unit deduction, and async job lifecycle', async () => {
  const adapter = createNewebPayPackAdapter({
    merchantId: TEST_MERCHANT,
    hashKey: TEST_KEY,
    hashIv: TEST_IV,
    shopOrigin: 'https://www.novora.design',
    callbackOrigin: 'https://www.novora.design',
  });

  // Check Option B TWD SKUs encrypt and verify cleanly across NT$99 / NT$229 / NT$329.
  for (const skuId of ['studio-pack-1-twd', 'studio-pack-3-twd', 'studio-pack-5-twd']) {
    const sku = findStudioPackSku(skuId);
    assert.ok(sku && sku.currency === 'TWD' && sku.amountTwd);
    const orderId = randomUUID();
    const ref = `NP${randomUUID().replace(/-/g, '').slice(0, 18).toUpperCase()}`;
    const post = adapter.createHostedPost({
      orderId,
      providerRef: ref,
      amountTwd: sku.amountTwd,
      itemDesc: sku.itemDesc,
      locale: 'zh-TW',
      now: 1798200000000,
    });
    assert.equal(post.action, 'https://core.newebpay.com/MPG/mpg_gateway');
    assert.equal(post.fields.MerchantID, TEST_MERCHANT);
    assert.equal(post.fields.Version, '2.3');

    const notice = adapter.readNotice(
      buildSignedNewebPayNotice({ merchantOrderNo: ref, amt: sku.amountTwd, tradeNo: `TX${sku.amountTwd}999` }),
    );
    assert.deepEqual(notice, {
      state: 'paid',
      merchantId: TEST_MERCHANT,
      providerRef: ref,
      transactionId: `TX${sku.amountTwd}999`,
      amountTwd: sku.amountTwd,
      currency: 'TWD',
    });
  }

  // Repeat purchase by the SAME member: 3-pack (NT$229) + 1-pack (NT$99) = 4 total units.
  const ledger = createInMemoryStudioPackLedger();
  const memberA = randomUUID();
  const o3 = ledger.createPendingOrder({
    memberId: memberA,
    provider: 'newebpay',
    environment: 'production',
    sku: 'studio-pack-3-twd',
    currency: 'TWD',
    amountMinor: 22900,
    unitsGranted: 3,
    locale: 'zh-TW',
  });
  const o1 = ledger.createPendingOrder({
    memberId: memberA,
    provider: 'newebpay',
    environment: 'production',
    sku: 'studio-pack-1-twd',
    currency: 'TWD',
    amountMinor: 9900,
    unitsGranted: 1,
    locale: 'zh-TW',
  });

  assert.equal(
    ledger.settlePayment({
      merchantOrderRef: o3.merchantOrderRef,
      provider: 'newebpay',
      environment: 'production',
      transactionId: 'TX-ORDER-3',
      amountMinor: 22900,
      currency: 'TWD',
    }),
    'credited',
  );
  assert.equal(
    ledger.settlePayment({
      merchantOrderRef: o1.merchantOrderRef,
      provider: 'newebpay',
      environment: 'production',
      transactionId: 'TX-ORDER-1',
      amountMinor: 9900,
      currency: 'TWD',
    }),
    'credited',
  );
  assert.equal(ledger.countAvailableUnits(memberA, 'production'), 4);

  // Unit-by-unit deduction: 4 -> 3 -> 2 -> 1 -> 0 -> null
  for (let remaining = 3; remaining >= 0; remaining -= 1) {
    const reserved = ledger.reserveUnit(memberA, 'production');
    assert.ok(reserved);
    assert.equal(ledger.countAvailableUnits(memberA, 'production'), remaining);
    assert.equal(ledger.settleUnit(reserved.usageId, 'used'), true);
  }
  assert.equal(ledger.reserveUnit(memberA, 'production'), null);
  assert.equal(ledger.countAvailableUnits(memberA, 'production'), 0);

  // Async job lifecycle progression.
  let clock = 1000;
  const jobs = createInMemorySketchJobStore({ now: () => clock });
  const { job, reused } = jobs.createOrReuse({
    memberId: memberA,
    idempotencyKey: 'draw-req-001',
    locale: 'zh-TW',
    reservation: { kind: 'daily_free', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, attemptId: 'a1', usedFreeToday: true },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Test Ring', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  });
  assert.equal(reused, false);
  assert.equal(job.status, 'queued');
  jobs.setStage(job.jobId, 'generating', 1);
  jobs.setStage(job.jobId, 'qa', 2);
  jobs.setStage(job.jobId, 'stamping', 3);
  jobs.complete(job.jobId, { sketchId: 'SKT-1', rootSketchId: 'SKT-1', assetId: randomUUID(), assetUrl: '/api/studio-assets/1' });
  const done = await jobs.getForMember(memberA, job.jobId);
  assert.equal(done.status, 'completed');
  assert.equal(done.result.sketchId, 'SKT-1');
});

test('Scenario 2 (Failure recovery & idempotency): tamper reject, duplicate notify, double refund guard, stale timeout, duplicate submit', async () => {
  const adapter = createNewebPayPackAdapter({
    merchantId: TEST_MERCHANT,
    hashKey: TEST_KEY,
    hashIv: TEST_IV,
    shopOrigin: 'https://www.novora.design',
    callbackOrigin: 'https://www.novora.design',
  });
  const tampered = buildSignedNewebPayNotice({ merchantOrderNo: 'NP123', amt: 229 }).slice();
  // Flip a byte inside TradeInfo/TradeSha
  tampered[tampered.length - 1] = tampered[tampered.length - 1] ^ 1;
  assert.equal(adapter.readNotice(tampered), null);

  const ledger = createInMemoryStudioPackLedger();
  const member = randomUUID();
  const order = ledger.createPendingOrder({
    memberId: member,
    provider: 'newebpay',
    environment: 'production',
    sku: 'studio-pack-3-twd',
    currency: 'TWD',
    amountMinor: 22900,
    unitsGranted: 3,
    locale: 'zh-TW',
  });

  // Wrong amount rejected
  assert.equal(
    ledger.settlePayment({
      merchantOrderRef: order.merchantOrderRef,
      provider: 'newebpay',
      environment: 'production',
      transactionId: 'TX-BAD-AMT',
      amountMinor: 9900,
      currency: 'TWD',
    }),
    'rejected',
  );
  assert.equal(ledger.countAvailableUnits(member, 'production'), 0);

  // Valid settlement, then duplicate webhook returns 'duplicate', different tx returns 'conflict'
  assert.equal(
    ledger.settlePayment({
      merchantOrderRef: order.merchantOrderRef,
      provider: 'newebpay',
      environment: 'production',
      transactionId: 'TX-VALID-1',
      amountMinor: 22900,
      currency: 'TWD',
    }),
    'credited',
  );
  assert.equal(
    ledger.settlePayment({
      merchantOrderRef: order.merchantOrderRef,
      provider: 'newebpay',
      environment: 'production',
      transactionId: 'TX-VALID-1',
      amountMinor: 22900,
      currency: 'TWD',
    }),
    'duplicate',
  );
  assert.equal(
    ledger.settlePayment({
      merchantOrderRef: order.merchantOrderRef,
      provider: 'newebpay',
      environment: 'production',
      transactionId: 'TX-OTHER-2',
      amountMinor: 22900,
      currency: 'TWD',
    }),
    'conflict',
  );

  // Reserve 1 unit, fail, refund, then verify double refund is strictly idempotent.
  const reserved = ledger.reserveUnit(member, 'production');
  assert.equal(ledger.countAvailableUnits(member, 'production'), 2);
  assert.equal(ledger.settleUnit(reserved.usageId, 'returned'), true);
  assert.equal(ledger.countAvailableUnits(member, 'production'), 3);
  assert.equal(ledger.settleUnit(reserved.usageId, 'returned'), false);
  assert.equal(ledger.countAvailableUnits(member, 'production'), 3);

  // Stale job auto-recovery refunds strictly ONCE + duplicate submit reuses same job.
  let clock = 1_000_000;
  let refundCount = 0;
  const jobs = createInMemorySketchJobStore({
    now: () => clock,
    onRefund: () => { refundCount += 1; },
  });
  const first = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'idem-same-click',
    locale: 'zh-TW',
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: order.orderId, usageId: 'u1', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Test', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  });
  const dup = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'idem-same-click',
    locale: 'zh-TW',
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: order.orderId, usageId: 'u2', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Test', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  });
  assert.equal(dup.reused, true);
  assert.equal(dup.job.jobId, first.job.jobId);

  // Advance clock past 210s stale timeout
  clock += 220_000;
  const recovered = await jobs.getForMember(member, first.job.jobId);
  assert.equal(recovered.status, 'failed');
  assert.equal(recovered.errorCode, 'JOB_TIMEOUT');
  assert.equal(recovered.refunded, true);
  assert.equal(refundCount, 1);

  // Polling again must NOT trigger a second refund.
  await jobs.getForMember(member, first.job.jobId);
  assert.equal(refundCount, 1);
});

test('Scenario 3 (Cross-account isolation & concurrency): no cross-member read, no over-deduct, USD separated from TWD NewebPay', async () => {
  const memberA = randomUUID();
  const memberB = randomUUID();
  const ledger = createInMemoryStudioPackLedger();
  const orderA = ledger.createPendingOrder({
    memberId: memberA,
    provider: 'newebpay',
    environment: 'production',
    sku: 'studio-pack-1-twd',
    currency: 'TWD',
    amountMinor: 9900,
    unitsGranted: 1,
    locale: 'zh-TW',
  });
  ledger.settlePayment({
    merchantOrderRef: orderA.merchantOrderRef,
    provider: 'newebpay',
    environment: 'production',
    transactionId: 'TX-ISO-1',
    amountMinor: 9900,
    currency: 'TWD',
  });

  // Member B cannot inspect Member A's order or reserve Member A's unit.
  assert.equal(ledger.getOrderForMember(memberB, orderA.orderId), null);
  assert.equal(ledger.reserveUnit(memberB, 'production'), null);

  // Concurrent reservation race on 1-unit order: strictly 1 succeeds, 4 return null.
  const results = await Promise.all(
    Array.from({ length: 5 }, () => Promise.resolve(ledger.reserveUnit(memberA, 'production'))),
  );
  const winners = results.filter(Boolean);
  assert.equal(winners.length, 1);
  assert.equal(ledger.countAvailableUnits(memberA, 'production'), 0);

  // Member B cannot read Member A's async sketch job.
  const jobs = createInMemorySketchJobStore();
  const jobA = jobs.createOrReuse({
    memberId: memberA,
    idempotencyKey: 'job-iso-a',
    locale: 'en',
    reservation: { kind: 'daily_free', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, attemptId: 'a', usedFreeToday: true },
    requestPayload: { locale: 'en', brief: { title: 'A', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;
  assert.equal(await jobs.getForMember(memberB, jobA.jobId), null);
  assert.ok(await jobs.getForMember(memberA, jobA.jobId));

  // Allowlist helper & USD checkout separation guard.
  assert.equal(isStudioPackMemberAllowed('tester@example.com', { NOVORA_STUDIO_PACK_ALLOWLIST_EMAILS: 'vip@example.com, tester@example.com' }), true);
  assert.equal(isStudioPackMemberAllowed('other@example.com', { NOVORA_STUDIO_PACK_ALLOWLIST_EMAILS: 'vip@example.com' }), false);

  const checkoutSrc = readFileSync(new URL('../app/api/studio-packs/checkout/route.ts', import.meta.url), 'utf8');
  assert.ok(checkoutSrc.includes("if (pack.currency === 'USD')") && checkoutSrc.includes('USD_CHECKOUT_COMING_SOON'));

  const sqlSrc = readFileSync(new URL('../supabase/migrations/20261225000002_studio_stage2_jobs_and_credits.sql', import.meta.url), 'utf8');
  assert.ok(sqlSrc.includes('drop index if exists public.novora_credit_attempt_active_order;'));
  assert.ok(sqlSrc.includes('novora_studio_pack_orders') && sqlSrc.includes('novora_studio_sketch_jobs'));
});

test('GPT audit fixes: persistent studio pack orders in MemberOrders and abandoned-job server-wide refund sweeper', async () => {
  let clock = 5_000_000;
  const refundedIds = [];
  const jobs = createInMemorySketchJobStore({
    now: () => clock,
    onRefund: (job) => { refundedIds.push(job.jobId); },
  });
  const m1 = randomUUID();
  const m2 = randomUUID();
  const j1 = jobs.createOrReuse({
    memberId: m1,
    idempotencyKey: 'abandoned-m1',
    locale: 'zh-TW',
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: 'o1', usageId: 'u1', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Ring 1', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;
  const j2 = jobs.createOrReuse({
    memberId: m2,
    idempotencyKey: 'abandoned-m2',
    locale: 'en',
    reservation: { kind: 'daily_free', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, attemptId: 'a2', usedFreeToday: true },
    requestPayload: { locale: 'en', brief: { title: 'Ring 2', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;

  // Before timeout: sweeper refunds nothing.
  assert.deepEqual(await jobs.reconcileAllStale(), { scanned: 0, refunded: 0, recovered: 0 });

  // After crash/abandonment (>210s) with NEITHER member reopening the page: sweeper refunds BOTH strictly once.
  clock += 220_000;
  assert.deepEqual(await jobs.reconcileAllStale(), { scanned: 2, refunded: 2, recovered: 0 });
  assert.deepEqual(refundedIds.sort(), [j1.jobId, j2.jobId].sort());

  // Re-running sweeper is strictly idempotent (zero double refund).
  assert.deepEqual(await jobs.reconcileAllStale(), { scanned: 0, refunded: 0, recovered: 0 });
  assert.equal(refundedIds.length, 2);

  // Verify source invariants across orders API, MemberOrders UI, entry hooks, and daily Vercel Cron.
  const ordersApi = readFileSync(new URL('../app/api/membership/orders/route.ts', import.meta.url), 'utf8');
  assert.ok(ordersApi.includes('listMemberStudioPackOrders') && ordersApi.includes('unitsGranted') && ordersApi.includes('unitsRemaining'));
  assert.ok(!ordersApi.includes('g.units===1'));

  const ordersUi = readFileSync(new URL('../components/MemberOrders.tsx', import.meta.url), 'utf8');
  assert.ok(ordersUi.includes('unitsGranted') && ordersUi.includes('unitsRemaining') && ordersUi.includes('refunded'));

  for (const rel of [
    '../app/api/membership/route.ts',
    '../app/studio/page.tsx',
    '../app/api/studio-sketch/route.ts',
    '../app/api/studio-sketch/jobs/route.ts',
  ]) {
    const src = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.ok(src.includes('reconcileStaleStudioJobsForMember('), `${rel} must reconcile stale jobs before allowance checks/reservations`);
  }

  const cronRoute = readFileSync(new URL('../app/api/cron/reconcile-studio-jobs/route.ts', import.meta.url), 'utf8');
  assert.ok(cronRoute.includes('reconcileAllStaleStudioJobs') && cronRoute.includes('CRON_SECRET'));
  assert.ok(!cronRoute.includes('x-vercel-cron'));
  const vercelCfg = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(vercelCfg.crons) && vercelCfg.crons.some((c) => c.path === '/api/cron/reconcile-studio-jobs' && c.schedule === '0 4 * * *'));
});

test('Stage 2 final hardening: two-phase honest refund retry, saved-sketch crash recovery, retry idempotency, notify decouple', async () => {
  // 1) Two-phase honest refund: transient refund failure keeps refunded=false; next sweeper run completes refund once.
  let clock = 10_000;
  let shouldFailRefund = true;
  let successfulRefunds = 0;
  const savedSketches = new Map();
  const jobs = createInMemorySketchJobStore({
    now: () => clock,
    onRefund: () => {
      if (shouldFailRefund) throw new Error('transient DB refund failure');
      successfulRefunds += 1;
    },
    findSavedSketch: (memberId, assetId) => savedSketches.get(`${memberId}:${assetId}`) ?? null,
  });
  const member = randomUUID();
  const jFail = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'refund-retry-key',
    locale: 'zh-TW',
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: 'o1', usageId: 'u1', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Ring', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;

  const firstAttempt = await jobs.failAndRefundOnce(jFail.jobId, 'GEN_FAIL', 'failed');
  assert.equal(firstAttempt, false);
  const afterFail = jobs.jobs.get(jFail.jobId);
  assert.equal(afterFail.status, 'failed');
  assert.equal(afterFail.refunded, false);
  assert.equal(successfulRefunds, 0);

  // Refund DB recovers; sweeper retries and marks refunded=true exactly once.
  shouldFailRefund = false;
  assert.deepEqual(await jobs.reconcileAllStale(), { scanned: 1, refunded: 1, recovered: 0 });
  assert.equal(jobs.jobs.get(jFail.jobId).refunded, true);
  assert.equal(successfulRefunds, 1);
  assert.deepEqual(await jobs.reconcileAllStale(), { scanned: 0, refunded: 0, recovered: 0 });
  assert.equal(successfulRefunds, 1);

  // 2) Saved-sketch recovery: if image was saved before status update crashed, stale sweeper delivers sketch instead of failing!
  const assetId = randomUUID();
  const jRecover = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'recover-saved-key',
    locale: 'zh-TW',
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: 'o2', usageId: 'u2', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Saved Ring', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;
  jobs.setPreparedAssetId(jRecover.jobId, assetId);
  savedSketches.set(`${member}:${assetId}`, { sketchId: 'SKT-RECOVERED', rootSketchId: 'SKT-RECOVERED', assetId, assetUrl: `/api/studio-assets/${assetId}` });
  clock += 220_000;
  const recSweep = await jobs.reconcileAllStale();
  assert.deepEqual(recSweep, { scanned: 1, refunded: 0, recovered: 1 });
  const recoveredJob = jobs.jobs.get(jRecover.jobId);
  assert.equal(recoveredJob.status, 'completed');
  assert.equal(recoveredJob.result.sketchId, 'SKT-RECOVERED');

  // 3) NewebPay NotifyURL settings remain readable when new checkout switch is paused.
  const baseEnv = {
    NOVORA_STUDIO_PACK_CHECKOUT_ENABLED: 'false',
    NOVORA_MPG_MERCHANT: TEST_MERCHANT,
    NOVORA_MPG_HASHKEY: TEST_KEY,
    NOVORA_MPG_HASHIV: TEST_IV,
    NOVORA_MPG_SHOP_ORIGIN: 'https://www.novora.design',
    NOVORA_MPG_CALLBACK_ORIGIN: 'https://www.novora.design',
  };
  assert.equal(readNewebPayPackSettings(baseEnv), null);
  assert.ok(readNewebPayPackSettings(baseEnv, { requireCheckoutEnabled: false }));

  // 4) Client persists idempotencyKey in sessionStorage and never wipes it on transient network/5xx error.
  const wsSrc = readFileSync(new URL('../components/StudioWorkspace.tsx', import.meta.url), 'utf8');
  assert.ok(wsSrc.includes('novora_studio_pending_idem_v1:') && wsSrc.includes('resolvePendingIdempotencyKey(drawFingerprint)'));
  const catchSection = wsSrc.slice(wsSrc.indexOf('} catch (err) {'), wsSrc.indexOf('} finally {'));
  assert.ok(!catchSection.includes('clearPendingIdempotencyKey()'));
  assert.ok(!catchSection.includes('pendingIdemKeyRef.current = null'));
});

test('Zero-credit post-save DB failure recovery: atomic result_asset_id preallocation, early stamping recovery, and refund guard', async () => {
  let clock = 50_000;
  let refundCalls = 0;
  const savedSketches = new Map();
  const jobs = createInMemorySketchJobStore({
    now: () => clock,
    onRefund: () => { refundCalls += 1; },
    findSavedSketch: (memberId, assetId) => savedSketches.get(`${memberId}:${assetId}`) ?? null,
  });
  const member = randomUUID();
  const preparedAssetId = randomUUID();

  // 1) resultAssetId is persisted atomically at creation time (without needing setPreparedAssetId).
  const created = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'atomic-post-save-1',
    locale: 'zh-TW',
    preparedAssetId,
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: 'o-atomic-1', usageId: 'u-atomic-1', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Atomic Ring', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;
  assert.equal(created.resultAssetId, preparedAssetId);

  // Also verify default auto-allocation when preparedAssetId is omitted.
  const autoAllocated = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'atomic-post-save-auto',
    locale: 'en',
    reservation: { kind: 'daily_free', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, attemptId: 'a-auto', usedFreeToday: true },
    requestPayload: { locale: 'en', brief: { title: 'Auto Ring', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;
  assert.match(autoAllocated.resultAssetId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  jobs.complete(autoAllocated.jobId, {
    sketchId: 'SKT-AUTO-0',
    rootSketchId: 'SKT-AUTO-0',
    assetId: autoAllocated.resultAssetId,
    assetUrl: `/api/studio-assets/${autoAllocated.resultAssetId}`,
  });

  // 2) Simulate sketch saved under preallocated resultAssetId while completeStudioSketchJob fails DB update.
  jobs.setStage(created.jobId, 'stamping', 3);
  savedSketches.set(`${member}:${preparedAssetId}`, {
    sketchId: 'SKT-ATOMIC-1',
    rootSketchId: 'SKT-ATOMIC-1',
    assetId: preparedAssetId,
    assetUrl: `/api/studio-assets/${preparedAssetId}`,
  });

  // 3) failAndRefundOnce MUST refuse to fail/refund once the sketch exists under resultAssetId.
  const didFailAndRefund = await jobs.failAndRefundOnce(created.jobId, 'JOB_EXCEPTION', 'simulated post-save crash');
  assert.equal(didFailAndRefund, false);
  assert.equal(refundCalls, 0);
  const afterGuardedFail = jobs.jobs.get(created.jobId);
  assert.equal(afterGuardedFail.status, 'completed');
  assert.equal(afterGuardedFail.result.sketchId, 'SKT-ATOMIC-1');
  assert.equal(afterGuardedFail.refunded, false);

  // 4) Simulate a second stuck 'stamping' job: client poll recovers after >15s without waiting 210s.
  const asset2 = randomUUID();
  const stuck = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'atomic-post-save-2',
    locale: 'zh-TW',
    preparedAssetId: asset2,
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: 'o-atomic-2', usageId: 'u-atomic-2', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Stamping Ring', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;
  jobs.setStage(stuck.jobId, 'stamping', 3);
  savedSketches.set(`${member}:${asset2}`, {
    sketchId: 'SKT-STAMPING-2',
    rootSketchId: 'SKT-STAMPING-2',
    assetId: asset2,
    assetUrl: `/api/studio-assets/${asset2}`,
  });
  clock += 20_000;
  const earlyRecovered = await jobs.getForMember(member, stuck.jobId);
  assert.equal(earlyRecovered.status, 'completed');
  assert.equal(earlyRecovered.result.sketchId, 'SKT-STAMPING-2');
  assert.equal(refundCalls, 0);

  // 5) Simulate a third stuck job recovered by reconcileAllStale after >210s with 0 refunds.
  const asset3 = randomUUID();
  const swept = jobs.createOrReuse({
    memberId: member,
    idempotencyKey: 'atomic-post-save-3',
    locale: 'zh-TW',
    preparedAssetId: asset3,
    reservation: { kind: 'studio_pack', rootSketchId: null, refinementsTotal: 3, refinementsUsed: 0, refinementsRemaining: 3, orderId: 'o-atomic-3', usageId: 'u-atomic-3', usedFreeToday: false },
    requestPayload: { locale: 'zh-TW', brief: { title: 'Swept Ring', category: 'ring', vibe: 'minimal', tone: 'warm_gold', storySummary: 's', visualElements: 'v' }, parentAssetId: null, refinementNote: '', isRefinement: false },
  }).job;
  jobs.setStage(swept.jobId, 'stamping', 3);
  savedSketches.set(`${member}:${asset3}`, {
    sketchId: 'SKT-SWEPT-3',
    rootSketchId: 'SKT-SWEPT-3',
    assetId: asset3,
    assetUrl: `/api/studio-assets/${asset3}`,
  });
  clock += 220_000;
  const sweepResult = await jobs.reconcileAllStale();
  assert.equal(sweepResult.recovered, 1);
  assert.equal(sweepResult.refunded, 0);
  assert.equal(jobs.jobs.get(swept.jobId).status, 'completed');
  assert.equal(jobs.jobs.get(swept.jobId).result.sketchId, 'SKT-SWEPT-3');
  assert.equal(refundCalls, 0);

  // 6) Source invariants: insertStudioSketchJob sets result_asset_id atomically and jobs/route.ts passes preallocatedAssetId.
  const jobsLibSrc = readFileSync(new URL('../lib/studio/sketch-jobs.ts', import.meta.url), 'utf8');
  assert.ok(jobsLibSrc.includes('result_asset_id: resultAssetId'));
  assert.ok(jobsLibSrc.includes('STAMPING_RECOVERY_DELAY_MS'));

  const jobsRouteSrc = readFileSync(new URL('../app/api/studio-sketch/jobs/route.ts', import.meta.url), 'utf8');
  assert.ok(jobsRouteSrc.includes('const preparedAssetId = randomUUID()'));
  assert.ok(jobsRouteSrc.includes('preparedAssetId,'));
  assert.ok(jobsRouteSrc.includes('preallocatedAssetId: preparedAssetId'));
});

test('Zero-credit orphan reservation recovery & idempotent free-refinement refund invariants', () => {
  const now = 1_000_000;
  const cutoff = now - 210_000;

  // 1) Orphan identifier catches ONLY stale reservations with no active job or active reservation reference.
  const orphans = reconcileOrphanedReservedIds({
    reserved: [
      { id: 'orphan-pack-1', createdAtMs: cutoff - 1_000, jobId: 'JOB-MISSING' },
      { id: 'orphan-daily-1', createdAtMs: cutoff - 50_000, jobId: null },
      { id: 'active-by-res-id', createdAtMs: cutoff - 10_000, jobId: null },
      { id: 'active-by-job-id', createdAtMs: cutoff - 10_000, jobId: 'JOB-LIVE' },
      { id: 'fresh-in-flight', createdAtMs: cutoff + 10_000, jobId: null },
    ],
    activeReservationIds: new Set(['active-by-res-id']),
    activeJobIds: new Set(['JOB-LIVE']),
    cutoffMs: cutoff,
  });
  assert.deepEqual(orphans, ['orphan-pack-1', 'orphan-daily-1']);

  // 2) Authoritative free-refinement counter stays idempotent across repeated/concurrent failure refunds.
  assert.equal(computeAuthoritativeFreeRefinementsUsed({ completedCount: 2, activeJobCount: 0, total: 3 }), 2);
  assert.equal(computeAuthoritativeFreeRefinementsUsed({ completedCount: 2, activeJobCount: 1, total: 3 }), 3);
  assert.equal(computeAuthoritativeFreeRefinementsUsed({ completedCount: 2, activeJobCount: 3, total: 3 }), 3);
  assert.equal(computeAuthoritativeFreeRefinementsUsed({ completedCount: 0, activeJobCount: 0, total: 3 }), 0);

  // 3) Source invariants: upload temp ref BEFORE reserveStudioAllowance, pass jobId, hook orphan sweeper.
  const jobsRouteSrc = readFileSync(new URL('../app/api/studio-sketch/jobs/route.ts', import.meta.url), 'utf8');
  const uploadIdx = jobsRouteSrc.indexOf('saveTempJobReferenceBlob(');
  const reserveIdx = jobsRouteSrc.indexOf('reserveStudioAllowance(');
  assert.ok(uploadIdx > 0 && reserveIdx > uploadIdx, 'Temp ref upload must happen BEFORE reserveStudioAllowance');
  assert.ok(jobsRouteSrc.includes('{ isRefinement, parentAssetId, jobId }'));
  assert.ok(!jobsRouteSrc.includes('await failStudioSketchJobAndRefundOnce(member, jobId, inserted.code'));

  const serverStoreSrc = readFileSync(new URL('../lib/studio/server-store.ts', import.meta.url), 'utf8');
  assert.ok(serverStoreSrc.includes('export async function reconcileOrphanStudioReservations'));
  assert.ok(serverStoreSrc.includes('async function syncRootFreeRefinementsUsed'));
  assert.ok(serverStoreSrc.includes('settledRefinementAttemptIds'));

  const jobsLibSrc = readFileSync(new URL('../lib/studio/sketch-jobs.ts', import.meta.url), 'utf8');
  assert.ok(jobsLibSrc.includes('reconcileOrphanStudioReservations({ memberId: member.id'));
  assert.ok(jobsLibSrc.includes('reconcileOrphanStudioReservations({ staleCutoffIso: cutoff })'));
});

test('Membership checkout button sync regression: post-login updates twdPackCheckoutEnabled, logout clears it, env flag trims whitespace', () => {
  assert.equal(
    isStudioPackCheckoutEnabled({
      NOVORA_STUDIO_PACK_CHECKOUT_ENABLED: 'true\r\n',
      NOVORA_MPG_MERCHANT: TEST_MERCHANT,
      NOVORA_MPG_HASHKEY: TEST_KEY,
      NOVORA_MPG_HASHIV: TEST_IV,
      NOVORA_MPG_SHOP_ORIGIN: 'https://www.novora.design',
      NOVORA_MPG_CALLBACK_ORIGIN: 'https://www.novora.design',
    }),
    true,
  );
  assert.equal(
    readNewebPayPackSettings({
      NOVORA_STUDIO_PACK_CHECKOUT_ENABLED: 'true\r\n',
      NOVORA_MPG_MERCHANT: TEST_MERCHANT,
      NOVORA_MPG_HASHKEY: TEST_KEY,
      NOVORA_MPG_HASHIV: TEST_IV,
      NOVORA_MPG_SHOP_ORIGIN: 'https://www.novora.design',
      NOVORA_MPG_CALLBACK_ORIGIN: 'https://www.novora.design',
    }) !== null,
    true,
  );

  const memSrc = readFileSync(new URL('../app/membership/page.tsx', import.meta.url), 'utf8');
  const applyOccurrences = (memSrc.match(/applyMembershipSnapshot\(x\)/g) ?? []).length;
  assert.equal(applyOccurrences, 2, 'Both initial load and post-login fetch must call applyMembershipSnapshot(x)');
  assert.ok(memSrc.includes('setTwdPackCheckoutEnabled(Boolean(x.packCheckout?.twdEnabled))'));
  assert.ok(memSrc.includes('setTwdPackCheckoutEnabled(false)'));
  assert.ok(memSrc.includes('packItemInteractive'));
});
