import { sendCadOrderPaidEmails, settleCadOrderPayment } from '../../../../../lib/studio/cad-orders';
import { createNewebPayPackAdapter, readNewebPayPackSettings } from '../../../../../lib/studio/newebpay-pack';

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
    console.warn('[newebpay-cad-notify] failed to read request body');
    return reply(400);
  }

  const adapter = createNewebPayPackAdapter(settings, {
    notifyPath: '/api/newebpay/cad-orders/notify',
    returnPath: '/api/cad-orders/return',
    backQueryParam: 'cadOrder',
  });
  const event = adapter.readNotice(rawBytes);
  if (!event) {
    console.warn('[newebpay-cad-notify] invalid notice rejected with 400');
    return reply(400);
  }
  if (event.state === 'not_paid') return reply(200, 'SUCCESS');

  try {
    const { result, order } = await settleCadOrderPayment({
      providerRef: event.providerRef,
      provider: 'newebpay',
      transactionId: event.transactionId,
      amountMinor: event.amountTwd * 100,
      currency: 'TWD',
    });
    if (result === 'paid') {
      if (order) {
        await sendCadOrderPaidEmails(order).catch(() => undefined);
      }
      return reply(200, 'SUCCESS');
    }
    if (result === 'duplicate') return reply(200, 'SUCCESS');
    if (result === 'conflict') {
      console.warn('[newebpay-cad-notify] settlement conflict', { providerRef: event.providerRef });
      return reply(409);
    }
    console.warn('[newebpay-cad-notify] settlement rejected', { providerRef: event.providerRef, result });
    return reply(400);
  } catch (err) {
    console.warn('[newebpay-cad-notify] settlement exception', { message: err instanceof Error ? err.message : 'unknown' });
    return reply(503);
  }
}
