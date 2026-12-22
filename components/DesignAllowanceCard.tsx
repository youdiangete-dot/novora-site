'use client';
import Link from 'next/link';
export type DesignAllowance = {freeRemaining:number|null;freeState:'available'|'reserved'|'delivered'|'unknown';creditedDesigns:number|null;paidUsable:boolean;purchaseAvailable:boolean;unlimitedTest?:boolean};
export function parseDesignAllowance(x:unknown):DesignAllowance|null {
 if(!x||typeof x!=='object')return null;
 const v=x as Record<string,unknown>;
 if(![null,0,1].includes(v.freeRemaining as null|number)||!['available','reserved','delivered','unknown'].includes(String(v.freeState))||
    (v.creditedDesigns!==null&&(!Number.isSafeInteger(v.creditedDesigns)||Number(v.creditedDesigns)<0))||
    typeof v.paidUsable!=='boolean'||typeof v.purchaseAvailable!=='boolean')return null;
 return v as DesignAllowance;
}
export default function DesignAllowanceCard({allowance,traditional,href,briefPage=false}:{allowance:DesignAllowance|null;traditional:boolean;href:string;briefPage?:boolean}) {
 const t=(zh:string,en:string)=>traditional?zh:en;
 if(allowance?.unlimitedTest===true) return <section aria-label={t('測試帳號','Test account')} style={{border:'1px solid #d7d5c6',background:'#f5f7f0',borderRadius:12,padding:'1rem',margin:'1rem 0'}}><strong>{t('專屬測試帳號：每日出稿次數不限','Private test account: unlimited daily designs')}</strong><p>{t('每次請等目前稿件完成再提交下一次。正常出圖品質、安全及 API 預算保護仍適用。','Finish one design before starting the next. Quality, security and API budget protections remain active.')}</p></section>;
 const exhausted=allowance?.freeState==='delivered';
 const pending=allowance?.freeState==='reserved';
 return <section aria-label={t('設計次數餘額','Design credits')} style={{border:exhausted?'2px solid #a44d43':'1px solid #d7d5c6',background:exhausted?'#fff3ef':'#f5f7f0',borderRadius:12,padding:'1rem',margin:'1rem 0'}}>
  <strong>{t('今日免費設計次數','Today’s free design')}：{allowance?.freeRemaining===0?'0 / 1':allowance?.freeRemaining===1?'1 / 1':t('確認中／暫不可用','Checking / unavailable')}</strong>
  <p>{pending?t('已有設計正在處理中，請等待原稿完成，無需再次扣次。','A design is processing. Wait for it to finish without submitting again.'):exhausted?t('今日免費次數已用完；下次免費次數於台北時間午夜更新。','Today’s free credit is used. It resets at midnight Taipei time.'):t('每位已驗證會員每天可免費出稿一次。','One free design per verified member per day.')}</p>
  {allowance?.creditedDesigns!==null&&allowance?.creditedDesigns!==undefined&&<p>{t('已入帳付費次數','Paid credits recorded')}：{allowance.creditedDesigns}{!allowance.paidUsable&&allowance.creditedDesigns>0?t('（尚未開放使用）',' (not yet available for use)'):''}</p>}
  {exhausted&&<><strong>{t('需要更多設計？','Need another design?')}</strong><p>{t('1 次 NT$130 · 3 次 NT$390 · 5 次 NT$650','1 for NT$130 · 3 for NT$390 · 5 for NT$650')}</p>
    {allowance?.purchaseAvailable?(briefPage?<p>{t('請使用下方 NT$130 付款入口。','Use the NT$130 checkout below.')}</p>:<Link href={href} className="btn">{t('前往設計並購買次數','Continue your design and buy credits')}</Link>):<p>{t('購買尚未開放，現階段不會扣款。','Purchases are not open yet; no payment will be taken.')}</p>}
  </>}
 </section>;
}
