// NDNF-1.2.6 §§4.1, 4.2. NOVORA production only, never import into client bundles.
import {createCipheriv, createDecipheriv, createHash, timingSafeEqual} from 'node:crypto';
const VERSION='2.3', AMOUNT=130;
const ACTION='https://core.newebpay.com/MPG/mpg_gateway';
const REF=/^[A-Za-z0-9_]{1,30}$/;
function exactOrigin(raw) {
 const u=new URL(raw);
 if (u.protocol!=='https:' || u.origin!==raw) throw Error('invalid HTTPS origin');
 return raw;
}
export function createMpgSandbox(settings) {
 if (settings.enabled!==true || settings.environment!=='production' ||
     !/^[A-Za-z0-9]{1,15}$/.test(settings.merchantId??'') ||
     !/^[\x21-\x7e]{32}$/.test(settings.key??'') || !/^[\x21-\x7e]{16}$/.test(settings.iv??''))
   throw Error('invalid production settings');
 const {merchantId,key,iv}=settings;
 const shop=exactOrigin(settings.shopOrigin), callback=exactOrigin(settings.callbackOrigin);
 if(shop!=='https://www.novora.design'||callback!==shop) throw Error('production origin required');
 const notify=callback+'/api/newebpay/controlled/notify';
 const hash=hex=>createHash('sha256').update('HashKey='+key+'&'+hex+'&HashIV='+iv,'utf8').digest();
 return {
  createHostedPost({orderId,providerRef,now=Date.now()}) {
   if(!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(orderId??'') || !REF.test(providerRef??'') || !Number.isSafeInteger(now) || now<=0)
     throw Error('invalid production order');
   const returnUrl=shop+'/api/design-credit/return?order='+orderId;
   const backUrl=shop+'/design/brief?resumeDesignOrder='+orderId;
   if([returnUrl,backUrl,notify].some(u=>u.length>200)) throw Error('callback URL too long');
   const plain=new URLSearchParams({
     MerchantID:merchantId, RespondType:'JSON', TimeStamp:String(Math.floor(now/1000)),
     Version:VERSION, MerchantOrderNo:providerRef, Amt:String(AMOUNT), ItemDesc:'NOVORA 設計草稿一次',
     CREDIT:'1', InstFlag:'0', CreditRed:'0', NotifyURL:notify, ReturnURL:returnUrl, ClientBackURL:backUrl,
   }).toString();
   const cipher=createCipheriv('aes-256-cbc',Buffer.from(key),Buffer.from(iv));
   const TradeInfo=Buffer.concat([cipher.update(plain,'utf8'),cipher.final()]).toString('hex');
   return {action:ACTION,method:'POST',fields:{MerchantID:merchantId,Version:VERSION,EncryptType:'0',TradeInfo,TradeSha:hash(TradeInfo).toString('hex').toUpperCase()}};
  },
  readNotice(bytes) {
   try {
    const form=new URLSearchParams(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    for(const name of ['Status','MerchantID','Version','EncryptType','TradeInfo','TradeSha'])
      if(form.getAll(name).length>1) return null;
    const hex=form.get('TradeInfo')??'', digest=form.get('TradeSha')??'';
    if(form.get('MerchantID')!==merchantId || form.get('Version')!==VERSION ||
       ![null,'0'].includes(form.get('EncryptType')) || !/^(?:[\da-f]{32})+$/i.test(hex) ||
       !/^[\da-f]{64}$/i.test(digest) || !timingSafeEqual(hash(hex),Buffer.from(digest,'hex'))) return null;
    const d=createDecipheriv('aes-256-cbc',Buffer.from(key),Buffer.from(iv));
    const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat([d.update(Buffer.from(hex,'hex')),d.final()])));
    if(typeof payload?.Status!=='string'||!payload.Status||payload.Status!==form.get('Status')) return null;
    const row=payload.Result;
    if(!row||row.MerchantID!==merchantId||!REF.test(row.MerchantOrderNo??'')||![130,'130'].includes(row.Amt)) return null;
    if(payload.Status!=='SUCCESS') return {state:'not_paid',merchantId,providerRef:row.MerchantOrderNo};
    if(row.PaymentType!=='CREDIT'||row.RespondCode!=='00'||typeof row.TradeNo!=='string'||
       !/^[a-z0-9]{1,20}$/i.test(row.TradeNo)||!['CREDIT','FOREIGN',undefined].includes(row.PaymentMethod)) return null;
    return {state:'paid',merchantId,providerRef:row.MerchantOrderNo,transactionId:row.TradeNo,currency:'TWD',amount:AMOUNT};
   } catch { return null; }
  },
 };
}
