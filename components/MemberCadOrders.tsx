'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n/client';
import {
  CAD_ORDER_STAGES,
  computeStage2Balance,
  formatCadMinorAmount,
  getCadOrderStageIndex,
  type CadOrderRecord,
  type CadOrderStatus,
} from '../lib/studio/cad-order-shared';
import styles from './member-cad-orders.module.css';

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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const loadOrders = async () => {
    try {
      const res = await fetch('/api/cad-orders', { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) throw new Error('LOAD_FAILED');
      const json = await res.json();
      setOrders(Array.isArray(json.orders) ? json.orders : []);
      setTwdCheckoutEnabled(Boolean(json.twdCheckoutEnabled));
      setSchemaPending(Boolean(json.schemaPending));
      setError(null);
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
        if (target.status === 'cad_paid_in_progress' || target.status === 'cad_preview_ready' || target.status === 'production_in_progress' || target.status === 'completed') {
          setNotice(
            t(
              `✓ 已收到付款（${target.orderRef}），工作室已啟動 3D CAD 起版製作。`,
              `✓ Payment confirmed for ${target.orderRef} — 3D CAD drafting has started.`,
            ),
          );
          return;
        }
        if (target.status === 'approved_awaiting_payment' && attempt < 6) {
          setNotice(
            t(
              '正在等待藍新金流伺服器回執確認中，請稍候幾秒（勿重複付款）…',
              'Waiting for payment confirmation — please wait a moment (do not pay again)…',
            ),
          );
          window.setTimeout(() => void poll(attempt + 1), 2500);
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

      {notice ? <p role="status" className={styles.statusMsg}>{notice}</p> : null}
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
        const canPayTwd =
          order.status === 'approved_awaiting_payment' &&
          order.currency === 'TWD' &&
          twdCheckoutEnabled;
        const feeText = formatCadMinorAmount(order.currency, order.cadAmountMinor);

        return (
          <article key={order.orderId} className={styles.card}>
            <div className={styles.cardHead}>
              <div>
                <div className={styles.orderRef}>
                  {order.orderRef} · {t('預審', 'Receipt')} {order.cadReceipt}
                </div>
                <h3 className={styles.orderTitle}>{order.title}</h3>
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

            {order.studioNote ? (
              <div className={styles.noteBox}>
                <strong>{t('工作室備註：', 'Studio Note: ')}</strong>
                {order.studioNote}
              </div>
            ) : null}

            {(order.stage2StoneDims || order.stage2MetalWeightG || balance) ? (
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
              </div>
            ) : null}

            <div className={styles.actionRow}>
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

              <button
                type="button"
                className={styles.btnOutline}
                onClick={() => setExpanded((prev) => ({ ...prev, [order.orderId]: !prev[order.orderId] }))}
              >
                {expanded[order.orderId] ? t('收起交接規格', 'Hide specs') : t('查看確認規格', 'View specs')}
              </button>
            </div>

            {expanded[order.orderId] ? (
              <pre className={styles.handoffPre}>{order.handoffText}</pre>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}
