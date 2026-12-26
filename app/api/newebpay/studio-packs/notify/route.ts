import { createNewebPayPackAdapter, readNewebPayPackSettings } from '../../../../../lib/studio/newebpay-pack';
import { settleStudioPackPayment } from '../../../../../lib/studio/pack-store';
import { resolveStudioPaidCreditEnvironment } from '../../../../../lib/studio/paid-credit';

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

  const adapter = createNewebPayPackAdapter(settings);
  const event = adapter.readNotice(rawBytes);
  if (!event) return reply(400);
  if (event.state === 'not_paid') return reply(200);

  try {
    const result = await settleStudioPackPayment({
      merchantOrderRef: event.providerRef,
      provider: 'newebpay',
      environment: resolveStudioPaidCreditEnvironment(),
      transactionId: event.transactionId,
      amountMinor: event.amountTwd * 100,
      currency: 'TWD',
    });
    if (result === 'credited' || result === 'duplicate') return reply(200);
    if (result === 'conflict') return reply(409);
    return reply(400);
  } catch {
    return reply(503);
  }
}
