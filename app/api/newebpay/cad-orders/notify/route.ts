import { sendCadOrderPaidEmails, settleCadOrderPayment } from '../../../../../lib/studio/cad-orders';
import { createNewebPayPackAdapter, readNewebPayPackSettings } from '../../../../../lib/studio/newebpay-pack';

export const runtime = 'nodejs';

const reply = (status: number) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(request: Request) {
  // Always accept valid signed NewebPay notifications even when new checkouts are paused for maintenance.
  const settings = readNewebPayPackSettings(process.env, { requireCheckoutEnabled: false });
  if (!settings) return reply(404);

  let rawBytes: Uint8Array;
  try {
    rawBytes = new Uint8Array(await request.arrayBuffer());
  } catch {
    return reply(400);
  }

  const adapter = createNewebPayPackAdapter(settings, {
    notifyPath: '/api/newebpay/cad-orders/notify',
    returnPath: '/api/cad-orders/return',
    backQueryParam: 'cadOrder',
  });
  const event = adapter.readNotice(rawBytes);
  if (!event) return reply(400);
  if (event.state === 'not_paid') return reply(200);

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
      return reply(200);
    }
    if (result === 'duplicate') return reply(200);
    if (result === 'conflict') return reply(409);
    return reply(400);
  } catch {
    return reply(503);
  }
}
