// Standalone payment-sandbox ingress. Do not mount it in the NOVORA member app.
const MAX_BYTES = 16 * 1024;
const PATH = '/api/newebpay/controlled/notify';

function reply(status) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function createSandboxIngress({ enabled = false, origin, processVerifiedProviderNotice } = {}) {
  return async (request) => {
    const url = new URL(request.url);
    if (!enabled || url.origin !== origin || url.pathname !== PATH ||
        typeof processVerifiedProviderNotice !== 'function') return reply(404);
    if (request.method !== 'POST') return reply(405);
    if (url.search || !request.body) return reply(400);
    if (!/^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? ''))
      return reply(415);
    const length = request.headers.get('content-length');
    if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_BYTES)) return reply(413);

    const reader = request.body.getReader();
    const data = new Uint8Array(MAX_BYTES);
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (size + value.byteLength > MAX_BYTES) {
          await reader.cancel();
          return reply(413);
        }
        data.set(value, size);
        size += value.byteLength;
      }
      if (!size || (length !== null && Number(length) !== size)) return reply(400);
      // This module does not implement provider verification or its acknowledgment.
      // Only a current, verified provider adapter may be installed in this slot.
      return await processVerifiedProviderNotice(data.slice(0, size));
    } catch {
      return reply(503);
    } finally {
      reader.releaseLock();
    }
  };
}
