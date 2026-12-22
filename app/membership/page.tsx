"use client";
import Link from "next/link";
import MemberDesignHistory from "../../components/MemberDesignHistory";
import MemberOrders from "../../components/MemberOrders";
import DesignAllowanceCard,{parseDesignAllowance,type DesignAllowance} from "../../components/DesignAllowanceCard";
import { MEMBER_EMAIL_OTP_PATTERN } from "../../lib/membership-email-otp";
import { useEffect, useState, type FormEvent } from "react";

export default function Membership() {
  const [status, setStatus] = useState<"loading" | "off" | "guest" | "member">("loading");
  const [email, setEmail] = useState("");
  const [displayName,setDisplayName]=useState("");
  const [allowance,setAllowance]=useState<DesignAllowance|null>(null);
  const [code, setCode] = useState("");
  const [password,setPassword]=useState("");
  const [authMode,setAuthMode]=useState<"password"|"otp"|"register"|"reset">("password");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [hasDraft, setDraft] = useState(false);
  useEffect(() => {
    try { setDraft(Boolean(sessionStorage.getItem("novora_concept_brief"))); } catch {}
    fetch("/api/membership", { cache: "no-store" }).then(async r => {
      if (!r.ok) throw Error();
      const x = await r.json();
      setStatus(!x.enabled ? "off" : x.authenticated ? "member" : "guest");
      if (x.authenticated && typeof x.email === "string") {setEmail(x.email);setDisplayName(typeof x.profile?.name === "string" ? x.profile.name : "");setAllowance(parseDesignAllowance(x.allowance));}
    }).catch(() => { setStatus("off"); });
  }, []);
  async function request(action: "send" | "send-reset" | "verify" | "verify-password" | "password" | "logout") {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const result = await fetch("/api/membership", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, email, code, password }),
      });
      if (!result.ok) throw Error();
      if (action === "logout") { setStatus("guest"); setSent(false); setCode(""); setEmail("");setPassword("");setAuthMode("password"); setDisplayName("");setAllowance(null); window.dispatchEvent(new Event("novora:member-changed")); }
      if (action === "send"||action==="send-reset") { setSent(true); setMessage("請將最新郵件裡的完整驗證碼填入此分頁。"); }
      if (action === "verify"||action==="verify-password"||action==="password") { setStatus("member"); setCode("");setPassword("");
        void fetch("/api/membership",{cache:"no-store",credentials:"same-origin"}).then(async r=>{if(r.ok){const x=await r.json();setAllowance(parseDesignAllowance(x.allowance));setDisplayName(typeof x.profile?.name==="string"?x.profile.name:"");}}).catch(()=>{});
        window.dispatchEvent(new Event("novora:member-changed")); }
    } catch {
      setMessage(action==="password"?"登入未完成，請確認電子郵件與密碼。":action === "verify" || action==="verify-password" ? "驗證未完成，請確認驗證碼及新密碼，或稍後再試。" : "暫時無法完成，請稍後再試。");
    } finally { setBusy(false); }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void request(authMode==="password"?"password":sent?(authMode==="otp"?"verify":"verify-password"):authMode==="reset"?"send-reset":"send"); };
  const switchMode=(mode:typeof authMode)=>{setAuthMode(mode);setSent(false);setCode("");setPassword("");setMessage("");};
  return (
    <main className="container" lang="zh-Hant" style={{ maxWidth: 640, paddingBlock: "4rem" }}>
      <h1>{status === "member" ? "會員中心" : "登入／註冊"}</h1>
      {status === "loading" && <p role="status">正在讀取會員狀態⋯</p>}
      {status === "off" && <p>會員功能尚未開放。您仍可使用既有設計需求流程。</p>}
      {status === "guest" && <>
        <nav aria-label="登入選項" style={{display:"flex",flexWrap:"wrap",gap:".5rem",marginBottom:"1rem"}}>
          <button type="button" disabled={busy} aria-pressed={authMode==="password"} onClick={()=>switchMode("password")}>密碼登入</button>
          <button type="button" disabled={busy} aria-pressed={authMode==="register"} onClick={()=>switchMode("register")}>註冊／設定密碼</button>
          <button type="button" disabled={busy} aria-pressed={authMode==="reset"} onClick={()=>switchMode("reset")}>忘記密碼</button>
          <button type="button" disabled={busy} aria-pressed={authMode==="otp"} onClick={()=>switchMode("otp")}>驗證碼登入</button>
        </nav>
        <form onSubmit={submit}>
          <p><label htmlFor="member-email">電子郵件</label><br/>
          <input id="member-email" type="email" autoComplete="email" value={email} required maxLength={254} readOnly={sent} onChange={e=>setEmail(e.target.value)}/></p>
          {sent&&<p><label htmlFor="member-code">電子郵件驗證碼</label><br/>
          <input id="member-code" autoComplete="one-time-code" inputMode="numeric" value={code} required pattern={MEMBER_EMAIL_OTP_PATTERN} onChange={e=>setCode(e.target.value)}/></p>}
          {(authMode==="password"||(sent&&authMode!=="otp"))&&<p><label htmlFor="member-password">{authMode==="password"?"密碼":"新密碼（至少 10 個字元）"}</label><br/>
          <input id="member-password" type="password" autoComplete={authMode==="password"?"current-password":"new-password"} value={password} required minLength={10} maxLength={72} onChange={e=>setPassword(e.target.value)}/></p>}
          <button type="submit" disabled={busy} className="btn">{authMode==="password"?"登入":sent?(authMode==="otp"?"驗證並登入":"驗證並設定密碼"):"寄送驗證碼"}</button>
          {sent&&<button type="button" disabled={busy} onClick={()=>switchMode(authMode)}>重新寄送／更換信箱</button>}
        </form>
      </>}
      {status === "member" && <p>已登入{displayName ? "："+displayName : ""}。{email && <span>（{email}）</span>} <button type="button" disabled={busy} onClick={() => void request("logout")}>登出</button></p>}
      <p role="status">{message}</p>
      <p><Link href={hasDraft ? "/design/brief" : "/design/start"}>{hasDraft ? "回到這個分頁的設計草稿" : "開始設計需求"}</Link></p>
      {status==="member"&&<><MemberDesignHistory/><MemberOrders/></>}
      <h2 id="design-uses">設計次數</h2>
      {status==="member"&&<DesignAllowanceCard allowance={allowance} traditional={true} href={hasDraft?"/design/brief":"/design/start"}/>} 
      <p>已驗證會員每天可免費出稿一次，台北時間午夜更新。</p>
      <ul><li>1 次：NT$130</li><li>3 次：NT$390</li><li>5 次：NT$650</li></ul>
      <p>購買設計次數暫未開放；此頁不會扣款。</p>
    </main>
  );
}
