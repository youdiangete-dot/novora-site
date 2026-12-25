"use client";
import {useI18n} from "../lib/i18n/client";
import {useEffect,useState} from "react";
type Order={reference:string;designReference?:string;amountMinor:number;currency:string;createdAt:string;state:string};
type Orders={jewelry:Order[];credits:Order[]};
export default function MemberOrders(){
 const {locale}=useI18n();const t=(a:string,b:string)=>locale==="zh-TW"?a:b;
 const [data,setData]=useState<Orders|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{let active=true;fetch("/api/membership/orders",{cache:"no-store",credentials:"same-origin"}).then(async r=>{if(!r.ok)throw Error();const x=await r.json();if(!Array.isArray(x.jewelry)||!Array.isArray(x.credits))throw Error();if(active)setData(x);}).catch(()=>{if(active)setError(true);});return()=>{active=false};},[]);
 function list(rows:Order[],credit:boolean){
   if(!rows.length)return <p>{t("尚無紀錄。","No records yet.")}</p>;
   return <ul style={{listStyle:"none",padding:0}}>{rows.map(o=><li key={o.reference} style={{borderBottom:"1px solid #ddd",padding:"1rem 0",overflowWrap:"anywhere"}}>
     <strong>{o.reference}</strong><br/>
     {o.designReference&&<p>{t("設計編號：","Design reference: ")}{o.designReference}</p>}
     <p>{credit?t("設計次數購買","Design credit purchases"):t("珠寶訂單","Jewelry orders")} · {credit?(o.state==="credited"?t("款項與次數已確認","Payment and credits confirmed"):t("尚未確認付款，未入帳","Payment not confirmed; no credits added")):(o.state==="paid"?t("已確認付款；後續工序請聯絡客服","Payment confirmed; contact support for next steps"):t("付款狀態待確認","Payment status pending"))}</p>
     <p>{t("金額：","Amount: ")}{o.currency} {(o.amountMinor/(o.currency==="JPY"?1:o.currency==="KWD"?1000:100)).toLocaleString(locale,{minimumFractionDigits:0,maximumFractionDigits:o.currency==="KWD"?3:2})}</p>
     <time dateTime={o.createdAt}>{new Date(o.createdAt).toLocaleString(locale,{timeZone:"Asia/Taipei"})} {t("（台北時間）","(Taipei time)")}</time>
   </li>)}</ul>;
 }
 return <section aria-labelledby="member-orders-title" style={{marginBlock:"2rem"}}>
   <h2 id="member-orders-title">{t("我的訂單與付款紀錄","My orders and payments")}</h2>
   {error&&<p role="alert">{t("暫時無法讀取訂單，請稍後再試。","Cannot load orders. Try again shortly.")}</p>}
   {!data&&!error&&<p role="status">{t("正在讀取訂單⋯","Loading orders…")}</p>}
   {data&&<><h3>{t("設計次數購買","Design credit purchases")}</h3>{list(data.credits,true)}<h3>{t("珠寶訂單","Jewelry orders")}</h3>{list(data.jewelry,false)}</>}
   <p><a href="/terms">{t("服務條款與退款說明","Terms and refund information")}</a> · <a href="mailto:privacy@novora.design">{t("訂單、售後與退款協助","Order, after-sales and refund support")}</a></p>
 </section>;
}
