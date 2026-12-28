import { createNewebPayPackAdapter, readNewebPayPackSettings } from '../../../../../lib/studio/newebpay-pack';
import { settleStudioPackPayment } from '../../../../../lib/studio/pack-store';
import { resolveStudioPaidCreditEnvironment } from '../../../../../lib/studio/paid-credit';

export const runtime = 'nodejs';

const reply = (status: number, body?: string) =>
  new Response(body ?? null, {
    status,
    headers: {
      'cache-control': 'no-store',
      ...(body ? { 'content-type': 'text/plain; charset=utf-8' } : {}),
    },
  });

export async function POST(request: Request) {
  // Always accept valid signed NewebPay notifications even when new checkouts are paused for maintenance.
  const settings = readNewebPayPackSettings(process.env, { requireCheckoutEnabled: false });
  if (!settings) return reply(404);

  let rawBytes: Uint8Array;
  try {
    rawBytes = new Uint8Array(await request.arrayBuffer());
  } catch {
    console.warn('[newebpay-pack-notify] failed to read request body');
    return reply(400);
  }

  const adapter = createNewebPayPackAdapter(settings);
  const event = adapter.readNotice(rawBytes);
  if (!event) {
    console.warn('[newebpay-pack-notify] invalid notice rejected with 400');
    return reply(400);
  }
  if (event.state === 'not_paid') return reply(200, 'SUCCESS');

  try {
    const result = await settleStudioPackPayment({
      merchantOrderRef: event.providerRef,
      provider: 'newebpay',
      environment: resolveStudioPaidCreditEnvironment(),
      transactionId: event.transactionId,
      amountMinor: event.amountTwd * 100,
      currency: 'TWD',
    });
    if (result === 'credited' || result === 'duplicate') return reply(200, 'SUCCESS');
    if (result === 'conflict') {
      console.warn('[newebpay-pack-notify] settlement conflict', { providerRef: event.providerRef });
      return reply(409);
    }
    console.warn('[newebpay-pack-notify] settlement rejected', { providerRef: event.providerRef, result });
    return reply(400);
  } catch (err) {
    console.warn('[newebpay-pack-notify] settlement exception', { message: err instanceof Error ? err.message : 'unknown' });
    return reply(503);
  }
}
