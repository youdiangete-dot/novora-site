import type {HostedPost} from './mpg.mjs';
import type {CreditCheckoutRepository} from './design-credit-checkout';
export function createPrepareHostedCheckout(input: {
 scope: Parameters<CreditCheckoutRepository['createPendingForOwnedDraft']>[2];
 product: Parameters<CreditCheckoutRepository['createPendingForOwnedDraft']>[3];
 orders: Pick<CreditCheckoutRepository,'createPendingForOwnedDraft'>;
 bindReference(memberId: string,orderId: string,merchant:string): Promise<string|null>;
 adapter:{createHostedPost(input:{orderId:string;providerRef:string}):HostedPost};
 shopOrigin: string;
}): (input: {memberId:string;draft:{id:string;revision:string};origin:string}) => Promise<{
 orderId:string; state:'pending'|'settled'; checkoutAvailable:boolean; amountTwd?:number; hostedPost?:HostedPost;
}|null>;
export function browserReturn(request:Request,shopOrigin:string):Response;
