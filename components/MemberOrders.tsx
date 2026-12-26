"use client";
import { useI18n } from "../lib/i18n/client";
import { localizePath } from "../lib/i18n/routing";
import { useEffect, useState } from "react";

type Order = {
  reference: string;
  designReference?: string;
  sku?: string;
  unitsGranted?: number;
  unitsRemaining?: number;
  amountMinor: number;
  currency: string;
  createdAt: string;
  paidAt?: string | null;
  state: string;
};
type Orders = { jewelry: Order[]; credits: Order[] };

export default function MemberOrders() {
  const { locale } = useI18n();
  const t = (a: string, b: string) => (locale === "zh-TW" ? a : b);
  const [data, setData] = useState<Orders | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/membership/orders", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const x = await r.json();
        if (!Array.isArray(x.jewelry) || !Array.isArray(x.credits)) throw Error();
        if (active) setData(x);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  function list(rows: Order[], credit: boolean) {
    if (!rows.length) return <p style={{ margin: 0, fontSize: "0.9rem", color: "#6e6659" }}>{t("尚無紀錄。", "No records yet.")}</p>;
    return (
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {rows.map((o) => (
          <li key={o.reference} style={{ borderTop: "1px solid #e6dfd4", padding: "0.9rem 0", overflowWrap: "anywhere" }}>
            <strong style={{ color: "#2c2822" }}>{o.reference}</strong>
            {o.designReference && (
              <p style={{ margin: "0.25rem 0 0", fontSize: "0.86rem", color: "#554e45" }}>
                {t("設計編號：", "Design reference: ")}
                {o.designReference}
              </p>
            )}
            <p style={{ margin: "0.3rem 0", fontSize: "0.9rem", color: "#4f483e" }}>
              {credit ? t("設計次數購買", "Design credit purchases") : t("珠寶訂單", "Jewelry orders")} ·{" "}
              {credit
                ? o.state === "credited"
                  ? t("款項與次數已確認", "Payment and credits confirmed")
                  : o.state === "refunded"
                    ? t("已退款", "Refunded")
                    : t("尚未確認付款，未入帳", "Payment not confirmed; no credits added")
                : o.state === "paid"
                  ? t("已確認付款；後續工序請聯絡客服", "Payment confirmed; contact support for next steps")
                  : t("付款狀態待確認", "Payment status pending")}
            </p>
            {credit && typeof o.unitsGranted === "number" && (
              <p style={{ margin: "0.2rem 0", fontSize: "0.86rem", color: "#554e45" }}>
                {typeof o.unitsRemaining === "number"
                  ? t(
                      `方案：${o.unitsGranted} 次手繪（剩餘 ${o.unitsRemaining} 次）`,
                      `Pack: ${o.unitsGranted} ${o.unitsGranted === 1 ? "sketch" : "sketches"} (${o.unitsRemaining} remaining)`,
                    )
                  : t(
                      `方案：${o.unitsGranted} 次手繪`,
                      `Pack: ${o.unitsGranted} ${o.unitsGranted === 1 ? "sketch" : "sketches"}`,
                    )}
              </p>
            )}
            <p style={{ margin: "0.2rem 0", fontSize: "0.88rem", color: "#4f483e" }}>
              {t("金額：", "Amount: ")}
              {o.currency} {(o.amountMinor / (o.currency === "JPY" ? 1 : o.currency === "KWD" ? 1000 : 100)).toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: o.currency === "KWD" ? 3 : 2 })}
            </p>
            <time dateTime={o.createdAt} style={{ fontSize: "0.8rem", color: "#6e6659" }}>
              {new Date(o.createdAt).toLocaleString(locale, { timeZone: "Asia/Taipei" })} {t("（台北時間）", "(Taipei time)")}
            </time>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section
      aria-labelledby="member-orders-title"
      style={{
        border: "1px solid rgba(120, 110, 96, 0.22)",
        borderRadius: 14,
        background: "linear-gradient(180deg, #fffefb 0%, #f9f5ee 100%)",
        padding: "1.5rem 1.75rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.85rem",
      }}
    >
      <h2 id="member-orders-title" style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600, color: "#223c32" }}>
        {t("我的訂單與付款紀錄", "My orders and payments")}
      </h2>
      {error && (
        <p role="alert" style={{ margin: 0, padding: "0.65rem 0.9rem", borderLeft: "2.5px solid #8c3d2d", background: "#f8efec", color: "#8c3d2d", fontSize: "0.88rem", borderRadius: "0 8px 8px 0" }}>
          {t("暫時無法讀取訂單，請稍後再試。", "Cannot load orders. Try again shortly.")}
        </p>
      )}
      {!data && !error && <p role="status" style={{ margin: 0, fontSize: "0.9rem", color: "#645d53" }}>{t("正在讀取訂單⋯", "Loading orders…")}</p>}
      {data && (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600, color: "#2c2822" }}>{t("設計次數購買", "Design credit purchases")}</h3>
            {list(data.credits, true)}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", paddingTop: "0.5rem", borderTop: "1px dashed rgba(120, 110, 96, 0.24)" }}>
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600, color: "#2c2822" }}>{t("珠寶訂單", "Jewelry orders")}</h3>
            {list(data.jewelry, false)}
          </div>
        </>
      )}
      <p style={{ margin: 0, fontSize: "0.86rem", color: "#645d53" }}>
        <a href={localizePath("/terms", locale)} style={{ color: "#223c32", textDecoration: "underline", textUnderlineOffset: "3px" }}>
          {t("服務條款與退款說明", "Terms and refund information")}
        </a>
        {" · "}
        <a href="mailto:privacy@novora.design" style={{ color: "#223c32", textDecoration: "underline", textUnderlineOffset: "3px" }}>
          {t("訂單、售後與退款協助", "Order, after-sales and refund support")}
        </a>
      </p>
    </section>
  );
}
