"use client";
import {useEffect,useState} from "react";
type Order={reference:string;designReference?:string;amountMinor:number;currency:string;createdAt:string;state:string};
type Orders={jewelry:Order[];credits:Order[]};
export default function MemberOrders(){
 const [data,setData]=useState<Orders|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{let active=true;fetch("/api/membership/orders",{cache:"no-store",credentials:"same-origin"}).then(async r=>{if(!r.ok)throw Error();const x=await r.json();if(!Array.isArray(x.jewelry)||!Array.isArray(x.credits))throw Error();if(active)setData(x);}).catch(()=>{if(active)setError(true);});return()=>{active=false};},[]);
 function list(rows:Order[],credit:boolean){
   if(!rows.length)return <p>尚無紀錄。</p>;
   return <ul style={{listStyle:"none",padding:0}}>{rows.map(o=><li key={o.reference} style={{borderBottom:"1px solid #ddd",padding:"1rem 0",overflowWrap:"anywhere"}}>
     <strong>{o.reference}</strong><br/>
     {o.designReference&&<p>設計編號：{o.designReference}</p>}
     <p>{credit?"設計次數購買":"珠寶訂單"} · {credit?(o.state==="credited"?"款項與次數已確認":"尚未確認付款，未入帳"):(o.state==="paid"?"已確認付款；後續工序請聯絡客服":"付款狀態待確認")}</p>
     <p>金額：{o.currency} {(o.amountMinor/(o.currency==="JPY"?1:o.currency==="KWD"?1000:100)).toLocaleString("zh-TW",{minimumFractionDigits:0,maximumFractionDigits:o.currency==="KWD"?3:2})}</p>
     <time dateTime={o.createdAt}>{new Date(o.createdAt).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"})}（台北時間）</time>
   </li>)}</ul>;
 }
 return <section aria-labelledby="member-orders-title" style={{marginBlock:"2rem"}}>
   <h2 id="member-orders-title">我的訂單與付款紀錄</h2>
   {error&&<p role="alert">暫時無法讀取訂單，請稍後再試。</p>}
   {!data&&!error&&<p role="status">正在讀取訂單⋯</p>}
   {data&&<><h3>設計次數購買</h3>{list(data.credits,true)}<h3>珠寶訂單</h3>{list(data.jewelry,false)}</>}
   <p><a href="/terms">服務條款與退款說明</a> · <a href="mailto:privacy@novora.design">訂單、售後與退款協助</a></p>
 </section>;
}
