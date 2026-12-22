import 'server-only';
import { membershipEnvironmentBound } from './membership-session';

export function readDesignCreditMpgSettings() {
 const { VERCEL_ENV,NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED,NOVORA_MPG_CHECKOUT_ENABLED,
 NOVORA_MPG_SHOP_ORIGIN:shopOrigin,NOVORA_MPG_CALLBACK_ORIGIN:callbackOrigin,
 NOVORA_MPG_MERCHANT:merchantId,NOVORA_MPG_HASHKEY:key,NOVORA_MPG_HASHIV:iv }=process.env;
 if(process.env.NEXT_PUBLIC_SUPABASE_URL!=='https://pzjypjddmrngdnrjbhsw.supabase.co'||
    VERCEL_ENV!=='production'||NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED!=='true'||
    NOVORA_MPG_CHECKOUT_ENABLED!=='true'||!membershipEnvironmentBound()||
    shopOrigin!=='https://www.novora.design'||callbackOrigin!==shopOrigin||!merchantId||!key||!iv) return null;
 return {shopOrigin,callbackOrigin,merchantId,key,iv,enabled:true,environment:'production'};
}
