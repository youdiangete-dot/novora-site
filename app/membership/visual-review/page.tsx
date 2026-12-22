"use client";
import {useState} from "react";
export default function OwnerReviewOnce(){
 const [message,setMessage]=useState("僅限已授權的業主舊圖；不會進行重新出圖。");
 const [busy,setBusy]=useState(false);
 async function run(method:"GET"|"POST"){
  if(busy)return;
  setBusy(true);
  try{const r=await fetch("/api/member-visual-review/once",{method,cache:"no-store",credentials:"same-origin"});
   const data=await r.json();
   setMessage(JSON.stringify({status:r.status,...data}));
  }catch{setMessage("連線中斷；請先查詢結果，不要再次執行。");}
  finally{setBusy(false);}
 }
 return <main style={{padding:"3rem"}}><h1>業主手繪稿一次性復審</h1><p role="status">{message}</p><button type="button" disabled={busy} onClick={()=>void run("GET")}>查詢結果</button><button type="button" disabled={busy} onClick={()=>void run("POST")}>復審一次</button></main>
}