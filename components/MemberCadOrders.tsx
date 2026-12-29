'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useI18n } from '../lib/i18n/client';
import { localizePath } from '../lib/i18n/routing';
import {
  CAD_ORDER_STAGES,
  computeStage2Balance,
  formatCadMinorAmount,
  getCadOrderStageIndex,
  parseStudioNoteWithPreview,
  type CadOrderRecord,
  type CadOrderStatus,
} from '../lib/studio/cad-order-shared';
import styles from './member-cad-orders.module.css';

const PAID_REFUNDABLE_STATUSES: ReadonlySet<CadOrderStatus> = new Set([
  'cad_paid_in_progress',
  'cad_preview_ready',
  'production_in_progress',
  'completed',
]);

export default function MemberCadOrders() {
  const { locale } = useI18n();
  const zh = locale === 'zh-TW';
  const t = (a: string, b: string) => (zh ? a : b);

  const [orders, setOrders] = useState<CadOrderRecord[]>([]);
  const [twdCheckoutEnabled, setTwdCheckoutEnabled] = useState(false);
  const [schemaPending, setSchemaPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [refundOpenId, setRefundOpenId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundFeedback, setRefundFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});

  const loadOrders = async (opts?: { clearPollBanner?: boolean }) => {
    try {
      const res = await fetch('/api/cad-orders', { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) throw new Error('LOAD_FAILED');
      const json = await res.json();
      setOrders(Array.isArray(json.orders) ? json.orders : []);
      setTwdCheckoutEnabled(Boolean(json.twdCheckoutEnabled));
      setSchemaPending(Boolean(json.schemaPending));
      setError(null);
      if (opts?.clearPollBanner) {
        setPollTimedOut(false);
        setNotice(null);
      }
    } catch {
      setError(t('暫時無法載入訂製工單，請稍後再試。', 'Unable to load your CAD orders right now.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get('cadOrder');
    if (!returnedOrderId) return;
    let active = true;
    const poll = async (attempt = 0) => {
      try {
        const res = await fetch('/api/cad-orders', { cache: 'no-store', credentials: 'same-origin' });
        if (!res.ok || !active) return;
        const json = await res.json();
        const rows = Array.isArray(json.orders) ? (json.orders as CadOrderRecord[]) : [];
        setOrders(rows);
        const target = rows.find((r) => r.orderId === returnedOrderId);
        if (!target) return;
        if (
          target.status === 'cad_paid_in_progress' ||
          target.status === 'cad_preview_ready' ||
          target.status === 'production_in_progress' ||
          target.status === 'completed'
        ) {
          setPollTimedOut(false);
          setNotice(
            t(
              `✓ 已收到付款（${target.orderRef}），工作室已啟動 3D CAD 起版製作。`,
              `✓ Payment confirmed for ${target.orderRef} — 3D CAD drafting has started.`,
            ),
          );
          return;
        }
        if (target.status === 'approved_awaiting_payment') {
          if (attempt < 6) {
            setPollTimedOut(false);
            setNotice(
              t(
                '正在等待藍新金流伺服器回執確認中，請稍候幾秒（勿重複付款）…',
                'Waiting for payment confirmation — please wait a moment (do not pay again)…',
              ),
            );
            window.setTimeout(() => void poll(attempt + 1), 2500);
          } else {
            setPollTimedOut(true);
            setNotice(
              t(
                '尚未收到藍新付款完成回執。若您剛才未完成刷卡可直接再試；若已扣款成功，請勿重複付款，點右側「重新整理狀態」或點「已刷卡未入帳？申請核對」。',
                'No payment confirmation received yet. If you did not complete payment, you may retry. If charged, please click Refresh Status or contact support.',
              ),
            );
          }
        }
      } catch {
        // Ignore transient poll errors.
      }
    };
    void poll();
    return () => {
      active = false;
    };
  }, []);

  const startNewebPayCheckout = async (order: CadOrderRecord) => {
    setBusyId(order.orderId);
    setError(null);
    setNotice(null);
    setPollTimedOut(false);
    try {
      const res = await fetch(`/api/cad-orders/${encodeURIComponent(order.orderId)}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: zh ? 'zh-TW' : 'en' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.hostedPost?.action || !json?.hostedPost?.fields) {
        setError(json?.error || t('暫時無法開啟付款頁，未產生任何扣款。', 'Unable to start payment. No charge was made.'));
        return;
      }
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = json.hostedPost.action;
      for (const [k, v] of Object.entries(json.hostedPost.fields as Record<string, string>)) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = String(v);
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch {
      setError(t('網路連線異常，未產生任何扣款。', 'Network error. No charge was made.'));
    } finally {
      setBusyId(null);
    }
  };

  const confirmCadPreview = async (order: CadOrderRecord) => {
    setBusyId(order.orderId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/cad-orders/${encodeURIComponent(order.orderId)}/confirm`, {
        method: 'POST',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.order) {
        setError(json?.error || t('確認失敗，請稍後再試。', 'Could not confirm right now. Please retry.'));
        return;
      }
      setOrders((prev) => prev.map((o) => (o.orderId === order.orderId ? (json.order as CadOrderRecord) : o)));
      setNotice(
        t(
          `✓ 已確認 3D CAD 定稿（${order.orderRef}），工作室將安排進入噴蠟倒模製作。`,
          `✓ 3D CAD signed off (${order.orderRef}) — moving into production.`,
        ),
      );
    } catch {
      setError(t('網路連線異常，請重試。', 'Network error. Please retry.'));
    } finally {
      setBusyId(null);
    }
  };

  const submitCadRefund = async (order: CadOrderRecord) => {
    const reason = refundReason.trim();
    if (reason.length < 2) {
      setRefundFeedback((prev) => ({
        ...prev,
        [order.orderId]: { ok: false, text: t('請簡短填寫退款或核對原因。', 'Please provide a brief reason.') },
      }));
      return;
    }
    setBusyId(order.orderId);
    try {
      const res = await fetch('/api/membership/refund-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderKind: 'cad_order',
          orderId: order.orderId,
          orderRef: order.orderRef,
          reason,
          locale: zh ? 'zh-TW' : 'en',
        }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; ticketId?: string; error?: string } | null;
      if (!res.ok || !json?.ok) {
        setRefundFeedback((prev) => ({
          ...prev,
          [order.orderId]: { ok: false, text: json?.error || t('送出失敗，請直接寄信至 privacy@novora.design。', 'Failed to submit. Please email privacy@novora.design.') },
        }));
        return;
      }
      setRefundFeedback((prev) => ({
        ...prev,
        [order.orderId]: {
          ok: true,
          text: t(
            `✓ 已送出退款申請（單號 ${json.ticketId}），工作室將於 1–2 個工作天內聯繫回覆。`,
            `✓ Refund request received (Ref ${json.ticketId}). Our studio will reply in 1–2 business days.`,
          ),
        },
      }));
      setRefundOpenId(null);
      setRefundReason('');
    } catch {
      setRefundFeedback((prev) => ({
        ...prev,
        [order.orderId]: { ok: false, text: t('網路異常，請稍後再試。', 'Network error. Please retry.') },
      }));
    } finally {
      setBusyId(null);
    }
  };

  const statusLabel = (s: CadOrderStatus) => {
    const map: Record<CadOrderStatus, [string, string]> = {
      submitted: ['審核中', 'Under review'],
      needs_revision: ['需調整確認', 'Needs revision'],
      approved_awaiting_payment: ['已審核・待付款', 'Approved · Awaiting payment'],
      cad_paid_in_progress: ['已付款・3D 起版中', 'Paid · CAD drafting'],
      cad_preview_ready: ['3D 預覽待定稿', '3D preview ready'],
      production_in_progress: ['倒模製作中', 'In production'],
      completed: ['已完成出貨', 'Completed'],
      cancelled: ['已取消', 'Cancelled'],
      refunded: ['已退款', 'Refunded'],
    };
    return t(map[s][0], map[s][1]);
  };

  return (
    <section id="cad-orders" aria-labelledby="member-cad-orders-title" className={styles.section}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div>
          <h2 id="member-cad-orders-title" className={styles.heading}>
            {t('我的 3D CAD 訂製工單', 'My 3D CAD Orders')}
          </h2>
          <p className={styles.subtitle}>
            {t(
              '工作室審核確認後，站內即會解鎖專屬付款按鈕，並全程於此追蹤 6 個製作階段。',
              'Once reviewed and approved by our studio, payment and all 6 production milestones continue right here.',
            )}
          </p>
        </div>
        <button type="button" className={styles.btnOutline} onClick={() => void loadOrders({ clearPollBanner: true })}>
          {t('重新整理狀態', 'Refresh status')}
        </button>
      </div>

      <div
        style={{
          padding: '0.72rem 0.95rem',
          borderRadius: 10,
          border: '1px solid rgba(154, 123, 79, 0.32)',
          background: '#fbf7ee',
          fontSize: '0.82rem',
          lineHeight: 1.5,
          color: '#4a4033',
        }}
      >
        <strong style={{ color: '#223c32' }}>{t('3D CAD 費用與退款指引：', '3D CAD Fee & Refund Guide: ')}</strong>
        {t(
          '開工起版前可申請全額退款；已啟動 3D 建模或進入製作階段，依實際進度協議處理。付款後如需退款或對帳協助，請直接點擊該工單上的「申請退款」按鈕送出（核准後 3–7 個工作天原卡退刷）。',
          'Full refund available prior to drafting; once 3D modeling or production begins, refunds are reviewed against work completed. Click Request Refund on any paid order below (3–7 business days after approval).',
        )}
      </div>

      {notice ? (
        <div role="status" className={styles.statusMsg} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span>{notice}</span>
          {pollTimedOut ? (
            <button type="button" className={styles.btnOutline} onClick={() => void loadOrders({ clearPollBanner: true })}>
              {t('重新整理付款狀態', 'Refresh payment status')}
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? <p role="alert" className={styles.statusErr}>{error}</p> : null}
      {loading ? <p className={styles.subtitle}>{t('讀取訂製工單中…', 'Loading CAD orders…')}</p> : null}
      {!loading && schemaPending ? (
        <p className={styles.subtitle}>{t('站內工單追蹤系統準備中，暫不影響既有諮詢與手繪畫廊。', 'On-site CAD order tracking is being initialized.')}</p>
      ) : null}
      {!loading && !schemaPending && orders.length === 0 ? (
        <p className={styles.subtitle}>
          {t('目前尚無 CAD 訂製工單。於手繪稿完成後點擊「確認 CAD 規格」送出，工單即會出現在這裡。', 'No CAD orders yet. Submit a specification folio after completing a sketch to track it here.')}
        </p>
      ) : null}

      {orders.map((order) => {
        const activeStep = getCadOrderStageIndex(order.status);
        const balance = computeStage2Balance(order);
        const parsedNote = parseStudioNoteWithPreview(order.studioNote);
        const reviseHref = order.assetId
          ? `${localizePath('/studio', locale)}?sketch=${encodeURIComponent(order.assetId)}&action=cad&reviseOrder=${encodeURIComponent(order.orderId)}`
          : `${localizePath('/design/pro-cad', locale)}?reviseOrder=${encodeURIComponent(order.orderId)}#cad-precheck`;
        const canPayTwd =
          order.status === 'approved_awaiting_payment' &&
          order.currency === 'TWD' &&
          twdCheckoutEnabled;
        const canRequestRefund = PAID_REFUNDABLE_STATUSES.has(order.status) || order.status === 'approved_awaiting_payment';
        const isRefundOpen = refundOpenId === order.orderId;
        const rfb = refundFeedback[order.orderId];
        const feeText = formatCadMinorAmount(order.currency, order.cadAmountMinor);

        return (
          <article key={order.orderId} className={styles.card}>
            <div className={styles.cardHead}>
              <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
                {order.assetId ? (
                  <img
                    src={`/api/studio-assets/${order.assetId}`}
                    alt={order.title}
                    style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid rgba(120,110,96,0.22)', flexShrink: 0 }}
                  />
                ) : null}
                <div>
                  <div className={styles.orderRef}>
                    {order.orderRef} · {t('預審', 'Receipt')} {order.cadReceipt}
                  </div>
                  <h3 className={styles.orderTitle}>{order.title}</h3>
                  {order.providerTransactionId || order.paidAt ? (
                    <div style={{ fontSize: '0.76rem', color: '#645d53', marginTop: '0.2rem' }}>
                      {order.providerTransactionId ? `${t('交易序號：', 'Tx: ')}${order.providerTransactionId}` : ''}
                      {order.providerTransactionId && order.paidAt ? ' · ' : ''}
                      {order.paidAt
                        ? `${t('付款時間：', 'Paid: ')}${new Date(order.paidAt).toLocaleString(locale, { timeZone: 'Asia/Taipei' })}`
                        : ''}
                    </div>
                  ) : null}
                </div>
              </div>
              <span
                className={`${styles.badge} ${
                  order.status === 'approved_awaiting_payment'
                    ? styles.badgeAwaiting
                    : order.status === 'needs_revision' || order.status === 'cancelled'
                      ? styles.badgeWarn
                      : ''
                }`}
              >
                {statusLabel(order.status)}
              </span>
            </div>

            {activeStep > 0 ? (
              <div className={styles.stepper} aria-label={t('訂製進度', 'Order progress')}>
                {CAD_ORDER_STAGES.map((st) => {
                  const cls =
                    st.step < activeStep
                      ? styles.stepDone
                      : st.step === activeStep
                        ? styles.stepCurrent
                        : '';
                  return (
                    <div key={st.step} className={`${styles.stepItem} ${cls}`}>
                      <div>0{st.step}</div>
                      <div>{t(st.zh, st.en)}</div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {parsedNote.noteText ? (
              <div className={styles.noteBox}>
                <strong>{t('工作室備註：', 'Studio Note: ')}</strong>
                {parsedNote.noteText}
              </div>
            ) : null}

            {(order.stage2StoneDims || order.stage2MetalWeightG || balance || parsedNote.previewUrl) ? (
              <div className={styles.stage2Box}>
                <strong>{t('Stage 2 實測規格與折抵明細', 'Stage 2 Measured Specs & Credit')}</strong>
                {order.stage2StoneDims ? (
                  <div>{t('實石實測尺寸：', 'Measured stone: ')}{order.stage2StoneDims}</div>
                ) : null}
                {order.stage2MetalWeightG ? (
                  <div>{t('預估金重：', 'Est. metal weight: ')}{order.stage2MetalWeightG} g</div>
                ) : null}
                {balance ? (
                  <div>
                    {t('總報價 ', 'Total ')}{formatCadMinorAmount(order.currency, balance.totalQuoteMinor)}
                    {t(' − 已付 CAD 費折抵 ', ' - CAD credit ')}{formatCadMinorAmount(order.currency, balance.cadCreditMinor)}
                    {' ＝ '}
                    <strong>{t('尾款 ', 'Balance ')}{formatCadMinorAmount(order.currency, balance.balanceDueMinor)}</strong>
                  </div>
                ) : null}
                {parsedNote.previewUrl ? (
                  <div style={{ marginTop: '0.35rem' }}>
                    <a
                      href={parsedNote.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.btnOutline}
                      style={{ display: 'inline-flex', textDecoration: 'none' }}
                    >
                      {t('檢視 3D CAD 預覽模型／渲染圖 ↗', 'Open 3D CAD Preview ↗')}
                    </a>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className={styles.actionRow}>
              {order.status === 'needs_revision' ? (
                <Link
                  href={reviseHref}
                  className={styles.btnPrimary}
                  style={{ display: 'inline-flex', textDecoration: 'none' }}
                >
                  {t('修改規格並重新送審 →', 'Edit Specs & Resubmit →')}
                </Link>
              ) : null}
              {canPayTwd ? (
                <button
                  type="button"
                  className={styles.btnPrimary}
                  disabled={busyId === order.orderId}
                  onClick={() => void startNewebPayCheckout(order)}
                >
                  {busyId === order.orderId
                    ? '前往藍新付款頁…'
                    : `前往站內付款（${feeText}）→`}
                </button>
              ) : order.status === 'approved_awaiting_payment' && order.currency === 'TWD' ? (
                <span className={styles.subtitle}>
                  {t(
                    `CAD 費用 ${feeText}（台灣藍新線上付款目前僅對測試白名單開放，工作室將協助後續付款）。`,
                    `CAD fee ${feeText} (TWD online checkout is currently in allowlist testing).`,
                  )}
                </span>
              ) : order.status === 'approved_awaiting_payment' && order.currency === 'USD' ? (
                <span className={styles.subtitle}>
                  {`CAD fee ${feeText} — North America USD online checkout (Stripe) is coming soon.`}
                </span>
              ) : null}

              {order.status === 'cad_preview_ready' ? (
                <button
                  type="button"
                  className={styles.btnPrimary}
                  disabled={busyId === order.orderId}
                  onClick={() => void confirmCadPreview(order)}
                >
                  {busyId === order.orderId
                    ? t('送出確認中…', 'Confirming…')
                    : t('確認 3D CAD 定稿並進入製作 →', 'Approve 3D CAD & Start Production →')}
                </button>
              ) : null}

              {canRequestRefund ? (
                <button
                  type="button"
                  onClick={() => {
                    setRefundOpenId(isRefundOpen ? null : order.orderId);
                    setRefundReason('');
                  }}
                  style={{
                    padding: '0.45rem 0.85rem',
                    borderRadius: 8,
                    border: '1px solid rgba(140, 61, 45, 0.45)',
                    background: isRefundOpen ? '#8c3d2d' : '#fffefb',
                    color: isRefundOpen ? '#fffefb' : '#8c3d2d',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isRefundOpen
                    ? t('收起退款表', 'Close')
                    : PAID_REFUNDABLE_STATUSES.has(order.status)
                      ? t('申請退款', 'Request Refund')
                      : t('已刷卡未入帳？申請核對', 'Paid? Verify Payment')}
                </button>
              ) : null}

              <button
                type="button"
                className={styles.btnOutline}
                onClick={() => setExpanded((prev) => ({ ...prev, [order.orderId]: !prev[order.orderId] }))}
              >
                {expanded[order.orderId] ? t('收起交接規格', 'Hide specs') : t('查看確認規格', 'View specs')}
              </button>
            </div>

            {isRefundOpen ? (
              <div
                style={{
                  marginTop: '0.4rem',
                  padding: '0.85rem',
                  borderRadius: 8,
                  border: '1px solid rgba(140, 61, 45, 0.28)',
                  background: '#fbf6f3',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {(zh
                    ? ['尚未開始起版，申請全額退款', '已刷卡但狀態仍顯示待付款', '重複扣款']
                    : ['Drafting not started — full refund', 'Paid but status still awaiting payment', 'Duplicate charge']
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRefundReason(preset)}
                      style={{
                        padding: '0.24rem 0.6rem',
                        borderRadius: 999,
                        border: '1px solid #c9bfb2',
                        background: refundReason === preset ? '#223c32' : '#fffefb',
                        color: refundReason === preset ? '#faf9f7' : '#443d34',
                        fontSize: '0.76rem',
                        cursor: 'pointer',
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
                  placeholder={t('請填寫退款或對帳原因…', 'Briefly describe your refund or verification reason…')}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.5rem 0.65rem',
                    border: '1px solid #c5bcae',
                    borderRadius: 6,
                    background: '#fffefb',
                    fontSize: '0.84rem',
                  }}
                />
                <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={busyId === order.orderId}
                    onClick={() => void submitCadRefund(order)}
                    style={{
                      padding: '0.42rem 0.9rem',
                      borderRadius: 6,
                      border: '1px solid #8c3d2d',
                      background: '#8c3d2d',
                      color: '#fffefb',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {busyId === order.orderId ? t('送出中…', 'Submitting…') : t('送出退款申請', 'Submit Refund Request')}
                  </button>
                  <span style={{ fontSize: '0.76rem', color: '#645d53' }}>
                    {t('核准後 3–7 個工作天退回原刷卡帳戶', 'Refunds return in 3–7 business days')}
                  </span>
                </div>
              </div>
            ) : null}

            {rfb ? (
              <p role={rfb.ok ? 'status' : 'alert'} className={rfb.ok ? styles.statusMsg : styles.statusErr}>
                {rfb.text}
              </p>
            ) : null}

            {expanded[order.orderId] ? (
              <pre className={styles.handoffPre}>{order.handoffText}</pre>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}
