import { createCipheriv, createDecipheriv, createHash, timingSafeEqual } from 'node:crypto';

const NEWEBPAY_VERSION = '2.3';
const NEWEBPAY_PRODUCTION_ACTION = 'https://core.newebpay.com/MPG/mpg_gateway';
const MERCHANT_REF_PATTERN = /^[A-Za-z0-9_]{1,30}$/;
const UUID_PATTERN = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export type NewebPayPackSettings = {
  merchantId: string;
  hashKey: string;
  hashIv: string;
  shopOrigin: string;
  callbackOrigin: string;
};

export type NewebPayHostedPost = {
  action: string;
  method: 'POST';
  fields: {
    MerchantID: string;
    Version: string;
    EncryptType: '0';
    TradeInfo: string;
    TradeSha: string;
  };
};

export type NewebPayVerifiedNotice =
  | {
      state: 'paid';
      merchantId: string;
      providerRef: string;
      transactionId: string;
      amountTwd: number;
      currency: 'TWD';
    }
  | {
      state: 'not_paid';
      merchantId: string;
      providerRef: string;
      amountTwd: number;
      currency: 'TWD';
    };

function exactHttpsOrigin(raw: string): string {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.origin !== raw) {
    throw new Error('Invalid HTTPS origin for NewebPay pack checkout.');
  }
  return raw;
}

export function readNewebPayPackSettings(
  env: Record<string, string | undefined> = process.env,
  opts?: { requireCheckoutEnabled?: boolean },
): NewebPayPackSettings | null {
  const requireCheckout = opts?.requireCheckoutEnabled ?? true;
  const merchantId = env.NOVORA_MPG_MERCHANT?.trim() ?? '';
  const hashKey = env.NOVORA_MPG_HASHKEY?.trim() ?? '';
  const hashIv = env.NOVORA_MPG_HASHIV?.trim() ?? '';
  const shopOrigin = env.NOVORA_MPG_SHOP_ORIGIN?.trim() ?? '';
  const callbackOrigin = env.NOVORA_MPG_CALLBACK_ORIGIN?.trim() ?? '';

  if (
    (requireCheckout && env.NOVORA_STUDIO_PACK_CHECKOUT_ENABLED?.trim().toLowerCase() !== 'true') ||
    !/^[A-Za-z0-9]{1,15}$/.test(merchantId) ||
    !/^[\x21-\x7e]{32}$/.test(hashKey) ||
    !/^[\x21-\x7e]{16}$/.test(hashIv) ||
    !shopOrigin ||
    !callbackOrigin
  ) {
    return null;
  }
  try {
    return {
      merchantId,
      hashKey,
      hashIv,
      shopOrigin: exactHttpsOrigin(shopOrigin),
      callbackOrigin: exactHttpsOrigin(callbackOrigin),
    };
  } catch {
    return null;
  }
}

export function createNewebPayPackAdapter(
  settings: NewebPayPackSettings,
  opts?: {
    notifyPath?: string;
    returnPath?: string;
    backQueryParam?: string;
  },
) {
  const { merchantId, hashKey, hashIv } = settings;
  const shopOrigin = exactHttpsOrigin(settings.shopOrigin);
  const callbackOrigin = exactHttpsOrigin(settings.callbackOrigin);
  const notifyPath = opts?.notifyPath ?? '/api/newebpay/studio-packs/notify';
  const returnPath = opts?.returnPath ?? '/api/studio-packs/return';
  const backQueryParam = opts?.backQueryParam ?? 'packOrder';
  const notifyUrl = `${callbackOrigin}${notifyPath}`;

  const sha256Digest = (tradeInfoHex: string): Buffer =>
    createHash('sha256')
      .update(`HashKey=${hashKey}&${tradeInfoHex}&HashIV=${hashIv}`, 'utf8')
      .digest();

  return {
    createHostedPost(input: {
      orderId: string;
      providerRef: string;
      amountTwd: number;
      itemDesc: string;
      locale: 'en' | 'zh-TW';
      now?: number;
    }): NewebPayHostedPost {
      const now = input.now ?? Date.now();
      if (
        !UUID_PATTERN.test(input.orderId) ||
        !MERCHANT_REF_PATTERN.test(input.providerRef) ||
        !Number.isSafeInteger(input.amountTwd) ||
        input.amountTwd < 1 ||
        input.amountTwd > 50_000 ||
        !Number.isSafeInteger(now) ||
        now <= 0
      ) {
        throw new Error('Invalid NewebPay studio pack order parameters.');
      }

      const returnUrl = `${shopOrigin}${returnPath}?order=${input.orderId}`;
      const backPath = input.locale === 'zh-TW' ? '/zh-TW/membership' : '/membership';
      const backUrl = `${shopOrigin}${backPath}?${backQueryParam}=${input.orderId}`;
      if ([notifyUrl, returnUrl, backUrl].some((u) => u.length > 200)) {
        throw new Error('NewebPay callback URL exceeds 200-character limit.');
      }

      const plain = new URLSearchParams({
        MerchantID: merchantId,
        RespondType: 'JSON',
        TimeStamp: String(Math.floor(now / 1000)),
        Version: NEWEBPAY_VERSION,
        MerchantOrderNo: input.providerRef,
        Amt: String(input.amountTwd),
        ItemDesc: input.itemDesc.slice(0, 50),
        CREDIT: '1',
        InstFlag: '0',
        CreditRed: '0',
        NotifyURL: notifyUrl,
        ReturnURL: returnUrl,
        ClientBackURL: backUrl,
      }).toString();

      const cipher = createCipheriv('aes-256-cbc', Buffer.from(hashKey), Buffer.from(hashIv));
      const tradeInfo = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]).toString('hex');
      const tradeSha = sha256Digest(tradeInfo).toString('hex').toUpperCase();

      return {
        action: NEWEBPAY_PRODUCTION_ACTION,
        method: 'POST',
        fields: {
          MerchantID: merchantId,
          Version: NEWEBPAY_VERSION,
          EncryptType: '0',
          TradeInfo: tradeInfo,
          TradeSha: tradeSha,
        },
      };
    },

    readNotice(bytes: Uint8Array): NewebPayVerifiedNotice | null {
      const reject = (reason: string, extra?: Record<string, unknown>) => {
        console.warn('[newebpay] readNotice rejected:', { reason, ...(extra ?? {}) });
        return null;
      };
      try {
        const rawText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        const form = new URLSearchParams(rawText);
        for (const name of ['Status', 'MerchantID', 'Version', 'EncryptType', 'TradeInfo', 'TradeSha']) {
          if (form.getAll(name).length > 1) return reject('duplicate_form_key', { name });
        }
        const formMerchantId = form.get('MerchantID');
        const formVersion = form.get('Version');
        const formEncryptType = form.get('EncryptType');
        const formStatus = form.get('Status');
        const hex = (form.get('TradeInfo') ?? '').trim();
        const digest = (form.get('TradeSha') ?? '').trim();

        if (formMerchantId !== merchantId) {
          return reject('merchant_id_mismatch');
        }
        if (formVersion !== null && formVersion !== '' && !/^2\.\d+$/.test(formVersion)) {
          return reject('unsupported_version', { formVersion });
        }
        if (formEncryptType !== null && formEncryptType !== '' && formEncryptType !== '0') {
          return reject('unsupported_encrypt_type', { formEncryptType });
        }
        if (!/^(?:[\da-f]{32})+$/i.test(hex)) {
          return reject('invalid_trade_info_hex', { hexLen: hex.length });
        }
        if (!/^[\da-f]{64}$/i.test(digest)) {
          return reject('invalid_trade_sha_hex', { digestLen: digest.length });
        }
        if (!timingSafeEqual(sha256Digest(hex), Buffer.from(digest, 'hex'))) {
          return reject('trade_sha_mismatch');
        }

        let decrypted: Buffer;
        try {
          const decipher = createDecipheriv('aes-256-cbc', Buffer.from(hashKey), Buffer.from(hashIv));
          decrypted = Buffer.concat([decipher.update(Buffer.from(hex, 'hex')), decipher.final()]);
        } catch {
          const decipher = createDecipheriv('aes-256-cbc', Buffer.from(hashKey), Buffer.from(hashIv));
          decipher.setAutoPadding(false);
          decrypted = Buffer.concat([decipher.update(Buffer.from(hex, 'hex')), decipher.final()]);
        }
        const decodedText = new TextDecoder('utf-8', { fatal: true })
          .decode(decrypted)
          .replace(/[\x00-\x1f]+$/g, '')
          .trim();

        let payload: { Status?: unknown; Result?: Record<string, unknown> };
        try {
          payload = JSON.parse(decodedText) as { Status?: unknown; Result?: Record<string, unknown> };
        } catch {
          return reject('invalid_decrypted_json');
        }

        if (typeof payload?.Status !== 'string' || !payload.Status) {
          return reject('missing_payload_status');
        }
        if (formStatus !== null && formStatus !== '' && payload.Status !== formStatus) {
          return reject('status_mismatch', { payloadStatus: payload.Status, formStatus });
        }
        const row = payload.Result;
        if (!row || row.MerchantID !== merchantId) {
          return reject('result_merchant_mismatch');
        }
        const providerRef = String(row.MerchantOrderNo ?? '').trim();
        if (!MERCHANT_REF_PATTERN.test(providerRef)) {
          return reject('invalid_merchant_order_no');
        }
        const amtNum = typeof row.Amt === 'number' ? row.Amt : Number(row.Amt);
        if (!Number.isSafeInteger(amtNum) || amtNum < 1) {
          return reject('invalid_amount', { providerRef });
        }
        if (payload.Status !== 'SUCCESS') {
          return { state: 'not_paid', merchantId, providerRef, amountTwd: amtNum, currency: 'TWD' };
        }

        const paymentType = typeof row.PaymentType === 'string' ? row.PaymentType.trim().toUpperCase() : '';
        const allowedTypes = new Set(['CREDIT', 'APPLEPAY', 'GOOGLEPAY', 'SAMSUNGPAY', 'LINEPAY', 'WEBATM', 'VACC', 'CVS', 'BARCODE']);
        if (!allowedTypes.has(paymentType)) {
          return reject('unsupported_payment_type', { providerRef, paymentType });
        }

        const offlineOrAsyncTypes = new Set(['VACC', 'CVS', 'BARCODE']);
        const payTime = typeof row.PayTime === 'string' ? row.PayTime.trim() : '';
        if (offlineOrAsyncTypes.has(paymentType) && !payTime) {
          return { state: 'not_paid', merchantId, providerRef, amountTwd: amtNum, currency: 'TWD' };
        }

        const rawRespondCode =
          row.RespondCode === undefined || row.RespondCode === null ? '' : String(row.RespondCode).trim();
        const authCode =
          typeof row.Auth === 'string' && row.Auth.trim()
            ? row.Auth.trim()
            : typeof row.AuthCode === 'string' && row.AuthCode.trim()
              ? row.AuthCode.trim()
              : '';
        if (paymentType === 'CREDIT') {
          const codeOk =
            rawRespondCode === '00' ||
            rawRespondCode === '0000' ||
            (!rawRespondCode && Boolean(authCode || payTime));
          if (!codeOk) {
            return reject('credit_respond_code_rejected', { providerRef, respondCode: rawRespondCode });
          }
        }

        const tradeNo =
          row.TradeNo === undefined || row.TradeNo === null ? '' : String(row.TradeNo).trim();
        if (!/^[A-Za-z0-9_-]{1,32}$/.test(tradeNo)) {
          return reject('invalid_trade_no', { providerRef, paymentType });
        }

        return {
          state: 'paid',
          merchantId,
          providerRef,
          transactionId: tradeNo,
          amountTwd: amtNum,
          currency: 'TWD',
        };
      } catch (err) {
        return reject('exception', { message: err instanceof Error ? err.message : 'unknown' });
      }
    },
  };
}
