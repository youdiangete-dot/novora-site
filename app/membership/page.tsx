"use client";
import Link from "next/link";
import { useI18n } from "../../lib/i18n/client";
import { localizePath } from "../../lib/i18n/routing";
import MemberDesignHistory from "../../components/MemberDesignHistory";
import MemberStudioGallery from "../../components/MemberStudioGallery";
import MemberCadOrders from "../../components/MemberCadOrders";
import MemberOrders from "../../components/MemberOrders";
import DesignAllowanceCard, { parseDesignAllowance, type DesignAllowance } from "../../components/DesignAllowanceCard";
import { MEMBER_EMAIL_OTP_PATTERN } from "../../lib/membership-email-otp";
import { getStudioPricing } from "../../lib/studio/pricing";
import { useEffect, useState, type FormEvent } from "react";
import styles from "./membership.module.css";

export default function Membership() {
  const { locale } = useI18n();
  const zh = locale === "zh-TW";
  const pricing = getStudioPricing(zh ? "zh-TW" : "en");
  const t = (a: string, b: string) => (zh ? a : b);
  const [status, setStatus] = useState<"loading" | "off" | "guest" | "member">("loading");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [allowance, setAllowance] = useState<DesignAllowance | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resendUntil, setResendUntil] = useState(0);
  const [now, setNow] = useState(0);
  const remaining = Math.max(0, Math.ceil((resendUntil - now) / 1000));
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [authMode, setAuthMode] = useState<"password" | "otp" | "register" | "reset">("password");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isErrorMsg, setIsErrorMsg] = useState(false);
  const [hasDraft, setDraft] = useState(false);
  const [hasStudioDraft, setStudioDraft] = useState(false);
  const [twdPackCheckoutEnabled, setTwdPackCheckoutEnabled] = useState(false);
  const [packBusySku, setPackBusySku] = useState<string | null>(null);
  const [packStatusMsg, setPackStatusMsg] = useState<string | null>(null);
  const [packErrorMsg, setPackErrorMsg] = useState<string | null>(null);

  function applyMembershipSnapshot(x: {
    email?: unknown;
    profile?: { name?: unknown } | null;
    allowance?: unknown;
    packCheckout?: { twdEnabled?: unknown } | null;
  }) {
    if (typeof x.email === "string") setEmail(x.email);
    setDisplayName(typeof x.profile?.name === "string" ? x.profile.name : "");
    setAllowance(parseDesignAllowance(x.allowance));
    setTwdPackCheckoutEnabled(Boolean(x.packCheckout?.twdEnabled));
  }

  useEffect(() => {
    try {
      setDraft(Boolean(sessionStorage.getItem("novora_concept_brief")));
      const hasAnyStudioDraft = Boolean(
        sessionStorage.getItem("novora_studio_draft_v1:en:guest") ||
        sessionStorage.getItem("novora_studio_draft_v1:zh-TW:guest") ||
        sessionStorage.getItem("novora_studio_draft_v1:en") ||
        sessionStorage.getItem("novora_studio_draft_v1:zh-TW"),
      );
      setStudioDraft(hasAnyStudioDraft);
    } catch {}
    fetch("/api/membership", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const x = await r.json();
        setStatus(!x.enabled ? "off" : x.authenticated ? "member" : "guest");
        if (x.authenticated && typeof x.email === "string") {
          applyMembershipSnapshot(x);
        }
      })
      .catch(() => {
        setStatus("off");
      });
  }, []);

  useEffect(() => {
    if (status !== "member") return;
    const params = new URLSearchParams(window.location.search);
    const packOrder = params.get("packOrder");
    if (!packOrder) return;
    let active = true;
    const poll = async (attempt = 0) => {
      try {
        const res = await fetch(`/api/studio-packs/status?order=${encodeURIComponent(packOrder)}`, { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = await res.json();
        if (!active) return;
        if (json.status === "paid") {
          setPackStatusMsg(
            t(
              `✓ 付款已確認，已入帳 ${json.unitsGranted} 次手繪額度（可用 ${json.unitsRemaining} 次）。`,
              `✓ Payment confirmed — ${json.unitsGranted} sketch credits added (${json.unitsRemaining} remaining).`,
            ),
          );
          const refreshed = await fetch("/api/membership", { cache: "no-store" });
          if (refreshed.ok && active) {
            const mx = await refreshed.json();
            setAllowance(parseDesignAllowance(mx.allowance));
          }
          return;
        }
        if (json.status === "pending" && attempt < 6) {
          setPackStatusMsg(
            t(
              "正在等待金流伺服器回執確認中，請稍候幾秒（勿重複付款）…",
              "Waiting for payment server confirmation — please wait a moment (do not pay again)…",
            ),
          );
          window.setTimeout(() => void poll(attempt + 1), 2500);
        }
      } catch {
        // Ignore transient status polling error.
      }
    };
    void poll();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function startTwdPackCheckout(sku: string) {
    if (packBusySku) return;
    setPackBusySku(sku);
    setPackErrorMsg(null);
    setPackStatusMsg(null);
    try {
      const res = await fetch("/api/studio-packs/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sku, locale }),
      });
      const json = await res.json();
      if (!res.ok || !json.hostedPost?.action || !json.hostedPost?.fields) {
        setPackErrorMsg(json.error || t("目前無法建立結帳單，請稍後再試。", "Unable to start checkout right now."));
        return;
      }
      const form = document.createElement("form");
      form.method = "POST";
      form.action = json.hostedPost.action;
      for (const [k, v] of Object.entries(json.hostedPost.fields as Record<string, string>)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = String(v);
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch {
      setPackErrorMsg(t("連線異常，未建立任何扣款，請稍後再試。", "Network error — no charge was created."));
    } finally {
      setPackBusySku(null);
    }
  }

  async function request(action: "send" | "send-reset" | "verify" | "verify-password" | "password" | "logout") {
    if (busy) return;
    if ((action === "send" || action === "send-reset") && remaining > 0) return;
    if (action === "verify-password" && password !== confirmPassword) {
      setIsErrorMsg(true);
      setMessage(t("兩次密碼不一致，請重新確認。", "Passwords do not match."));
      return;
    }
    setBusy(true);
    setMessage("");
    setIsErrorMsg(false);
    try {
      const result = await fetch("/api/membership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email, code, password }),
      });
      if (!result.ok) {
        const data = await result.json().catch(() => null);
        setIsErrorMsg(true);
        if (result.status === 429) {
          const stamp = Date.now();
          setNow(stamp);
          setResendUntil(stamp + 60000);
          setMessage(t("發送過於頻繁，請稍後再試。請檢查收件匣及垃圾郵件。", "Too many requests. Wait before retrying; check your inbox and spam folder."));
          return;
        }
        if (data?.code === "invitation_required") {
          setMessage(t("目前會員註冊僅開放受邀測試帳戶，請聯絡客服。", "Membership registration is currently invitation-only. Please contact support."));
          return;
        }
        if (data?.code === "email_send_failed") {
          setMessage(t("郵件服務暫時無法寄送，請稍後再試或聯絡客服。", "Email delivery is temporarily unavailable. Try later or contact support."));
          return;
        }
        if (data?.code === "password_update_failed") {
          setMessage(t("密碼未設定成功，請取得新驗證碼再試。", "Password was not set. Request a new verification code."));
          return;
        }
        throw Error();
      }
      if (action === "logout") {
        setStatus("guest");
        setSent(false);
        setCode("");
        setEmail("");
        setPassword("");
        setConfirmPassword("");
        setAuthMode("password");
        setDisplayName("");
        setAllowance(null);
        setTwdPackCheckoutEnabled(false);
        setPackStatusMsg(null);
        setPackErrorMsg(null);
        window.dispatchEvent(new Event("novora:member-changed"));
      }
      if (action === "send" || action === "send-reset") {
        setSent(true);
        setCode("");
        const stamp = Date.now();
        setNow(stamp);
        setResendUntil(stamp + 60000);
        setIsErrorMsg(false);
        setMessage(t("已寄送驗證碼。請使用最新郵件的完整數字，並檢查收件匣與垃圾郵件。", "A code was sent. Use the complete code from the latest email; check inbox and spam."));
      }
      if (action === "verify" || action === "verify-password" || action === "password") {
        setStatus("member");
        setCode("");
        setPassword("");
        setConfirmPassword("");
        void fetch("/api/membership", { cache: "no-store", credentials: "same-origin" })
          .then(async (r) => {
            if (r.ok) {
              const x = await r.json();
              applyMembershipSnapshot(x);
            }
          })
          .catch(() => {});
        window.dispatchEvent(new Event("novora:member-changed"));
      }
    } catch {
      setIsErrorMsg(true);
      setMessage(
        action === "password"
          ? t("登入未完成，請確認電子郵件與密碼。", "Sign-in failed. Check your email and password.")
          : action === "verify" || action === "verify-password"
            ? t("驗證未完成，請確認驗證碼及新密碼，或稍後再試。", "Verification failed. Check the code and new password, or try again later.")
            : t("暫時無法完成，請稍後再試。", "Unable to complete the request. Try again shortly."),
      );
    } finally {
      setBusy(false);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void request(
      authMode === "password"
        ? "password"
        : sent
          ? authMode === "otp"
            ? "verify"
            : "verify-password"
          : authMode === "reset"
            ? "send-reset"
            : "send",
    );
  };

  const switchMode = (mode: typeof authMode) => {
    setAuthMode(mode);
    setSent(false);
    setCode("");
    setPassword("");
    setConfirmPassword("");
    setMessage("");
    setIsErrorMsg(false);
  };

  const studioHref = hasStudioDraft ? `${localizePath("/studio", locale)}?resume=1` : localizePath("/studio", locale);

  return (
    <main className={styles.page} data-locale={locale} lang={locale}>
      <div className={`${styles.shell} ${status === "member" ? styles.shellMember : ""}`}>
        <header className={styles.head}>
          <p className={styles.eyebrow}>NOVORA Studio</p>
          <h1 className={styles.title}>{status === "member" ? t("會員中心", "My Account") : t("登入／註冊", "Sign in / Register")}</h1>
        </header>

        {status === "loading" && (
          <div className={styles.card}>
            <p role="status" className={styles.creditsCopy}>{t("正在讀取會員狀態⋯", "Checking your account…")}</p>
          </div>
        )}

        {status === "off" && (
          <div className={styles.card}>
            <p className={styles.creditsCopy}>
              {t("會員功能暫時無法使用，您仍可先瀏覽手繪工作室靈感。", "Membership is temporarily unavailable right now. You can still browse inspiration in Sketch Studio.")}
            </p>
            <div className={styles.ctaStrip}>
              <Link href={studioHref} className={styles.btnPrimary}>
                {t("前往手繪工作室 →", "Open Sketch Studio →")}
              </Link>
            </div>
          </div>
        )}

        {status === "guest" && (
          <section className={styles.card} aria-label={t("會員登入表單", "Member sign-in form")}>
            <nav aria-label={t("登入選項", "Sign-in options")} className={styles.modeTabs}>
              <button type="button" className={`${styles.modeTab} ${authMode === "password" ? styles.modeTabActive : ""}`} disabled={busy} aria-pressed={authMode === "password"} onClick={() => switchMode("password")}>
                {t("密碼登入", "Password sign-in")}
              </button>
              <button type="button" className={`${styles.modeTab} ${authMode === "register" ? styles.modeTabActive : ""}`} disabled={busy} aria-pressed={authMode === "register"} onClick={() => switchMode("register")}>
                {t("註冊／設定密碼", "Register / Set password")}
              </button>
              <button type="button" className={`${styles.modeTab} ${authMode === "reset" ? styles.modeTabActive : ""}`} disabled={busy} aria-pressed={authMode === "reset"} onClick={() => switchMode("reset")}>
                {t("忘記密碼", "Forgot password")}
              </button>
              <button type="button" className={`${styles.modeTab} ${authMode === "otp" ? styles.modeTabActive : ""}`} disabled={busy} aria-pressed={authMode === "otp"} onClick={() => switchMode("otp")}>
                {t("驗證碼登入", "Email code sign-in")}
              </button>
            </nav>

            <form onSubmit={submit} className={styles.form}>
              <div className={styles.field}>
                <label htmlFor="member-email" className={styles.label}>{t("電子郵件", "Email")}</label>
                <input id="member-email" className={styles.input} type="email" autoComplete="email" value={email} required maxLength={254} readOnly={sent} onChange={(e) => setEmail(e.target.value)} />
              </div>

              {sent && (
                <div className={styles.field}>
                  <label htmlFor="member-code" className={styles.label}>{t("電子郵件驗證碼", "Email verification code")}</label>
                  <input id="member-code" className={styles.input} autoComplete="one-time-code" inputMode="numeric" value={code} required pattern={MEMBER_EMAIL_OTP_PATTERN} onChange={(e) => setCode(e.target.value)} />
                </div>
              )}

              {(authMode === "password" || (sent && authMode !== "otp")) && (
                <div className={styles.field}>
                  <label htmlFor="member-password" className={styles.label}>
                    {authMode === "password" ? t("密碼", "Password") : t("新密碼（至少 10 個字元）", "New password (at least 10 characters)")}
                  </label>
                  <input id="member-password" className={styles.input} type="password" autoComplete={authMode === "password" ? "current-password" : "new-password"} value={password} required minLength={10} maxLength={72} onChange={(e) => setPassword(e.target.value)} />
                </div>
              )}

              {sent && authMode !== "otp" && (
                <div className={styles.field}>
                  <label htmlFor="member-password-confirm" className={styles.label}>{t("再次輸入新密碼", "Confirm new password")}</label>
                  <input id="member-password-confirm" className={styles.input} type="password" autoComplete="new-password" value={confirmPassword} minLength={10} maxLength={72} required onChange={(e) => setConfirmPassword(e.target.value)} />
                </div>
              )}

              <div className={styles.btnRow}>
                <button type="submit" disabled={busy || (!sent && authMode !== "password" && remaining > 0)} className={styles.btnPrimary}>
                  {authMode === "password"
                    ? t("登入", "Sign in")
                    : sent
                      ? authMode === "otp"
                        ? t("驗證並登入", "Verify and sign in")
                        : t("驗證並設定密碼", "Verify and set password")
                      : t("寄送驗證碼", "Send verification code")}
                </button>
                {sent && (
                  <>
                    <button type="button" className={styles.btnOutline} disabled={busy || remaining > 0} onClick={() => void request(authMode === "reset" ? "send-reset" : "send")}>
                      {remaining ? `${t("重新寄送", "Resend")} (${remaining}s)` : t("重新寄送", "Resend")}
                    </button>
                    <button type="button" className={styles.btnOutline} disabled={busy} onClick={() => switchMode(authMode)}>
                      {t("更換信箱", "Change email")}
                    </button>
                  </>
                )}
              </div>

              {!sent && authMode !== "password" && remaining > 0 && (
                <p role="status" className={styles.noteSmall}>{t("請稍候再寄送", "Wait before requesting another code")} ({remaining}s)</p>
              )}

              {message && (
                <p role="status" className={isErrorMsg ? styles.statusMsgWarn : styles.statusMsg}>{message}</p>
              )}

              <p className={styles.supportLink}>
                <a href="mailto:privacy@novora.design">{t("收不到郵件？聯絡客服", "Not receiving email? Contact support")}</a>
              </p>
            </form>
          </section>
        )}

        {status === "member" && (
          <section className={styles.card}>
            <div className={styles.memberBar}>
              <div className={styles.memberMeta}>
                <strong>{t("已登入", "Signed in")}</strong>
                {displayName ? `: ${displayName}` : ""}
                {email && <span className={styles.memberEmail}> ({email})</span>}
              </div>
              <button type="button" className={styles.btnOutline} disabled={busy} onClick={() => void request("logout")}>
                {t("登出", "Sign out")}
              </button>
            </div>
            {message && (
              <p role="status" className={isErrorMsg ? styles.statusMsgWarn : styles.statusMsg}>{message}</p>
            )}
            <div className={styles.ctaStrip}>
              <Link href={studioHref} className={styles.btnPrimary}>
                {hasStudioDraft ? t("回到手繪工作室繼續創作 →", "Return to Sketch Studio →") : t("前往手繪工作室 →", "Open Sketch Studio →")}
              </Link>
              {hasDraft && (
                <Link href={localizePath("/design/brief", locale)} className={styles.btnOutline}>
                  {t("回到這個分頁的設計草稿", "Return to your design draft")}
                </Link>
              )}
            </div>
          </section>
        )}

        {status !== "member" && (
          <div className={styles.ctaStrip}>
            <Link href={studioHref} className={styles.btnOutline}>
              {hasStudioDraft ? t("回到手繪工作室繼續創作 →", "Return to Sketch Studio →") : t("先逛逛手繪工作室 →", "Explore Sketch Studio →")}
            </Link>
            {hasDraft && (
              <Link href={localizePath("/design/brief", locale)} className={styles.btnOutline}>
                {t("回到這個分頁的設計草稿", "Return to your design draft")}
              </Link>
            )}
          </div>
        )}

        {status === "member" && (
          <>
            <MemberStudioGallery />
            <MemberCadOrders />
            <MemberDesignHistory />
            <MemberOrders />
          </>
        )}

        <section className={styles.creditsCard} aria-labelledby="design-uses">
          <h2 id="design-uses" className={styles.creditsHeading}>{t("設計次數與免費試用規則", "Free Trial & Sketch Credits")}</h2>
          {status === "member" && (
            <DesignAllowanceCard allowance={allowance} traditional={zh} href={localizePath("/studio", locale)} />
          )}
          <p className={styles.creditsCopy}>
            {t(
              "新會員註冊 7 天內享最多 3 份免費專屬手繪稿（每日限 1 份，台北時間午夜更新）；每張手繪稿皆含 3 次免費微調，並永久保存於上方畫廊供下載與郵件備份。",
              "New verified members receive up to 3 free bespoke hand sketches within 7 days (1/day, resetting at midnight Taipei time). Each sketch includes 3 free refinements and permanent gallery storage with PNG download and email backup.",
            )}
          </p>
          <ul className={styles.packGrid}>
            {pricing.packs.map((pack) => {
              const canBuyTwdPack = zh && status === "member" && twdPackCheckoutEnabled;
              return (
                <li
                  key={pack.sku}
                  className={`${styles.packItem} ${canBuyTwdPack ? styles.packItemInteractive : ""}`}
                >
                  <span className={styles.packCount}>{pack.label}</span>
                  <span className={styles.packPrice}>{pack.price}</span>
                  {canBuyTwdPack ? (
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      style={{ marginTop: "0.5rem", width: "100%", padding: "0.48rem 0.7rem", fontSize: "0.82rem" }}
                      disabled={packBusySku !== null}
                      onClick={() => void startTwdPackCheckout(pack.sku)}
                    >
                      {packBusySku === pack.sku ? "前往藍新結帳…" : `立即購買 ${pack.price}`}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {packStatusMsg ? <p role="status" className={styles.statusMsg}>{packStatusMsg}</p> : null}
          {packErrorMsg ? <p role="alert" className={styles.statusMsgWarn}>{packErrorMsg}</p> : null}
          <p className={styles.noteSmall}>
            {zh && status === "member" && twdPackCheckoutEnabled
              ? `加購包以${pricing.currencyLabel}透過藍新金流一次付款（無自動續約，可重複購買）；正式 CAD 建模另計 ${pricing.cadPriceFrom}（${pricing.cadComplexityNote}）。`
              : t(
                  `加購包以${pricing.currencyLabel}計價；正式 CAD 建模另計 ${pricing.cadPriceFrom}（${pricing.cadComplexityNote}）。請先登入會員後進行線上加購。`,
                  `Optional sketch packs are billed in ${pricing.currencyLabel}. Castable 3D CAD is ${pricing.cadPriceFrom} (${pricing.cadComplexityNote}). North America USD online checkout (Stripe) is coming soon; this page will not charge you.`,
                )}
          </p>
        </section>
      </div>
    </main>
  );
}
