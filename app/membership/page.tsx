"use client";
import Link from "next/link";
import {useI18n} from "../../lib/i18n/client";
import {localizePath} from "../../lib/i18n/routing";
import MemberDesignHistory from "../../components/MemberDesignHistory";
import MemberStudioGallery from "../../components/MemberStudioGallery";
import MemberOrders from "../../components/MemberOrders";
import DesignAllowanceCard,{parseDesignAllowance,type DesignAllowance} from "../../components/DesignAllowanceCard";
import { MEMBER_EMAIL_OTP_PATTERN } from "../../lib/membership-email-otp";
import { useEffect, useState, type FormEvent } from "react";

export default function Membership() {
  const {locale}=useI18n();const zh=locale==="zh-TW";const t=(a:string,b:string)=>zh?a:b;
  const [status, setStatus] = useState<"loading" | "off" | "guest" | "member">("loading");
  const [email, setEmail] = useState("");
  const [displayName,setDisplayName]=useState("");
  const [allowance,setAllowance]=useState<DesignAllowance|null>(null);
  const [code, setCode] = useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [resendUntil,setResendUntil]=useState(0);
  const [now,setNow]=useState(0);
  const remaining=Math.max(0,Math.ceil((resendUntil-now)/1000));
  useEffect(()=>{setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const [authMode,setAuthMode]=useState<"password"|"otp"|"register"|"reset">("password");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [hasDraft, setDraft] = useState(false);
  const [hasStudioDraft, setStudioDraft] = useState(false);
  useEffect(() => {
    try {
      setDraft(Boolean(sessionStorage.getItem("novora_concept_brief")));
      setStudioDraft(Boolean(sessionStorage.getItem("novora_studio_draft_v1:en") || sessionStorage.getItem("novora_studio_draft_v1:zh-TW")));
    } catch {}
    fetch("/api/membership", { cache: "no-store" }).then(async r => {
      if (!r.ok) throw Error();
      const x = await r.json();
      setStatus(!x.enabled ? "off" : x.authenticated ? "member" : "guest");
      if (x.authenticated && typeof x.email === "string") {setEmail(x.email);setDisplayName(typeof x.profile?.name === "string" ? x.profile.name : "");setAllowance(parseDesignAllowance(x.allowance));}
    }).catch(() => { setStatus("off"); });
  }, []);
  async function request(action: "send" | "send-reset" | "verify" | "verify-password" | "password" | "logout") {
    if (busy) return;
    if((action==="send"||action==="send-reset")&&remaining>0)return;
    if(action==="verify-password"&&password!==confirmPassword){setMessage(t("兩次密碼不一致，請重新確認。","Passwords do not match."));return;}
    setBusy(true); setMessage("");
    try {
      const result = await fetch("/api/membership", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, email, code, password }),
      });
      if(!result.ok){const data=await result.json().catch(()=>null);
        if(result.status===429){const stamp=Date.now();setNow(stamp);setResendUntil(stamp+60000);setMessage(t("發送過於頻繁，請稍後再試。請檢查收件匣及垃圾郵件。","Too many requests. Wait before retrying; check your inbox and spam folder."));return;}
        if(data?.code==="invitation_required"){setMessage(t("目前會員註冊僅開放受邀測試帳戶，請聯絡客服。","Membership registration is currently invitation-only. Please contact support."));return;}
        if(data?.code==="email_send_failed"){setMessage(t("郵件服務暫時無法寄送，請稍後再試或聯絡客服。","Email delivery is temporarily unavailable. Try later or contact support."));return;}
        if(data?.code==="password_update_failed"){setMessage(t("密碼未設定成功，請取得新驗證碼再試。","Password was not set. Request a new verification code."));return;}
        throw Error();
      }
      if (action === "logout") { setStatus("guest"); setSent(false); setCode(""); setEmail("");setPassword("");setConfirmPassword("");setAuthMode("password"); setDisplayName("");setAllowance(null); window.dispatchEvent(new Event("novora:member-changed")); }
      if (action === "send"||action==="send-reset") { setSent(true);setCode("");const stamp=Date.now();setNow(stamp);setResendUntil(stamp+60000);setMessage(t("已寄送驗證碼。請使用最新郵件的完整數字，並檢查收件匣與垃圾郵件。","A code was sent. Use the complete code from the latest email; check inbox and spam.")); }
      if (action === "verify"||action==="verify-password"||action==="password") { setStatus("member"); setCode("");setPassword("");setConfirmPassword("");
        void fetch("/api/membership",{cache:"no-store",credentials:"same-origin"}).then(async r=>{if(r.ok){const x=await r.json();setAllowance(parseDesignAllowance(x.allowance));setDisplayName(typeof x.profile?.name==="string"?x.profile.name:"");}}).catch(()=>{});
        window.dispatchEvent(new Event("novora:member-changed")); }
    } catch {
      setMessage(action==="password"?t("登入未完成，請確認電子郵件與密碼。","Sign-in failed. Check your email and password."):action === "verify" || action==="verify-password" ? t("驗證未完成，請確認驗證碼及新密碼，或稍後再試。","Verification failed. Check the code and new password, or try again later.") : t("暫時無法完成，請稍後再試。","Unable to complete the request. Try again shortly."));
    } finally { setBusy(false); }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void request(authMode==="password"?"password":sent?(authMode==="otp"?"verify":"verify-password"):authMode==="reset"?"send-reset":"send"); };
  const switchMode=(mode:typeof authMode)=>{setAuthMode(mode);setSent(false);setCode("");setPassword("");setConfirmPassword("");setMessage("");};
  return (
    <main className="container" lang={locale} style={{ maxWidth: status === "member" ? 880 : 640, paddingBlock: "4rem" }}>
      <h1>{status === "member" ? t("會員中心","My account") : t("登入／註冊","Sign in / Register")}</h1>
      {status === "loading" && <p role="status">{t("正在讀取會員狀態⋯","Checking your account…")}</p>}
      {status === "off" && <p>{t("會員功能尚未開放。您仍可使用既有設計需求流程。","Membership is not available right now. You can still use the existing design request flow.")}</p>}
      {status === "guest" && <>
        <nav aria-label={t("登入選項","Sign-in options")} style={{display:"flex",flexWrap:"wrap",gap:".5rem",marginBottom:"1rem"}}>
          <button type="button" disabled={busy} aria-pressed={authMode==="password"} onClick={()=>switchMode("password")}>{t("密碼登入","Password sign-in")}</button>
          <button type="button" disabled={busy} aria-pressed={authMode==="register"} onClick={()=>switchMode("register")}>{t("註冊／設定密碼","Register / Set password")}</button>
          <button type="button" disabled={busy} aria-pressed={authMode==="reset"} onClick={()=>switchMode("reset")}>{t("忘記密碼","Forgot password")}</button>
          <button type="button" disabled={busy} aria-pressed={authMode==="otp"} onClick={()=>switchMode("otp")}>{t("驗證碼登入","Email code sign-in")}</button>
        </nav>
        <form onSubmit={submit}>
          <p><label htmlFor="member-email">{t("電子郵件","Email")}</label><br/>
          <input id="member-email" type="email" autoComplete="email" value={email} required maxLength={254} readOnly={sent} onChange={e=>setEmail(e.target.value)}/></p>
          {sent&&<p><label htmlFor="member-code">{t("電子郵件驗證碼","Email verification code")}</label><br/>
          <input id="member-code" autoComplete="one-time-code" inputMode="numeric" value={code} required pattern={MEMBER_EMAIL_OTP_PATTERN} onChange={e=>setCode(e.target.value)}/></p>}
          {(authMode==="password"||(sent&&authMode!=="otp"))&&<p><label htmlFor="member-password">{authMode==="password"?t("密碼","Password"):t("新密碼（至少 10 個字元）","New password (at least 10 characters)")}</label><br/>
          <input id="member-password" type="password" autoComplete={authMode==="password"?"current-password":"new-password"} value={password} required minLength={10} maxLength={72} onChange={e=>setPassword(e.target.value)}/></p>}
          {sent&&authMode!=="otp"&&<p><label htmlFor="member-password-confirm">{t("再次輸入新密碼","Confirm new password")}</label><br/><input id="member-password-confirm" type="password" autoComplete="new-password" value={confirmPassword} minLength={10} maxLength={72} required onChange={e=>setConfirmPassword(e.target.value)}/></p>}
          <button type="submit" disabled={busy||(!sent&&authMode!=="password"&&remaining>0)} className="btn">{authMode==="password"?t("登入","Sign in"):sent?(authMode==="otp"?t("驗證並登入","Verify and sign in"):t("驗證並設定密碼","Verify and set password")):t("寄送驗證碼","Send verification code")}</button>
          {sent&&<><button type="button" disabled={busy||remaining>0} onClick={()=>void request(authMode==="reset"?"send-reset":"send")}>{remaining?`${t("重新寄送","Resend")} (${remaining}s)`:t("重新寄送","Resend")}</button> <button type="button" disabled={busy} onClick={()=>switchMode(authMode)}>{t("更換信箱","Change email")}</button></>}
          {!sent&&authMode!=="password"&&remaining>0&&<p role="status">{t("請稍候再寄送","Wait before requesting another code")} ({remaining}s)</p>}
          <p><a href="mailto:privacy@novora.design">{t("收不到郵件？聯絡客服","Not receiving email? Contact support")}</a></p>
        </form>
      </>}
      {status === "member" && <p>{t("已登入","Signed in")}{displayName ? ": "+displayName : ""} {email && <span>({email})</span>} <button type="button" disabled={busy} onClick={() => void request("logout")}>{t("登出","Sign out")}</button></p>}
      <p role="status">{message}</p>
      <p><Link href={localizePath(hasDraft ? "/design/brief" : "/design/start",locale)}>{hasDraft ? t("回到這個分頁的設計草稿","Return to your design draft in this tab") : t("開始設計需求","Start a design")}</Link></p>
      <p><Link href={hasStudioDraft ? `${localizePath("/studio",locale)}?resume=1` : localizePath("/studio",locale)}>{hasStudioDraft ? t("回到手繪工作室繼續創作 →","Return to Sketch Studio →") : t("前往手繪工作室 →","Open Sketch Studio →")}</Link></p>
      {status==="member"&&<><MemberStudioGallery/><MemberDesignHistory/><MemberOrders/></>}
      <h2 id="design-uses">{t("設計次數","Design credits")}</h2>
      {status==="member"&&<DesignAllowanceCard allowance={allowance} traditional={zh} href={localizePath(hasDraft?"/design/brief":"/design/start",locale)}/>} 
      <p>{t("已驗證會員每天可免費出稿一次，台北時間午夜更新。","Verified members receive one free sketch per day, resetting at midnight Taipei time.")}</p>
      <ul><li>{t("1 次","1 design")}: NT$130</li><li>{t("3 次","3 designs")}: NT$390</li><li>{t("5 次","5 designs")}: NT$650</li></ul>
      <p>{t("購買設計次數暫未開放；此頁不會扣款。","Design credit purchases are not yet open; this page will not charge you.")}</p>
    </main>
  );
}
