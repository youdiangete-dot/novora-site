"use client";
import {useI18n} from "../lib/i18n/client";
import {localizePath} from "../lib/i18n/routing";
import { useEffect,useState } from "react";
type Design={reference:string;createdAt:string;state:string;canOpen:boolean};
export default function MemberDesignHistory(){
 const {locale}=useI18n();const t=(a:string,b:string)=>locale==="zh-TW"?a:b;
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
    }).catch(()=>{if(active)setError(t("暫時無法讀取設計紀錄，請重新登入或稍後再試。","Cannot load design history. Sign in again or try later."));});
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
      window.location.assign(localizePath(href,locale));
    }catch{setError(t("暫時無法開啟該手繪稿，請確認登入狀態或聯絡客服。","Cannot open the sketch. Check your session or contact support."));setOpening(false);}
  }
  return <section aria-labelledby="member-design-history" style={{marginBlock:"2rem"}}>
    <h2 id="member-design-history">{t("我的設計紀錄","My designs")}</h2>
    <p>{t("在此查看您登入後提交的設計。手繪稿自提交起開放 10 小時，逾期後請聯絡客服。","View designs submitted while signed in. Sketches are available for 10 hours after submission; contact support after expiry.")}</p>
    {error&&<p role="alert">{error}</p>}
    {!designs&&!error&&<p role="status">{t("正在讀取設計紀錄⋯","Loading designs…")}</p>}
    {designs?.length===0&&<p>{t("尚無登入後提交的設計。","No designs submitted while signed in.")}</p>}
    <ul style={{padding:0,listStyle:"none"}}>{designs?.map(d=><li key={d.reference} style={{padding:"1rem 0",borderBottom:"1px solid #ddd"}}>
      <strong>{d.reference}</strong><br/>
      <time dateTime={d.createdAt}>{new Date(d.createdAt).toLocaleString(locale,{timeZone:"Asia/Taipei"})} {t("（台北時間）","(Taipei time)")}</time>
      <p>{d.state==="returned"?t("本次免費次數已退回","Free credit returned"):d.state==="delivered"?t("出稿完成；可用性以預覽頁為準","Sketch completed; see preview for availability"):t("已提交；請查看目前進度","Submitted; check progress")}</p>
      {d.canOpen?<button type="button" className="btn" disabled={opening} onClick={()=>void open(d.reference)}>{t("查看設計與進度","View design and progress")}</button>:<span>{d.state==="returned"?t("如需重試，請開始新的設計需求。","Start a new design request to try again."):t("預覽已逾期或暫未開放。","Preview expired or unavailable.")}</span>}
    </li>)}</ul>
    <p>{t("需要協助？","Need help? ")}<a href="mailto:privacy@novora.design">{t("聯絡 NOVORA 客服","Contact NOVORA support")}</a></p>
  </section>;
}
