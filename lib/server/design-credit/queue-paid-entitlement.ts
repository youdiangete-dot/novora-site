// Pure adapter contract, isolated only. Do not trust a queue message to identify
// whether an entitlement is paid. Resolve a durable brief claim in the database.
export type PaidState='reserved'|'used'|'returned'|'none';
export interface PaidEntitlement {
 classify(briefId:string):Promise<PaidState>;
 reconcile(briefId:string):Promise<'used'|'returned'|'unresolved'>;
}
export interface PaidEntitlementDb{
 claim(briefId:string):Promise<{kind:'free'|'paid';attemptId:string}|null>;
 attempt(briefId:string,attemptId:string):Promise<PaidState>;
 settle(briefId:string,action:'consume'|'return'):Promise<string>;
}
export function paidEntitlements(db:PaidEntitlementDb):PaidEntitlement{
 return {
 async classify(briefId){
 const c=await db.claim(briefId);
 if(!c||c.kind==='free')return 'none';
 const state=await db.attempt(briefId,c.attemptId);
 if(state==='none')throw Error('inconsistent paid claim');
 return state;
 },
 async reconcile(briefId){
 const c=await db.claim(briefId);
 if(c?.kind!=='paid')throw Error('unbound paid attempt');
 const state=await db.attempt(briefId,c.attemptId);
 if(state==='used'||state==='returned')return state;
 if(state!=='reserved')throw Error('inconsistent paid attempt');
 const delivered=await db.settle(briefId,'consume');
 if(delivered==='used')return delivered;
 if(delivered!=='unresolved')throw Error('paid settlement conflict');
 const returned=await db.settle(briefId,'return');
 if(returned==='returned')return returned;
 if(returned==='unresolved')return returned;
 throw Error('paid settlement conflict');
 }
 };
}
