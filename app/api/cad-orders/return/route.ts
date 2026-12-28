export const runtime = 'nodejs';

const UUID_PATTERN = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export async function POST(request: Request) {
  const url = new URL(request.url);
  const orderParams = url.searchParams.getAll('order');
  if (orderParams.length !== 1 || !UUID_PATTERN.test(orderParams[0])) {
    return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const shopOrigin = process.env.NOVORA_MPG_SHOP_ORIGIN?.trim() || url.origin;
  // Never settle payment from browser return; only signed NotifyURL settles payments atomically.
  return new Response(null, {
    status: 303,
    headers: {
      'cache-control': 'private, no-store',
      location: `${shopOrigin}/zh-TW/membership?cadOrder=${orderParams[0]}#cad-orders`,
    },
  });
}
