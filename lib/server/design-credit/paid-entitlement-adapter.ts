import 'server-only';
import {paidEntitlements,type PaidState} from './queue-paid-entitlement';
import {membershipEnvironmentBound} from '../membership-session';
import {createSupabaseAdminClientOrNull} from '../supabase';
export function isolatedPaidEnabled(){
 return membershipEnvironmentBound()&&((process.env.VERCEL_ENV==='preview'&&process.env.NOVORA_ISOLATED_PAID_CONSUME_ENABLED==='true')||(process.env.VERCEL_ENV==='production'&&process.env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED==='true'&&process.env.NOVORA_FORMAL_PAID_CONSUME_ENABLED==='true'));
}
function db(){
 if(!isolatedPaidEnabled())throw Error('isolated only');
 const c=createSupabaseAdminClientOrNull();if(!c)throw Error('database unavailable');return c;
}
export const isolatedEntitlements=paidEntitlements({
 async claim(briefId){
 const {data,error}=await db().from('novora_sketch_entitlement_claim').select('entitlement_kind,attempt_id').eq('brief_id',briefId).maybeSingle();
 if(error)throw Error('claim unavailable');
 if(!data)return null;
 if(data.entitlement_kind!=='free'&&data.entitlement_kind!=='paid')throw Error('invalid claim');
 return {kind:data.entitlement_kind,attemptId:data.attempt_id};
 },
 async attempt(briefId,attemptId){
 const {data,error}=await db().from('novora_credit_attempt').select('state').eq('id',attemptId).eq('brief_id',briefId).maybeSingle();
 if(error)throw Error('attempt unavailable');if(!data)return 'none';
 if(!['reserved','used','returned'].includes(data.state))throw Error('invalid state');
 return data.state as PaidState;
 },
 async settle(briefId,action){
 const {data,error}=await db().rpc('novora_credit_settle_brief',{p_brief:briefId,p_action:action});
 if(error||typeof data!=='string')throw Error('settlement unavailable');
 return data;
 }
});
