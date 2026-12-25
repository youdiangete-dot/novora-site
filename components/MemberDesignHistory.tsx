"use client";
import { useI18n } from "../lib/i18n/client";
import { localizePath } from "../lib/i18n/routing";
import { useEffect, useState } from "react";

type Design = { reference: string; createdAt: string; state: string; canOpen: boolean };

export default function MemberDesignHistory() {
  const { locale } = useI18n();
  const t = (a: string, b: string) => (locale === "zh-TW" ? a : b);
  const [designs, setDesigns] = useState<Design[] | null>(null);
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/membership/designs", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const x = await r.json();
        if (!Array.isArray(x.designs)) throw Error();
        if (active) setDesigns(x.designs);
      })
      .catch(() => {
        if (active) {
          setError(
            t(
              "暫時無法讀取設計紀錄，請重新登入或稍後再試。",
              "Cannot load design history. Sign in again or try later.",
            ),
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function open(reference: string) {
    if (opening) return;
    setOpening(true);
    setError("");
    try {
      const r = await fetch("/api/membership/designs", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      if (!r.ok) throw Error();
      const { href } = await r.json();
      if (href !== "/design/preview/" + encodeURIComponent(reference)) throw Error();
      window.location.assign(localizePath(href, locale));
    } catch {
      setError(
        t(
          "暫時無法開啟該手繪稿，請確認登入狀態或聯絡客服。",
          "Cannot open the sketch. Check your session or contact support.",
        ),
      );
      setOpening(false);
    }
  }

  return (
    <section
      aria-labelledby="member-design-history"
      style={{
        border: "1px solid rgba(120, 110, 96, 0.22)",
        borderRadius: 14,
        background: "linear-gradient(180deg, #fffefb 0%, #f9f5ee 100%)",
        padding: "1.5rem 1.75rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
      }}
    >
      <h2 id="member-design-history" style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600, color: "#223c32" }}>
        {t("我的設計需求紀錄（表單流程）", "My formal design requests")}
      </h2>
      <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.6, color: "#645d53" }}>
        {t(
          "在此查看您透過舊版表單提交的紀錄；手繪稿自提交起開放 10 小時，逾期後請聯絡客服。手繪工作室作品請見上方畫廊。",
          "View requests submitted through the formal brief form. Previews remain open for 10 hours after submission; Sketch Studio pieces stay permanently in the gallery above.",
        )}
      </p>
      {error && (
        <p role="alert" style={{ margin: 0, padding: "0.65rem 0.9rem", borderLeft: "2.5px solid #8c3d2d", background: "#f8efec", color: "#8c3d2d", fontSize: "0.88rem", borderRadius: "0 8px 8px 0" }}>
          {error}
        </p>
      )}
      {!designs && !error && <p role="status" style={{ margin: 0, fontSize: "0.9rem", color: "#645d53" }}>{t("正在讀取設計紀錄⋯", "Loading designs…")}</p>}
      {designs?.length === 0 && <p style={{ margin: 0, fontSize: "0.9rem", color: "#645d53" }}>{t("尚無登入後提交的表單設計。", "No formal brief designs submitted while signed in.")}</p>}
      {designs && designs.length > 0 && (
        <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {designs.map((d) => (
            <li key={d.reference} style={{ padding: "1rem 0", borderTop: "1px solid #e6dfd4" }}>
              <strong style={{ color: "#2c2822" }}>{d.reference}</strong>
              <br />
              <time dateTime={d.createdAt} style={{ fontSize: "0.82rem", color: "#6e6659" }}>
                {new Date(d.createdAt).toLocaleString(locale, { timeZone: "Asia/Taipei" })} {t("（台北時間）", "(Taipei time)")}
              </time>
              <p style={{ margin: "0.4rem 0 0.65rem", fontSize: "0.9rem", color: "#4f483e" }}>
                {d.state === "returned"
                  ? t("本次免費次數已退回", "Free credit returned")
                  : d.state === "delivered"
                    ? t("出稿完成；可用性以預覽頁為準", "Sketch completed; see preview for availability")
                    : t("已提交；請查看目前進度", "Submitted; check progress")}
              </p>
              {d.canOpen ? (
                <button
                  type="button"
                  disabled={opening}
                  onClick={() => void open(d.reference)}
                  style={{ padding: "0.45rem 0.95rem", borderRadius: 8, background: "#223c32", color: "#faf9f7", border: "1px solid #223c32", fontFamily: "inherit", fontSize: "0.84rem", cursor: "pointer" }}
                >
                  {t("查看設計與進度", "View design and progress")}
                </button>
              ) : (
                <span style={{ fontSize: "0.84rem", color: "#6e6659" }}>
                  {d.state === "returned"
                    ? t("如需重試，請前往手繪工作室開始新的設計。", "Start a new design in Sketch Studio to try again.")
                    : t("預覽已逾期或暫未開放。", "Preview expired or unavailable.")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p style={{ margin: 0, fontSize: "0.86rem", color: "#645d53" }}>
        {t("需要協助？", "Need help? ")}
        <a href="mailto:privacy@novora.design" style={{ color: "#223c32", textDecoration: "underline", textUnderlineOffset: "3px" }}>
          {t("聯絡 NOVORA 客服", "Contact NOVORA support")}
        </a>
      </p>
    </section>
  );
}
