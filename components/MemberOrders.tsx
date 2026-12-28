"use client";
import { useI18n } from "../lib/i18n/client";
import { localizePath } from "../lib/i18n/routing";
import { useEffect, useState } from "react";

type Order = {
  orderId?: string;
  orderKind?: "studio_pack" | "legacy_credit";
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

type RefundResult = {
  ok: boolean;
  text: string;
  mailtoUrl?: string;
};

export default function MemberOrders() {
  const { locale } = useI18n();
  const zh = locale === "zh-TW";
  const t = (a: string, b: string) => (zh ? a : b);
  const [data, setData] = useState<Orders | null>(null);
  const [error, setError] = useState(false);
  const [openRefundRef, setOpenRefundRef] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [refundBusyRef, setRefundBusyRef] = useState<string | null>(null);
  const [refundResults, setRefundResults] = useState<Record<string, RefundResult>>({});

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

  const formatAmount = (currency: string, amountMinor: number) =>
    `${currency === "TWD" ? "NT$" : currency === "USD" ? "US$" : `${currency} `}${(
      amountMinor / (currency === "JPY" ? 1 : currency === "KWD" ? 1000 : 100)
    ).toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: currency === "KWD" ? 3 : 2 })}`;

  const submitRefundRequest = async (o: Order) => {
    const reason = refundReason.trim();
    if (reason.length < 2) {
      setRefundResults((prev) => ({
        ...prev,
        [o.reference]: { ok: false, text: t("請簡短填寫或點選一個退款／協助原因。", "Please enter or pick a short reason.") },
      }));
      return;
    }
    setRefundBusyRef(o.reference);
    try {
      const res = await fetch("/api/membership/refund-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderKind: o.orderKind ?? "studio_pack",
          orderRef: o.reference,
          ...(o.orderId ? { orderId: o.orderId } : {}),
          reason,
          locale: zh ? "zh-TW" : "en",
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        ticketId?: string;
        error?: string;
        mailtoUrl?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        setRefundResults((prev) => ({
          ...prev,
          [o.reference]: {
            ok: false,
            text: json?.error || t("暫時無法送出申請，請改用下方郵件連結聯繫工作室。", "Could not submit right now. Please email support below."),
          },
        }));
        return;
      }
      setRefundResults((prev) => ({
        ...prev,
        [o.reference]: {
          ok: true,
          text: t(
            `✓ 已送出退款／協助申請（單號 ${json.ticketId}），工作室將於 1–2 個工作天內核對回覆。`,
            `✓ Refund request submitted (Ref ${json.ticketId}). Our studio will reply within 1–2 business days.`,
          ),
          mailtoUrl: json.mailtoUrl,
        },
      }));
      setOpenRefundRef(null);
      setRefundReason("");
    } catch {
      setRefundResults((prev) => ({
        ...prev,
        [o.reference]: { ok: false, text: t("網路異常，請稍後再試或直接寄信至 privacy@novora.design。", "Network error. Please retry or email privacy@novora.design.") },
      }));
    } finally {
      setRefundBusyRef(null);
    }
  };

  const presetReasons = zh
    ? ["尚未使用的額度申請退款", "已刷卡但額度未入帳", "重複扣款"]
    : ["Refund unused credits", "Paid but credits not added", "Duplicate charge"];

  function list(rows: Order[], credit: boolean) {
    if (!rows.length) return <p style={{ margin: 0, fontSize: "0.9rem", color: "#6e6659" }}>{t("尚無紀錄。", "No records yet.")}</p>;
    return (
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {rows.map((o) => {
          const canRequestRefund = credit && o.state !== "refunded";
          const isOpen = openRefundRef === o.reference;
          const result = refundResults[o.reference];
          return (
            <li key={o.reference} style={{ borderTop: "1px solid #e6dfd4", padding: "0.95rem 0", overflowWrap: "anywhere" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem", flexWrap: "wrap" }}>
                <div>
                  <strong style={{ color: "#2c2822" }}>{o.reference}</strong>
                  {o.designReference && (
                    <p style={{ margin: "0.25rem 0 0", fontSize: "0.86rem", color: "#554e45" }}>
                      {t("設計編號：", "Design reference: ")}
                      {o.designReference}
                    </p>
                  )}
                </div>
                {canRequestRefund ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenRefundRef(isOpen ? null : o.reference);
                      setRefundReason("");
                    }}
                    style={{
                      padding: "0.34rem 0.78rem",
                      borderRadius: 6,
                      border: "1px solid rgba(140, 61, 45, 0.45)",
                      background: isOpen ? "#8c3d2d" : "#fffefb",
                      color: isOpen ? "#fffefb" : "#8c3d2d",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {isOpen
                      ? t("收起申請表", "Close")
                      : o.state === "credited"
                        ? t("申請退款", "Request Refund")
                        : t("已付款未入帳？申請核對／退款", "Paid? Verify / Refund")}
                  </button>
                ) : null}
              </div>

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
                {formatAmount(o.currency, o.amountMinor)}
              </p>
              <time dateTime={o.createdAt} style={{ fontSize: "0.8rem", color: "#6e6659" }}>
                {new Date(o.createdAt).toLocaleString(locale, { timeZone: "Asia/Taipei" })} {t("（台北時間）", "(Taipei time)")}
              </time>

              {isOpen ? (
                <div
                  style={{
                    marginTop: "0.7rem",
                    padding: "0.85rem",
                    borderRadius: 8,
                    border: "1px solid rgba(140, 61, 45, 0.25)",
                    background: "#fbf6f3",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.55rem",
                  }}
                >
                  <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                    {presetReasons.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRefundReason(preset)}
                        style={{
                          padding: "0.24rem 0.6rem",
                          borderRadius: 999,
                          border: "1px solid #c9bfb2",
                          background: refundReason === preset ? "#223c32" : "#fffefb",
                          color: refundReason === preset ? "#faf9f7" : "#443d34",
                          fontSize: "0.76rem",
                          cursor: "pointer",
                        }}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder={t("請簡述退款或交易問題（例如刷卡時間、金額）…", "Briefly describe your refund or payment issue…")}
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "0.5rem 0.65rem",
                      border: "1px solid #c5bcae",
                      borderRadius: 6,
                      background: "#fffefb",
                      fontSize: "0.84rem",
                    }}
                  />
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                    <button
                      type="button"
                      disabled={refundBusyRef === o.reference}
                      onClick={() => void submitRefundRequest(o)}
                      style={{
                        padding: "0.42rem 0.9rem",
                        borderRadius: 6,
                        border: "1px solid #8c3d2d",
                        background: "#8c3d2d",
                        color: "#fffefb",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {refundBusyRef === o.reference ? t("送出中…", "Submitting…") : t("送出退款申請", "Submit Refund Request")}
                    </button>
                    <span style={{ fontSize: "0.76rem", color: "#645d53" }}>
                      {t("核准後 3–7 個工作天退回原付款卡", "Refunds return in 3–7 business days")}
                    </span>
                  </div>
                </div>
              ) : null}

              {result ? (
                <p
                  role={result.ok ? "status" : "alert"}
                  style={{
                    margin: "0.55rem 0 0",
                    padding: "0.5rem 0.7rem",
                    borderRadius: 6,
                    fontSize: "0.82rem",
                    background: result.ok ? "#edf3ef" : "#f8efec",
                    color: result.ok ? "#223c32" : "#8c3d2d",
                  }}
                >
                  {result.text}
                </p>
              ) : null}
            </li>
          );
        })}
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

      <div
        style={{
          padding: "0.8rem 1rem",
          borderRadius: 10,
          border: "1px solid rgba(154, 123, 79, 0.35)",
          background: "#fbf7ee",
          fontSize: "0.84rem",
          lineHeight: 1.55,
          color: "#4a4033",
        }}
      >
        <strong style={{ color: "#223c32", display: "block", marginBottom: "0.2rem" }}>
          {t("付款與退款申請指引", "Payment & Refund Guide")}
        </strong>
        {t(
          "• 生圖失敗或審稿未通過時，系統會自動退回該次額度，無須申請。\n• 手繪加購包若尚有未使用次數、重複扣款，或已刷卡卻未入帳，請直接點選下方該筆訂單的「申請退款」按鈕送出；工作室將於 1–2 個工作天內核對回覆，核准後約 3–7 個工作天原卡退刷。",
          "• Failed or rejected sketches auto-refund your credit immediately.\n• For unused pack credits, duplicate charges, or uncredited payments, click Request Refund on the order below. Our studio reviews within 1–2 business days and refunds return in 3–7 business days.",
        )
          .split("\n")
          .map((line) => (
            <div key={line}>{line}</div>
          ))}
      </div>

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
