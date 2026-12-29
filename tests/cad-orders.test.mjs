import assert from 'node:assert/strict';
import { createCipheriv, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'server-only') {
      return { url: 'data:text/javascript,export default {};', shortCircuit: true };
    }
    if (specifier === '../server/supabase' && context.parentURL?.includes('/lib/studio/')) {
      return {
        url: 'data:text/javascript,export function createSupabaseAdminClientOrNull() { return null; }',
        shortCircuit: true,
      };
    }
    if (
      (specifier === './pricing' ||
        specifier === './sketch-guardrails' ||
        specifier === './style-archetypes' ||
        specifier === './sketchbook' ||
        specifier === './i18n' ||
        specifier === './cad-precheck' ||
        specifier === './cad-order-shared') &&
      context.parentURL?.includes('/lib/studio/')
    ) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const {
  computeStage2Balance,
  createInMemoryCadOrderStore,
  formatCadMinorAmount,
  isValidCadAmountMinor,
} = await import('../lib/studio/cad-orders.ts');
const {
  composeStudioNoteWithPreview,
  parseStudioNoteWithPreview,
  sanitizeStage2PreviewUrl,
} = await import('../lib/studio/cad-order-shared.ts');
const { getStudioPricing } = await import('../lib/studio/pricing.ts');
const { createNewebPayPackAdapter } = await import('../lib/studio/newebpay-pack.ts');

const sampleSpec = {
  specVersion: 'cad_precheck_snapshot_v2',
  locale: 'zh-TW',
  currency: 'TWD',
  cadFee: 'NT$1,299',
};

test('1. Idempotent creation & guest email auto-claiming', () => {
  const store = createInMemoryCadOrderStore();
  const first = store.createOrReuse({
    cadReceipt: 'CAD-11112222',
    memberId: null,
    clientEmail: 'Client@Example.com',
    title: '冰冷聖殿之戒',
    locale: 'zh-TW',
    currency: 'TWD',
    cadSpec: sampleSpec,
    handoffText: 'handoff',
  });
  assert.equal(first.reused, false);
  assert.equal(first.order.status, 'submitted');
  assert.equal(first.order.cadAmountMinor, 129_900);

  // Duplicate submit with same receipt & email reuses existing order
  const dup = store.createOrReuse({
    cadReceipt: 'CAD-11112222',
    memberId: null,
    clientEmail: 'client@example.com',
    title: '冰冷聖殿之戒',
    locale: 'zh-TW',
    currency: 'TWD',
    cadSpec: sampleSpec,
    handoffText: 'handoff',
  });
  assert.equal(dup.reused, true);
  assert.equal(dup.order.orderId, first.order.orderId);

  // Member signs in with same verified email -> order is auto-claimed
  const claimed = store.listForMember('member-uuid-1', 'client@example.com');
  assert.equal(claimed.length, 1);
  assert.equal(claimed[0].memberId, 'member-uuid-1');

  // Another member cannot see it
  assert.equal(store.listForMember('member-uuid-2', 'other@example.com').length, 0);
});

test('2. NewebPay retry attempts, atomic settle, duplicate guard & anomaly logging', () => {
  const store = createInMemoryCadOrderStore();
  const { order } = store.createOrReuse({
    cadReceipt: 'CAD-AAAABBBB',
    memberId: 'm1',
    clientEmail: 'tw@example.com',
    title: '鑽戒',
    locale: 'zh-TW',
    currency: 'TWD',
    cadSpec: sampleSpec,
    handoffText: 'handoff',
  });

  // Cannot create payment attempt before studio approval
  assert.throws(() => store.createAttempt(order.orderId, 'newebpay'), /ORDER_NOT_APPROVED/);

  // Approve for NT$1,299
  const approved = store.approveForPayment(order.orderId, { studioNote: '結構確認可行' });
  assert.equal(approved.status, 'approved_awaiting_payment');

  // Two retry attempts get distinct providerRef <= 30 chars
  const att1 = store.createAttempt(order.orderId, 'newebpay');
  const att2 = store.createAttempt(order.orderId, 'newebpay');
  assert.notEqual(att1.providerRef, att2.providerRef);
  assert.ok(att1.providerRef.length <= 30 && att2.providerRef.length <= 30);

  // Wrong amount rejected & logged as anomaly
  const badAmt = store.settlePayment({
    providerRef: att1.providerRef,
    provider: 'newebpay',
    transactionId: 'TXWRONG',
    amountMinor: 100,
    currency: 'TWD',
  });
  assert.equal(badAmt, 'rejected');
  assert.equal(store.attempts.get(att1.attemptId).status, 'anomaly');

  // Attempt #2 succeeds -> order moves to cad_paid_in_progress
  const att3 = store.createAttempt(order.orderId, 'newebpay');
  const settled = store.settlePayment({
    providerRef: att2.providerRef,
    provider: 'newebpay',
    transactionId: 'TXOK001',
    amountMinor: 129_900,
    currency: 'TWD',
  });
  assert.equal(settled, 'paid');
  assert.equal(store.orders.get(order.orderId).status, 'cad_paid_in_progress');
  assert.equal(store.attempts.get(att3.attemptId).status, 'superseded');

  // Duplicate notify with same transactionId -> idempotent 'duplicate'
  const dupNotify = store.settlePayment({
    providerRef: att2.providerRef,
    provider: 'newebpay',
    transactionId: 'TXOK001',
    amountMinor: 129_900,
    currency: 'TWD',
  });
  assert.equal(dupNotify, 'duplicate');

  // Second payment with different transactionId -> anomaly logged, returns conflict
  const doublePay = store.settlePayment({
    providerRef: att3.providerRef,
    provider: 'newebpay',
    transactionId: 'TXDUP002',
    amountMinor: 129_900,
    currency: 'TWD',
  });
  assert.equal(doublePay, 'conflict');
  assert.equal(store.attempts.get(att3.attemptId).status, 'anomaly');
  assert.equal(store.attempts.get(att3.attemptId).anomalyNote, 'duplicate_payment_after_paid');

  // Paid order cannot be cancelled
  assert.throws(() => store.cancel(order.orderId), /CANNOT_CANCEL_PAID_ORDER/);
});

test('3. Mid-checkout withdrawal locks price change & catches late payment proof', () => {
  const store = createInMemoryCadOrderStore();
  const { order } = store.createOrReuse({
    cadReceipt: 'CAD-CCCCDDDD',
    memberId: 'm1',
    clientEmail: 'tw@example.com',
    title: '異形戒',
    locale: 'zh-TW',
    currency: 'TWD',
    cadSpec: sampleSpec,
    handoffText: 'handoff',
  });
  store.approveForPayment(order.orderId, { amountMinor: 129_900 });
  const att = store.createAttempt(order.orderId, 'newebpay');

  // Cannot re-approve while already approved
  assert.throws(() => store.approveForPayment(order.orderId, { amountMinor: 180_000 }), /INVALID_STATE_FOR_APPROVE/);

  // Withdraw approval -> supersede pending attempt -> re-approve with new price
  store.withdrawApproval(order.orderId, '複雜全雕需調整 CAD 報價');
  assert.equal(store.attempts.get(att.attemptId).status, 'superseded');
  store.approveForPayment(order.orderId, { amountMinor: 180_000 });

  // Late payment on old attempt is captured as anomaly (never silently lost!)
  const late = store.settlePayment({
    providerRef: att.providerRef,
    provider: 'newebpay',
    transactionId: 'TXLATE01',
    amountMinor: 129_900,
    currency: 'TWD',
  });
  assert.equal(late, 'conflict');
  assert.equal(store.attempts.get(att.attemptId).status, 'anomaly');
  assert.equal(store.attempts.get(att.attemptId).providerTransactionId, 'TXLATE01');
});

test('4. Dual-market USD isolation, fee bounds, Stage 2 credit math & adapter custom routes', () => {
  const store = createInMemoryCadOrderStore();
  const { order: usdOrder } = store.createOrReuse({
    cadReceipt: 'CAD-US112233',
    memberId: 'm-us',
    clientEmail: 'us@example.com',
    title: 'Solitaire Ring',
    locale: 'en',
    currency: 'USD',
    cadSpec: { ...sampleSpec, locale: 'en', currency: 'USD', cadFee: 'US$39.90' },
    handoffText: 'handoff',
  });
  store.approveForPayment(usdOrder.orderId);
  assert.throws(() => store.createAttempt(usdOrder.orderId, 'newebpay'), /CURRENCY_MISMATCH/);

  assert.equal(isValidCadAmountMinor('TWD', 129_900), true);
  assert.equal(isValidCadAmountMinor('TWD', 900_000_00), false); // prevents accidental extra zero
  assert.equal(isValidCadAmountMinor('USD', 3_990), true);
  assert.equal(isValidCadAmountMinor('USD', 100), false);

  assert.equal(formatCadMinorAmount('TWD', 129_900), 'NT$1,299');
  assert.equal(formatCadMinorAmount('USD', 3_990), 'US$39.90');

  const bal = computeStage2Balance({
    cadAmountMinor: 129_900,
    stage2TotalQuoteMinor: 2_800_000,
    status: 'cad_preview_ready',
  });
  assert.deepEqual(bal, {
    totalQuoteMinor: 2_800_000,
    cadCreditMinor: 129_900,
    balanceDueMinor: 2_670_100,
  });

  // Custom NewebPay callback path override works without breaking pack defaults
  const adapter = createNewebPayPackAdapter(
    {
      merchantId: 'TESTMERCHANT',
      hashKey: '12345678901234567890123456789012',
      hashIv: '1234567890123456',
      shopOrigin: 'https://www.novora.design',
      callbackOrigin: 'https://www.novora.design',
    },
    {
      notifyPath: '/api/newebpay/cad-orders/notify',
      returnPath: '/api/cad-orders/return',
      backQueryParam: 'cadOrder',
    },
  );
  const post = adapter.createHostedPost({
    orderId: '11111111-1111-4111-8111-111111111111',
    providerRef: 'NVRCAD0123456789ABCDEF',
    amountTwd: 1299,
    itemDesc: 'NOVORA 3D CAD',
    locale: 'zh-TW',
  });
  assert.equal(post.fields.MerchantID, 'TESTMERCHANT');
  assert.ok(post.fields.TradeSha.length === 64);
});

test('5. Route security invariants, SQL migration RPC & zero Simplified Chinese tokens', () => {
  const adminRoute = readFileSync(path.join(repoRoot, 'app/api/admin/cad-orders/route.ts'), 'utf8');
  assert.ok(adminRoute.includes('isValidAdminAccessCookie'));
  assert.ok(adminRoute.includes('enforceStudioOrigin'));

  const adminAsset = readFileSync(path.join(repoRoot, 'app/api/admin/cad-orders/asset/[assetId]/route.ts'), 'utf8');
  assert.ok(adminAsset.includes('isValidAdminAccessCookie'));

  const notifyRoute = readFileSync(path.join(repoRoot, 'app/api/newebpay/cad-orders/notify/route.ts'), 'utf8');
  assert.ok(notifyRoute.includes('requireCheckoutEnabled: false'));
  assert.ok(notifyRoute.includes('settleCadOrderPayment'));

  const returnRoute = readFileSync(path.join(repoRoot, 'app/api/cad-orders/return/route.ts'), 'utf8');
  assert.equal(returnRoute.includes('settleCadOrderPayment'), false);

  const checkoutRoute = readFileSync(path.join(repoRoot, 'app/api/cad-orders/[orderId]/checkout/route.ts'), 'utf8');
  assert.ok(checkoutRoute.includes('USD_CHECKOUT_COMING_SOON'));
  assert.ok(checkoutRoute.includes('isStudioPackMemberAllowed'));

  const sql = readFileSync(path.join(repoRoot, 'supabase/migrations/20261228000001_novora_cad_orders.sql'), 'utf8');
  assert.ok(sql.includes('novora_cad_orders'));
  assert.ok(sql.includes('novora_cad_payment_attempts'));
  assert.ok(sql.includes('novora_cad_settle_payment'));

  const cadOrdersSrc = readFileSync(path.join(repoRoot, 'lib/studio/cad-orders.ts'), 'utf8');
  assert.ok(cadOrdersSrc.includes('SUPABASE_STORAGE_BUCKET_AI_SKETCHES'));
  assert.ok(cadOrdersSrc.includes("'novora-ai-sketches'"));
  assert.equal(cadOrdersSrc.includes("select('storage_path, mime_type')"), false);

  const confirmRoute = readFileSync(path.join(repoRoot, 'app/api/cad-orders/[orderId]/confirm/route.ts'), 'utf8');
  assert.ok(confirmRoute.includes('await sendCadOrderClientConfirmedEmails'));

  const refundRoute = readFileSync(path.join(repoRoot, 'app/api/membership/refund-request/route.ts'), 'utf8');
  assert.ok(refundRoute.includes('enforceStudioOrigin'));
  assert.ok(refundRoute.includes('enforceStudioRateLimit'));
  assert.ok(refundRoute.includes('readStudioMember'));

  const simplifiedTokens = ['定制', '绘制', '联系', '确认', '免费', '账号', '订单', '邮箱', '备份', '下载', '付款页', '审核', '退款中'];
  for (const rel of [
    'components/MemberCadOrders.tsx',
    'components/MemberOrders.tsx',
    'components/StudioPreDrawCard.tsx',
    'app/admin/cad-orders/AdminCadOrdersClient.tsx',
    'lib/studio/cad-orders.ts',
    'app/api/membership/refund-request/route.ts',
  ]) {
    const src = readFileSync(path.join(repoRoot, rel), 'utf8');
    for (const tok of simplifiedTokens) {
      assert.equal(src.includes(tok), false, `Found Simplified token "${tok}" in ${rel}`);
    }
  }
});

test('6. NewebPay v2.x production NotifyURL parser tolerates real field variants while rejecting tampering', () => {
  const merchantId = 'TESTMERCHANT';
  const hashKey = '12345678901234567890123456789012';
  const hashIv = '1234567890123456';
  const adapter = createNewebPayPackAdapter({
    merchantId,
    hashKey,
    hashIv,
    shopOrigin: 'https://www.novora.design',
    callbackOrigin: 'https://www.novora.design',
  });

  const makeNoticeBytes = (formOverrides, resultOverrides) => {
    const payload = {
      Status: 'SUCCESS',
      Message: '授權成功',
      Result: {
        MerchantID: merchantId,
        Amt: 99,
        TradeNo: '26122816325212345',
        MerchantOrderNo: 'NP0123456789ABCDEF',
        PaymentType: 'CREDIT',
        PaymentMethod: 'NTCB',
        RespondCode: '0000',
        PayTime: '2026-12-28 16:32:50',
        ...resultOverrides,
      },
    };
    const cipher = createCipheriv('aes-256-cbc', Buffer.from(hashKey), Buffer.from(hashIv));
    const tradeInfo = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]).toString('hex');
    const tradeSha = createHash('sha256')
      .update(`HashKey=${hashKey}&${tradeInfo}&HashIV=${hashIv}`, 'utf8')
      .digest('hex')
      .toUpperCase();
    const form = new URLSearchParams({
      Status: 'SUCCESS',
      MerchantID: merchantId,
      Version: '2.0',
      EncryptType: '',
      TradeInfo: tradeInfo,
      TradeSha: tradeSha,
      ...formOverrides,
    });
    return new Uint8Array(Buffer.from(form.toString(), 'utf8'));
  };

  // Real NewebPay v2.0 + empty EncryptType + NTCB + RespondCode 0000 succeeds
  const ok1 = adapter.readNotice(makeNoticeBytes({}, {}));
  assert.equal(ok1?.state, 'paid');
  assert.equal(ok1?.amountTwd, 99);
  assert.equal(ok1?.transactionId, '26122816325212345');

  // Empty PaymentMethod + missing RespondCode with PayTime still accepted when signature valid
  const ok2 = adapter.readNotice(makeNoticeBytes({ Version: '2.3' }, { PaymentMethod: '', RespondCode: undefined }));
  assert.equal(ok2?.state, 'paid');

  // Unpaid VACC code generation (no PayTime) stays not_paid
  const vaccPending = adapter.readNotice(makeNoticeBytes({}, { PaymentType: 'VACC', PayTime: '' }));
  assert.equal(vaccPending?.state, 'not_paid');

  // Bank decline RespondCode rejected
  const declined = adapter.readNotice(makeNoticeBytes({}, { RespondCode: '05' }));
  assert.equal(declined, null);

  // Tampered TradeSha rejected
  const tampered = adapter.readNotice(makeNoticeBytes({ TradeSha: '0'.repeat(64) }, {}));
  assert.equal(tampered, null);
});

test('7. Stage 4 3D preview URL codec, needs_revision resubmit link & cadPriceFrom currency isolation', () => {
  assert.equal(sanitizeStage2PreviewUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeStage2PreviewUrl('http://insecure.example/model'), null);
  assert.equal(sanitizeStage2PreviewUrl('https://preview.novora.design/cad/123'), 'https://preview.novora.design/cad/123');

  const composed = composeStudioNoteWithPreview('請確認主石高度與刻字', 'https://preview.novora.design/cad/123');
  assert.ok(composed?.startsWith('3D_PREVIEW_URL: https://preview.novora.design/cad/123'));
  const parsed = parseStudioNoteWithPreview(composed);
  assert.equal(parsed.previewUrl, 'https://preview.novora.design/cad/123');
  assert.equal(parsed.noteText, '請確認主石高度與刻字');

  // Re-composing with empty URL removes preview cleanly
  assert.equal(composeStudioNoteWithPreview(composed, ''), '請確認主石高度與刻字');

  const memberCardSrc = readFileSync(path.join(repoRoot, 'components/MemberCadOrders.tsx'), 'utf8');
  assert.ok(memberCardSrc.includes("order.status === 'needs_revision'"));
  assert.ok(memberCardSrc.includes('reviseOrder='));
  assert.ok(memberCardSrc.includes('parsedNote.previewUrl'));

  const inquiryRouteSrc = readFileSync(path.join(repoRoot, 'app/api/studio-inquiry/route.ts'), 'utf8');
  assert.ok(inquiryRouteSrc.includes('resubmitRevisedCadOrder'));
  assert.ok(inquiryRouteSrc.includes('CAD_ORDER_UNAVAILABLE'));

  const twPricing = getStudioPricing('zh-TW');
  const enPricing = getStudioPricing('en');
  assert.equal(twPricing.cadPriceFrom, 'NT$1,299 起');
  assert.equal(twPricing.cadPriceFrom.includes('US$'), false);
  assert.equal(enPricing.cadPriceFrom, 'From US$39.90');
  assert.equal(enPricing.cadPriceFrom.includes('NT$'), false);
});
