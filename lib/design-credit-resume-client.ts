const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const object = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;

export async function loadDesignCreditDraft(
  order: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
) {
  if (!uuid.test(order)) throw new Error('invalid_order');
  const res = await request('/api/design-credit/resume?' + new URLSearchParams({ order }), {
    method: 'GET', credentials: 'same-origin', cache: 'no-store', signal,
    redirect: 'error',
  });
  if (!res.ok) throw new Error(res.status === 401 ? 'sign_in' : 'unavailable');
  const result = object(await res.json());
  const payload = object(result?.draft);
  const brief = object(payload?.conceptBrief ?? payload?.brief);
  const contact = object(payload?.contact) ?? payload;
  if (!brief || !contact || (result?.state !== 'pending' && result?.state !== 'settled') ||
      !Array.isArray(brief.summaryItems) ||
      !brief.summaryItems.every(item => {
        const row = object(item);
        return typeof row?.label === 'string' && typeof row?.value === 'string';
      }) || typeof contact.customerName !== 'string' || typeof contact.customerEmail !== 'string') {
    throw new Error('unavailable');
  }
  const string = (v: unknown) => typeof v === 'string' ? v : '';
  const names = Array.isArray(brief.referenceImageNames) ? brief.referenceImageNames.filter(
    (name): name is string => typeof name === 'string' && !!name,
  ) : [];
  const declared = brief.referenceImageCount;
  if (declared !== undefined && (typeof declared !== 'number' || !Number.isSafeInteger(declared) || declared < 0))
    throw new Error('unavailable');
  return {
    state: result.state as 'pending' | 'settled',
    brief,
    contact: {
      customerName: contact.customerName, customerEmail: contact.customerEmail,
      customerPhone: string(contact.customerPhone), customerCountry: string(contact.customerCountry),
      contactNote: string(contact.contactNote),
    },
    references: { count: Math.max(names.length, typeof declared === 'number' ? declared : 0), names },
  };
}

export function matchesResumedReferenceSelection(
  expected: { count: number; names: string[] }, files: ReadonlyArray<{ name: string }>,
) {
  if (expected.count <= 0) return true;
  if (expected.count !== files.length) return false;
  const names = files.map(f => f.name);
  return expected.names.every(name => {
    const i = names.indexOf(name);
    if (i < 0) return false;
    names.splice(i, 1);
    return true;
  });
}
