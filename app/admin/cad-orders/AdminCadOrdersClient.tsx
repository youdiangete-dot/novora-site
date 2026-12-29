'use client';

import { useState } from 'react';
import {
  computeStage2Balance,
  formatCadMinorAmount,
  parseStudioNoteWithPreview,
  type CadOrderRecord,
  type CadOrderStatus,
} from '../../../lib/studio/cad-order-shared';
import styles from './admin-cad-orders.module.css';

const STATUS_LABELS: Record<CadOrderStatus, string> = {
  submitted: '01 審核中',
  needs_revision: '需修改調整',
  approved_awaiting_payment: '02 已核准・待付款',
  cad_paid_in_progress: '03 已付款・CAD 起版中',
  cad_preview_ready: '04 3D 預覽待定稿',
  production_in_progress: '05 製作中',
  completed: '06 已完成',
  cancelled: '已取消',
  refunded: '已退款',
};

type DraftState = {
  feeMajor: string;
  studioNote: string;
  stage2StoneDims: string;
  stage2MetalWeightG: string;
  stage2TotalQuoteMajor: string;
  stage2PreviewUrl: string;
};

function initDraft(order: CadOrderRecord): DraftState {
  const parsed = parseStudioNoteWithPreview(order.studioNote);
  return {
    feeMajor: order.currency === 'TWD' ? String(Math.round(order.cadAmountMinor / 100)) : (order.cadAmountMinor / 100).toFixed(2),
    studioNote: parsed.noteText,
    stage2StoneDims: order.stage2StoneDims ?? '',
    stage2MetalWeightG: order.stage2MetalWeightG ?? '',
    stage2TotalQuoteMajor:
      order.stage2TotalQuoteMinor !== null
        ? order.currency === 'TWD'
          ? String(Math.round(order.stage2TotalQuoteMinor / 100))
          : (order.stage2TotalQuoteMinor / 100).toFixed(2)
        : '',
    stage2PreviewUrl: parsed.previewUrl ?? '',
  };
}

export default function AdminCadOrdersClient({
  initialOrders,
  schemaPending,
}: {
  initialOrders: CadOrderRecord[];
  schemaPending: boolean;
}) {
  const [orders, setOrders] = useState<CadOrderRecord[]>(initialOrders);
  const [filter, setFilter] = useState<'all' | 'action' | CadOrderStatus>('all');
  const [drafts, setDrafts] = useState<Record<string, DraftState>>(() =>
    Object.fromEntries(initialOrders.map((o) => [o.orderId, initDraft(o)])),
  );
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});

  const updateDraft = (orderId: string, patch: Partial<DraftState>) => {
    setDrafts((prev) => ({ ...prev, [orderId]: { ...prev[orderId], ...patch } }));
  };

  const runAction = async (
    order: CadOrderRecord,
    action: string,
    extra?: { targetStatus?: CadOrderStatus; includeFee?: boolean; includeStage2?: boolean },
  ) => {
    const confirmMessages: Record<string, string> = {
      cancel: `確定要取消工單「${order.orderRef}」嗎？未付款的嘗試紀錄將一併作廢。`,
      mark_refunded: `確定已於藍新後台完成退款，並將工單「${order.orderRef}」標記為「已退款」？`,
      withdraw_approval: `確定撤回「${order.orderRef}」的核准並作廢既有待付款連結，以重新調整價格或規格？`,
    };
    if (confirmMessages[action] && typeof window !== 'undefined' && !window.confirm(confirmMessages[action])) {
      return;
    }
    const draft = drafts[order.orderId] ?? initDraft(order);
    setBusyId(order.orderId);
    setFeedback((prev) => ({ ...prev, [order.orderId]: { ok: true, text: '處理中…' } }));

    const body: Record<string, unknown> = {
      orderId: order.orderId,
      action,
      studioNote: draft.studioNote,
    };
    if (extra?.targetStatus) body.targetStatus = extra.targetStatus;
    if (extra?.includeFee) {
      const parsed = Number(draft.feeMajor);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setBusyId(null);
        setFeedback((prev) => ({ ...prev, [order.orderId]: { ok: false, text: '金額格式不正確。' } }));
        return;
      }
      body.cadAmountMinor = Math.round(parsed * 100);
    }
    if (extra?.includeStage2) {
      body.stage2StoneDims = draft.stage2StoneDims.trim() || null;
      body.stage2MetalWeightG = draft.stage2MetalWeightG.trim() || null;
      body.stage2PreviewUrl = draft.stage2PreviewUrl.trim() || null;
      const qStr = draft.stage2TotalQuoteMajor.trim();
      if (qStr) {
        const qNum = Number(qStr);
        if (!Number.isFinite(qNum) || qNum < 0) {
          setBusyId(null);
          setFeedback((prev) => ({ ...prev, [order.orderId]: { ok: false, text: '總報價格式不正確。' } }));
          return;
        }
        body.stage2TotalQuoteMinor = Math.round(qNum * 100);
      } else {
        body.stage2TotalQuoteMinor = null;
      }
    }

    try {
      const res = await fetch('/api/admin/cad-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.order) {
        setFeedback((prev) => ({
          ...prev,
          [order.orderId]: { ok: false, text: json.error || `操作失敗（HTTP ${res.status}）` },
        }));
        return;
      }
      const updated = json.order as CadOrderRecord;
      setOrders((prev) => prev.map((o) => (o.orderId === updated.orderId ? updated : o)));
      setDrafts((prev) => ({ ...prev, [updated.orderId]: initDraft(updated) }));
      const mailNote =
        json.emailStatus === 'sent'
          ? '（通知信已寄出）'
          : json.emailStatus === 'failed'
            ? '（⚠ 通知信寄送失敗，可點「重寄通知信」）'
            : '';
      setFeedback((prev) => ({
        ...prev,
        [order.orderId]: { ok: true, text: `✓ 已更新為「${STATUS_LABELS[updated.status]}」${mailNote}` },
      }));
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [order.orderId]: { ok: false, text: '網路連線異常，請重試。' },
      }));
    } finally {
      setBusyId(null);
    }
  };

  const refreshAll = async () => {
    const res = await fetch('/api/admin/cad-orders', { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    if (Array.isArray(json.orders)) {
      setOrders(json.orders);
      setDrafts(Object.fromEntries(json.orders.map((o: CadOrderRecord) => [o.orderId, initDraft(o)])));
    }
  };

  const visibleOrders = orders.filter((o) => {
    if (filter === 'all') return true;
    if (filter === 'action') {
      return (
        o.status === 'submitted' ||
        o.status === 'cad_paid_in_progress' ||
        (o.attempts ?? []).some((a) => a.status === 'anomaly')
      );
    }
    return o.status === filter;
  });

  if (schemaPending) {
    return (
      <div className={styles.noticeWarn}>
        <strong>尚未執行資料庫遷移：</strong>請先至 Supabase SQL Editor 執行{' '}
        <code>supabase/migrations/20261228000001_novora_cad_orders.sql</code>，完成後重新整理此頁即可使用完整站內 CAD 審核與付款流程。
      </div>
    );
  }

  return (
    <>
      <div className={styles.filterRow}>
        {(
          [
            ['all', `全部 (${orders.length})`],
            ['action', '待處理／異常'],
            ['submitted', '審核中'],
            ['approved_awaiting_payment', '待付款'],
            ['cad_paid_in_progress', 'CAD 起版中'],
            ['cad_preview_ready', '3D 待定稿'],
            ['production_in_progress', '製作中'],
            ['completed', '已完成'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            className={`${styles.filterBtn} ${filter === k ? styles.filterBtnActive : ''}`}
            onClick={() => setFilter(k)}
          >
            {lbl}
          </button>
        ))}
        <button type="button" className={styles.btnOutline} onClick={() => void refreshAll()}>
          重新整理
        </button>
      </div>

      {visibleOrders.length === 0 ? (
        <div className={styles.notice}>目前沒有符合篩選條件的 CAD 工單。</div>
      ) : (
        visibleOrders.map((order) => {
          const draft = drafts[order.orderId] ?? initDraft(order);
          const anomalies = (order.attempts ?? []).filter((a) => a.status === 'anomaly');
          const canEditFee = order.status === 'submitted' || order.status === 'needs_revision';
          const isBusy = busyId === order.orderId;
          const fb = feedback[order.orderId];
          const balance = computeStage2Balance(order);

          return (
            <article key={order.orderId} className={styles.card}>
              <div className={styles.cardHead}>
                <div>
                  <div className={styles.orderRef}>
                    {order.orderRef} · 預審 {order.cadReceipt}
                    {order.sketchId ? ` · 手稿 ${order.sketchId}` : ''}
                  </div>
                  <h2 className={styles.orderTitle}>{order.title}</h2>
                </div>
                <div className={styles.btnRow}>
                  {anomalies.length > 0 ? (
                    <span className={`${styles.badge} ${styles.badgeWarn}`}>
                      ⚠ {anomalies.length} 筆異常付款待核對
                    </span>
                  ) : null}
                  <span
                    className={`${styles.badge} ${
                      order.status === 'approved_awaiting_payment'
                        ? styles.badgeBrass
                        : order.status === 'needs_revision' || order.status === 'cancelled'
                          ? styles.badgeWarn
                          : ''
                    }`}
                  >
                    {STATUS_LABELS[order.status]}
                  </span>
                </div>
              </div>

              <div className={styles.bodyGrid}>
                <div className={styles.sketchBox}>
                  {order.assetId ? (
                    <>
                      <img
                        src={`/api/admin/cad-orders/asset/${order.assetId}`}
                        alt={order.title}
                        className={styles.sketchImg}
                      />
                      <a
                        href={`/api/admin/cad-orders/asset/${order.assetId}?download=1`}
                        className={styles.btnOutline}
                      >
                        下載高清原稿
                      </a>
                    </>
                  ) : (
                    <div className={styles.notice} style={{ fontSize: '0.78rem' }}>
                      獨立預約（無綁定手稿圖檔）
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>客戶信箱</span>
                      <span>{order.clientEmail}{order.clientName ? `（${order.clientName}）` : ''}</span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>語系／幣別／CAD 費</span>
                      <strong>
                        {order.locale} · {formatCadMinorAmount(order.currency, order.cadAmountMinor)}
                        {!canEditFee ? '（已鎖定）' : ''}
                      </strong>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>藍新交易號</span>
                      <span>{order.providerTransactionId ?? '尚未付款'}</span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaLabel}>建立時間</span>
                      <span>{new Date(order.createdAt).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' })}</span>
                    </div>
                  </div>

                  <div className={styles.controlsGrid}>
                    <label className={styles.fieldLabel}>
                      CAD 費用（{order.currency}）{canEditFee ? '・核准前可調整' : '・已鎖定（需先撤回才可改）'}
                      <input
                        className={styles.input}
                        type="number"
                        step={order.currency === 'TWD' ? '1' : '0.01'}
                        disabled={!canEditFee}
                        value={draft.feeMajor}
                        onChange={(e) => updateDraft(order.orderId, { feeMajor: e.target.value })}
                      />
                    </label>
                    <label className={styles.fieldLabel}>
                      給客戶的審核／進度備註
                      <textarea
                        className={styles.textarea}
                        value={draft.studioNote}
                        onChange={(e) => updateDraft(order.orderId, { studioNote: e.target.value })}
                        placeholder="例：結構確認可行，付款後約 3–5 個工作天提供 3D 預覽。"
                      />
                    </label>
                  </div>

                  {(order.status === 'cad_paid_in_progress' || order.status === 'cad_preview_ready' || order.status === 'production_in_progress') ? (
                    <div className={styles.controlsGrid}>
                      <label className={styles.fieldLabel}>
                        Stage 2 實石實測尺寸（mm）
                        <input
                          className={styles.input}
                          value={draft.stage2StoneDims}
                          onChange={(e) => updateDraft(order.orderId, { stage2StoneDims: e.target.value })}
                          placeholder="如 6.5 × 6.5 × 4.0 mm"
                        />
                      </label>
                      <label className={styles.fieldLabel}>
                        預估金重（g）
                        <input
                          className={styles.input}
                          value={draft.stage2MetalWeightG}
                          onChange={(e) => updateDraft(order.orderId, { stage2MetalWeightG: e.target.value })}
                          placeholder="如 4.2"
                        />
                      </label>
                      <label className={styles.fieldLabel}>
                        最終總報價（{order.currency}，自動扣除 CAD 費）
                        <input
                          className={styles.input}
                          type="number"
                          step={order.currency === 'TWD' ? '1' : '0.01'}
                          value={draft.stage2TotalQuoteMajor}
                          onChange={(e) => updateDraft(order.orderId, { stage2TotalQuoteMajor: e.target.value })}
                          placeholder={order.currency === 'TWD' ? '例：28000' : 'e.g. 880'}
                        />
                      </label>
                      <label className={styles.fieldLabel} style={{ gridColumn: '1 / -1' }}>
                        3D 預覽連結（選填，https://...，客戶可點擊檢視 3D 模型或渲染圖）
                        <input
                          className={styles.input}
                          type="url"
                          value={draft.stage2PreviewUrl}
                          onChange={(e) => updateDraft(order.orderId, { stage2PreviewUrl: e.target.value })}
                          placeholder="https://..."
                        />
                      </label>
                    </div>
                  ) : null}

                  {balance ? (
                    <div className={styles.feedbackOk}>
                      尾款核算：總報價 {formatCadMinorAmount(order.currency, balance.totalQuoteMinor)} − CAD 折抵{' '}
                      {formatCadMinorAmount(order.currency, balance.cadCreditMinor)} ＝ 實付尾款{' '}
                      <strong>{formatCadMinorAmount(order.currency, balance.balanceDueMinor)}</strong>
                    </div>
                  ) : null}

                  <div className={styles.btnRow}>
                    {canEditFee ? (
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'approve_for_payment', { includeFee: true })}
                      >
                        確認可開工・開放站內付款
                      </button>
                    ) : null}
                    {order.status === 'approved_awaiting_payment' ? (
                      <button
                        type="button"
                        className={styles.btnOutline}
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'withdraw_approval')}
                      >
                        撤回審核並改價
                      </button>
                    ) : null}
                    {order.status === 'submitted' || order.status === 'approved_awaiting_payment' ? (
                      <button
                        type="button"
                        className={styles.btnOutline}
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'request_revision')}
                      >
                        退回請客戶修改
                      </button>
                    ) : null}
                    {order.status === 'cad_paid_in_progress' ? (
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        disabled={isBusy}
                        onClick={() =>
                          void runAction(order, 'advance_stage', {
                            targetStatus: 'cad_preview_ready',
                            includeStage2: true,
                          })
                        }
                      >
                        回填金重・推進至 3D 預覽待定稿
                      </button>
                    ) : null}
                    {order.status === 'cad_preview_ready' ? (
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        disabled={isBusy}
                        onClick={() =>
                          void runAction(order, 'advance_stage', {
                            targetStatus: 'production_in_progress',
                            includeStage2: true,
                          })
                        }
                      >
                        代客定稿・進入製作
                      </button>
                    ) : null}
                    {order.status === 'production_in_progress' ? (
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        disabled={isBusy}
                        onClick={() =>
                          void runAction(order, 'advance_stage', {
                            targetStatus: 'completed',
                            includeStage2: true,
                          })
                        }
                      >
                        標記驗貨完成／已出貨
                      </button>
                    ) : null}
                    {order.status === 'approved_awaiting_payment' ||
                    order.status === 'needs_revision' ||
                    order.status === 'cad_preview_ready' ||
                    order.status === 'production_in_progress' ||
                    order.status === 'completed' ? (
                      <button
                        type="button"
                        className={styles.btnOutline}
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'resend_email')}
                      >
                        重寄通知信
                      </button>
                    ) : null}
                    {order.status === 'submitted' ||
                    order.status === 'needs_revision' ||
                    order.status === 'approved_awaiting_payment' ? (
                      <button
                        type="button"
                        className={styles.btnDanger}
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'cancel')}
                      >
                        取消工單
                      </button>
                    ) : null}
                    {order.status === 'cad_paid_in_progress' ||
                    order.status === 'cad_preview_ready' ||
                    order.status === 'production_in_progress' ||
                    order.status === 'completed' ? (
                      <button
                        type="button"
                        className={styles.btnDanger}
                        disabled={isBusy}
                        onClick={() => void runAction(order, 'mark_refunded')}
                      >
                        標記已退款
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={styles.btnOutline}
                      onClick={() =>
                        setExpanded((prev) => ({ ...prev, [order.orderId]: !prev[order.orderId] }))
                      }
                    >
                      {expanded[order.orderId] ? '收起交接清單' : '檢視 5 段交接清單'}
                    </button>
                  </div>

                  {fb ? (
                    <div className={fb.ok ? styles.feedbackOk : styles.feedbackErr}>{fb.text}</div>
                  ) : null}

                  {expanded[order.orderId] ? (
                    <pre className={styles.handoffPre}>{order.handoffText}</pre>
                  ) : null}

                  {(order.attempts ?? []).length > 0 ? (
                    <div className={styles.attemptsList}>
                      <strong>付款嘗試紀錄：</strong>
                      {(order.attempts ?? []).map((att) => (
                        <div key={att.attemptId}>
                          {att.providerRef} · {att.status} · {formatCadMinorAmount(att.currency, att.amountMinor)}
                          {att.providerTransactionId ? ` · Tx ${att.providerTransactionId}` : ''}
                          {att.anomalyNote ? ` · ⚠ ${att.anomalyNote}` : ''}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })
      )}
    </>
  );
}
