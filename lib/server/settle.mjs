// Only mount behind the sandbox ingress. No callback body is logged or returned.
const reply = status => new Response(null, {status, headers:{'cache-control':'no-store'}});
export function createNoticeHandler({adapter,findOrder,settle}) {
 return async bytes => {
   const event=adapter.readNotice(bytes);
   if(!event) return reply(400);
   try {
     const orderId=await findOrder(event.merchantId,event.providerRef);
     if(!orderId) return reply(404);
     if(event.state==='not_paid') return reply(200);
     const result=await settle({
       orderId,provider:'newebpay',merchant:event.merchantId,environment:'production',
       providerTransaction:event.transactionId,currency:event.currency,amountMinor:event.amount*100,
     });
     return reply(result==='credited'||result==='duplicate' ? 200 : result==='conflict' ? 409 : 503);
   } catch { return reply(503); }
 };
}
