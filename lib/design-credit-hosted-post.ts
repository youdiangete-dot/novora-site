const action = 'https://core.newebpay.com/MPG/mpg_gateway';
const keys = ['MerchantID','Version','EncryptType','TradeInfo','TradeSha'] as const;
export function validatedHostedFields(v: unknown) {
  if (!v || typeof v !== 'object') return null;
  const p = v as { action?: unknown; method?: unknown; fields?: Record<string, unknown> };
  if (p.action !== action || p.method !== 'POST' || !p.fields ||
      Object.keys(p.fields).length !== keys.length ||
      keys.some(k=>typeof p.fields?.[k]!=='string')) return null;
  const f=p.fields as Record<(typeof keys)[number],string>;
  if(f.Version!=='2.3' || f.EncryptType!=='0' || !/^[A-Za-z0-9]{1,15}$/.test(f.MerchantID) ||
     !/^(?:[a-f0-9]{32}){1,512}$/i.test(f.TradeInfo) || !/^[a-f0-9]{64}$/i.test(f.TradeSha)) return null;
  return {action, fields:keys.map(k=>[k,f[k]] as const)};
}
