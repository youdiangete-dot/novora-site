"use client";
import { useEffect,useState } from "react";
type Design={reference:string;createdAt:string;state:string;canOpen:boolean};
export default function MemberDesignHistory(){
  const [designs,setDesigns]=useState<Design[]|null>(null);
  const [error,setError]=useState("");
  const [opening,setOpening]=useState(false);
  useEffect(()=>{
    let active=true;
    fetch("/api/membership/designs",{cache:"no-store",credentials:"same-origin"}).then(async r=>{
      if(!r.ok) throw Error();
      const x=await r.json();
      if(!Array.isArray(x.designs)) throw Error();
      if(active) setDesigns(x.designs);
    }).catch(()=>{if(active)setError("暫時無法讀取設計紀錄，請重新登入或稍後再試。");});
    return ()=>{active=false;};
  },[]);
  async function open(reference:string){
    if(opening)return;
    setOpening(true);setError("");
    try{
      const r=await fetch("/api/membership/designs",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference})});
      if(!r.ok)throw Error();
      const {href}=await r.json();
      if(href!=="/design/preview/"+encodeURIComponent(reference))throw Error();
      window.location.assign(href);
    }catch{setError("暫時無法開啟該手繪稿，請確認登入狀態或聯絡客服。");setOpening(false);}
  }
  return <section aria-labelledby="member-design-history" style={{marginBlock:"2rem"}}>
    <h2 id="member-design-history">我的設計紀錄</h2>
    <p>在此查看您登入後提交的設計。手繪稿自提交起開放 10 小時，逾期後請聯絡客服。</p>
    {error&&<p role="alert">{error}</p>}
    {!designs&&!error&&<p role="status">正在讀取設計紀錄⋯</p>}
    {designs?.length===0&&<p>尚無登入後提交的設計。</p>}
    <ul style={{padding:0,listStyle:"none"}}>{designs?.map(d=><li key={d.reference} style={{padding:"1rem 0",borderBottom:"1px solid #ddd"}}>
      <strong>{d.reference}</strong><br/>
      <time dateTime={d.createdAt}>{new Date(d.createdAt).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"})}（台北時間）</time>
      <p>{d.state==="returned"?"本次免費次數已退回":d.state==="delivered"?"出稿完成；可用性以預覽頁為準":"已提交；請查看目前進度"}</p>
      {d.canOpen?<button type="button" className="btn" disabled={opening} onClick={()=>void open(d.reference)}>查看設計與進度</button>:<span>{d.state==="returned"?"如需重試，請開始新的設計需求。":"預覽已逾期或暫未開放。"}</span>}
    </li>)}</ul>
    <p>需要協助？<a href="mailto:privacy@novora.design">聯絡 NOVORA 客服</a></p>
  </section>;
}
