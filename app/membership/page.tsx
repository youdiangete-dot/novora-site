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
  async function request(action: "send" | "verify" | "logout") {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const result = await fetch("/api/membership", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, email, code }),
      });
      if (!result.ok) throw Error();
      if (action === "logout") { setStatus("guest"); setSent(false); setCode(""); setEmail(""); setDisplayName("");setAllowance(null); window.dispatchEvent(new Event("novora:member-changed")); }
      if (action === "send") { setSent(true); setMessage("請將最新郵件裡的完整驗證碼填入此分頁。"); }
      if (action === "verify") { setStatus("member"); setCode("");
        void fetch("/api/membership",{cache:"no-store",credentials:"same-origin"}).then(async r=>{if(r.ok){const x=await r.json();setAllowance(parseDesignAllowance(x.allowance));setDisplayName(typeof x.profile?.name==="string"?x.profile.name:"");}}).catch(()=>{});
        window.dispatchEvent(new Event("novora:member-changed")); }
    } catch {
      setMessage(action === "verify" ? "驗證未完成，請確認驗證碼或稍後再試。" : "暫時無法完成，請稍後再試。");
    } finally { setBusy(false); }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void request(sent ? "verify" : "send"); };
  return (
    <main className="container" lang="zh-Hant" style={{ maxWidth: 640, paddingBlock: "4rem" }}>
      <h1>{status === "member" ? "會員中心" : "登入／註冊"}</h1>
      {status === "loading" && <p role="status">正在讀取會員狀態⋯</p>}
      {status === "off" && <p>會員功能尚未開放。您仍可使用既有設計需求流程。</p>}
      {status === "guest" && <form onSubmit={submit}>
        <label htmlFor="member-email">電子郵件</label>{" "}
        <input id="member-email" type="email" autoComplete="email" value={email}
          required maxLength={254} readOnly={sent} onChange={e => setEmail(e.target.value)} />
        {sent && <p><label htmlFor="member-code">電子郵件驗證碼</label>{" "}
          <input id="member-code" autoComplete="one-time-code" inputMode="numeric" value={code}
            required pattern={MEMBER_EMAIL_OTP_PATTERN} onChange={e => setCode(e.target.value)} /></p>}
        <button type="submit" disabled={busy} className="btn">{sent ? "驗證並登入" : "寄送驗證碼"}</button>
        {sent && <button type="button" disabled={busy} onClick={() => { setSent(false); setCode(""); setMessage(""); }}>更換信箱</button>}
      </form>}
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
