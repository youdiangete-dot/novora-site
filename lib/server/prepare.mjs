// Called only by the authenticated, same-origin sandbox checkout action.
export function createPrepareHostedCheckout({scope,product,orders,bindReference,adapter,shopOrigin}) {
 if(scope?.environment!=='production'||scope.provider!=='newebpay'||!scope.merchant||
    product?.sku!=='design-one-v1'||product.amountMinor!==13000||product.currency!=='TWD')
   throw Error('invalid checkout scope');
 return async ({memberId,draft,origin}) => {
   if(!memberId||origin!==shopOrigin||!draft?.id||!draft?.revision) return null;
   const order=await orders.createPendingForOwnedDraft(memberId,draft,scope,product);
   if(!order||order.memberId!==memberId||order.draft?.id!==draft.id||
      order.draft?.revision!==draft.revision||order.merchant!==scope.merchant||
      order.environment!=='production'||order.provider!=='newebpay') return null;
   if(order.state==='settled') return {orderId:order.id,state:'settled',checkoutAvailable:false};
   if(order.state!=='pending') return null;
   const providerRef=await bindReference(memberId,order.id,scope.merchant);
   if(!/^[A-F0-9]{20}$/.test(providerRef??'')) return null;
   return {orderId:order.id,state:'pending',amountTwd:130,checkoutAvailable:true,
      hostedPost:adapter.createHostedPost({orderId:order.id,providerRef})};
 };
}

export function browserReturn(request,shopOrigin) {
 const url=new URL(request.url);
 const order=url.searchParams.getAll('order');
 if(request.method!=='POST'||url.origin!==shopOrigin||
    order.length!==1||!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(order[0]))
   return new Response(null,{status:404,headers:{'cache-control':'no-store'}});
 // Ignore form fields; authenticated GET reopens the exact draft, never grants.
 return new Response(null,{status:303,headers:{'cache-control':'private, no-store',
   location:shopOrigin+'/design/brief?resumeDesignOrder='+order[0]}});
}
