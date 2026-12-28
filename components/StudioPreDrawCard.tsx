'use client';

import Link from 'next/link';
import type {
  SpecReadiness,
  StudioDesignSpec,
  StudioSpecCategory,
  StudioSpecTone,
} from '../lib/studio/design-spec';
import { resolveSelectedStyles, type StudioLocale } from '../lib/studio/style-archetypes';
import type { StudioFreeTrialStatus } from '../lib/studio/trial-policy';
import styles from './studio-workspace.module.css';

const CATEGORY_OPTIONS: ReadonlyArray<{ id: StudioSpecCategory; labelEn: string; labelTw: string }> = [
  { id: 'ring', labelEn: 'Ring', labelTw: '戒指' },
  { id: 'pendant', labelEn: 'Pendant / Necklace', labelTw: '墜飾項鍊' },
  { id: 'bracelet', labelEn: 'Bracelet', labelTw: '手鍊' },
  { id: 'earring', labelEn: 'Earrings', labelTw: '耳飾' },
  { id: 'custom', labelEn: 'Custom Piece', labelTw: '客製造型' },
];

const TONE_OPTIONS: ReadonlyArray<{ id: StudioSpecTone; labelEn: string; labelTw: string }> = [
  { id: 'warm_gold', labelEn: 'Warm Gold', labelTw: '暖黃金' },
  { id: 'cool_white', labelEn: 'Silver / White / Dark', labelTw: '冷銀白・暗銀' },
  { id: 'rose_gold', labelEn: 'Rose Gold', labelTw: '玫瑰金' },
  { id: 'color_gem', labelEn: 'Color Gem Accent', labelTw: '彩寶撞色' },
];

const QUICK_DETAIL_CHIPS: Partial<Record<StudioSpecCategory, ReadonlyArray<{ en: string; tw: string }>>> = {
  ring: [
    { en: 'Solitaire center', tw: '單顆主石' },
    { en: 'Pavé band', tw: '排鑽戒圈' },
    { en: 'Sculptural metal', tw: '雕塑素金' },
  ],
  bracelet: [
    { en: 'Full diamond line', tw: '全圈鑲鑽' },
    { en: 'Hidden clasp', tw: '隱藏式扣頭' },
    { en: 'Minimal cuff', tw: '簡約手環' },
  ],
  pendant: [
    { en: 'Single focal stone', tw: '單墜聚焦' },
    { en: 'Symbolic motif', tw: '圖騰造型' },
    { en: 'Fine everyday chain', tw: '細鍊日常' },
  ],
  earring: [
    { en: 'Close stud', tw: '貼耳耳釘' },
    { en: 'Fluid drop', tw: '垂墜流線' },
    { en: 'Hoop silhouette', tw: '耳圈輪廓' },
  ],
};

export function StudioPreDrawCard({
  locale,
  authenticated = true,
  canDrawNow = true,
  dailyFreeAvailable = true,
  paidCreditsAvailable = 0,
  paidCreditsUsable = false,
  unlimitedTest = false,
  trialStatus = null,
  membershipPacksHref = '/membership#design-uses',
  membershipOrdersHref = '/membership#member-orders-title',
  entryPackPrice = '',
  spec,
  readiness,
  generating,
  generatingLabel,
  selectedQuickDetails = [],
  onSelectCategory,
  onSelectTone,
  onToggleQuickDetail,
  onRemoveStyle,
  onClearCustomStyle,
  onOpenStyles,
  onDraw,
}: {
  locale: StudioLocale;
  authenticated?: boolean;
  canDrawNow?: boolean;
  dailyFreeAvailable?: boolean;
  paidCreditsAvailable?: number;
  paidCreditsUsable?: boolean;
  unlimitedTest?: boolean;
  trialStatus?: StudioFreeTrialStatus | null;
  membershipPacksHref?: string;
  membershipOrdersHref?: string;
  entryPackPrice?: string;
  spec: StudioDesignSpec;
  readiness: SpecReadiness;
  generating: boolean;
  generatingLabel?: string;
  selectedQuickDetails?: string[];
  onSelectCategory: (category: StudioSpecCategory) => void;
  onSelectTone: (tone: StudioSpecTone) => void;
  onToggleQuickDetail?: (label: string) => void;
  onRemoveStyle: (styleId: string) => void;
  onClearCustomStyle: () => void;
  onOpenStyles: () => void;
  onDraw: () => void;
}) {
  const isTw = locale === 'zh-TW';
  const activeStyles = resolveSelectedStyles(spec.selectedStyles);
  const customStyle = spec.customStyle.trim();
  const lockedDetailSummary = [
    spec.metalPurity,
    spec.stoneOrMotif,
    spec.specialDetails,
    ...selectedQuickDetails,
    spec.hasReferenceImage ? (isTw ? '已附參考圖（依所選品類轉化）' : 'Reference photo attached') : '',
  ].filter(Boolean).join(' · ');
  const categoryQuickChips = spec.category ? QUICK_DETAIL_CHIPS[spec.category] ?? [] : [];

  return (
    <div className={styles.detailCard} style={{ gap: '0.78rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <strong className={styles.detailHeading} style={{ color: 'var(--nv-ink)' }}>
          {isTw ? '出圖前靈感要素確認' : 'Pre-Draw Design Elements'}
        </strong>
        <span className={styles.preDrawMeta} style={{ color: readiness.ready ? 'var(--nv-green)' : 'var(--nv-muted)', fontWeight: 600 }}>
          {isTw ? `已收集 ${readiness.completedCount}/4` : `${readiness.completedCount}/4 Ready`}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.36rem' }}>
        <span className={styles.preDrawSectionLabel} style={{ color: readiness.missingCategory ? 'var(--nv-warn)' : 'var(--nv-muted)' }}>
          {isTw ? '1. 飾品品類（必選）' : '1. Piece Type (Required)'}
        </span>
        <div className={styles.chipsRow} style={{ gap: '0.4rem' }}>
          {CATEGORY_OPTIONS.map((opt) => {
            const active = spec.category === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`${styles.chip} ${styles.preDrawChip} ${active ? styles.chipSelected : ''}`}
                onClick={() => onSelectCategory(opt.id)}
              >
                {active ? '✓ ' : ''}{isTw ? opt.labelTw : opt.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.36rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span className={styles.preDrawSectionLabel} style={{ color: 'var(--nv-muted)' }}>
            {isTw ? '2. 設計風格' : '2. Style World'}
          </span>
          <button type="button" className={styles.linkBtn} onClick={onOpenStyles}>
            {isTw ? '調整風格庫' : 'Edit styles'}
          </button>
        </div>
        {activeStyles.length > 0 || customStyle ? (
          <div className={styles.chipsRow} style={{ gap: '0.4rem' }}>
            {activeStyles.map((st) => (
              <button
                key={st.id}
                type="button"
                className={`${styles.chip} ${styles.preDrawChip} ${styles.chipSelected}`}
                onClick={() => onRemoveStyle(st.id)}
              >
                {isTw ? st.labelTw : st.labelEn} ×
              </button>
            ))}
            {customStyle ? (
              <button
                type="button"
                className={`${styles.chip} ${styles.preDrawChip} ${styles.chipSelected}`}
                onClick={onClearCustomStyle}
              >
                {customStyle} ×
              </button>
            ) : null}
          </div>
        ) : (
          <span style={{ color: '#2c2822', fontWeight: 600, fontSize: '0.86rem', lineHeight: 1.5 }}>
            {isTw ? '尚未鎖定風格（可點選 18 種風格或自由輸入）' : 'No style locked yet (pick from 18 worlds or describe freely)'}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.36rem' }}>
        <span className={styles.preDrawSectionLabel} style={{ color: 'var(--nv-muted)' }}>
          {isTw ? '3. 金屬色調' : '3. Metal & Tone'}
        </span>
        <div className={styles.chipsRow} style={{ gap: '0.4rem' }}>
          {TONE_OPTIONS.map((opt) => {
            const active = spec.tone === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`${styles.chip} ${styles.preDrawChip} ${active ? styles.chipSelected : ''}`}
                onClick={() => onSelectTone(opt.id)}
              >
                {active ? '✓ ' : ''}{isTw ? opt.labelTw : opt.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
        <span className={styles.preDrawSectionLabel} style={{ color: 'var(--nv-muted)' }}>
          {isTw ? '4. 已鎖定客戶要求（選填）' : '4. Locked Client Requirements (Optional)'}
        </span>
        {categoryQuickChips.length > 0 && onToggleQuickDetail ? (
          <div className={styles.chipsRow} style={{ gap: '0.35rem' }}>
            {categoryQuickChips.map((chip) => {
              const label = isTw ? chip.tw : chip.en;
              const active = selectedQuickDetails.includes(label);
              return (
                <button
                  key={label}
                  type="button"
                  className={`${styles.chip} ${styles.preDrawChip} ${active ? styles.chipSelected : ''}`}
                  onClick={() => onToggleQuickDetail(label)}
                >
                  {active ? '✓ ' : '+ '}{label}
                </button>
              );
            })}
          </div>
        ) : null}
        <span className={styles.detailRow}>
          {lockedDetailSummary || (isTw ? '尚未指定額外細節（完全由您自由決定）' : 'None locked yet — completely optional')}
        </span>
        <span style={{ color: '#2c2822', fontSize: '0.84rem', lineHeight: 1.55 }}>
          <strong style={{ color: '#1a1612', fontWeight: 700 }}>
            {isTw ? '設計師工藝建議（可微調）：' : 'Designer Craft Defaults (Adjustable): '}
          </strong>
          {isTw
            ? '未提及的鑲口、排列與比例將由工作室依配戴舒適度先行提案，不會視為您的硬性要求。'
            : 'Unspecified setting, layout, and proportions are proposed by the studio for wearability — never assumed as fixed client instructions.'}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', paddingTop: '0.5rem', borderTop: '1px solid var(--nv-rule)' }}>
        {generating ? (
          <p className={styles.preDrawMeta} style={{ margin: 0, color: 'var(--nv-green)', lineHeight: 1.48 }}>
            {isTw
              ? '背景繪製任務進行中，即使暫時關閉或重新整理頁面也會自動接續進度。'
              : 'Background sketch job in progress — your progress resumes automatically even if you refresh or return later.'}
          </p>
        ) : authenticated && !canDrawNow ? (
          <div
            style={{
              border: '1px solid rgba(154, 123, 79, 0.45)',
              background: '#fbf7ee',
              borderRadius: 10,
              padding: '0.72rem 0.85rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <p className={styles.preDrawMeta} style={{ margin: 0, color: '#1a1612', fontWeight: 700, fontSize: '0.86rem', lineHeight: 1.55 }}>
              {trialStatus?.reason === 'daily_limit'
                ? isTw
                  ? `今日免費試用額度已使用（試用期尚餘 ${trialStatus.freeRemainingTotal}/${trialStatus.freeTotalCap} 份，明日台北時間 00:00 自動恢復）。如需今天立即繼續出圖，可加購手繪次數（${entryPackPrice} 起，買完立即入帳）。`
                  : `Today’s free trial sketch is used (${trialStatus.freeRemainingTotal}/${trialStatus.freeTotalCap} remaining; resets midnight Taipei time). Add credits (${entryPackPrice} entry pack) to draw again right now.`
                : isTw
                  ? `免費試用額度已用完或到期。加購手繪次數（${entryPackPrice} 起，不限日期、每張仍含 3 次免費微調）即可立即繼續繪製。`
                  : `Your free trial allowance is complete. Add sketch credits (from ${entryPackPrice}, never expiring, 3 free refinements each) to keep designing.`}
            </p>
            <Link
              href={membershipPacksHref}
              className={styles.btnPrimary}
              style={{ width: '100%', textAlign: 'center', textDecoration: 'none' }}
            >
              {isTw
                ? `前往會員中心加購手繪次數（${entryPackPrice} 起）→`
                : `Add Sketch Credits on Membership (from ${entryPackPrice}) →`}
            </Link>
            <Link
              href={membershipOrdersHref}
              style={{ fontSize: '0.76rem', color: '#223c32', textAlign: 'center', textDecoration: 'underline', textUnderlineOffset: '3px' }}
            >
              {isTw ? '已付款但額度未顯示？前往訂單紀錄查詢 →' : 'Already paid and credits missing? Check order history →'}
            </Link>
          </div>
        ) : readiness.missingCategory ? (
          <p className={`${styles.importantHint} ${styles.importantHintWarn}`}>
            {isTw
              ? '重要提醒：請先點選或輸入飾品品類（如戒指、手鍊），確認品類後即可繪製。'
              : 'Important: Select or type a piece type (ring, bracelet, etc.) before drawing.'}
          </p>
        ) : readiness.missingDirection ? (
          <p className={styles.importantHint}>
            {isTw
              ? '重要提醒：請再補充一種「設計風格」（點上方「調整風格庫」）、在左側輸入想法，或附上參考圖，下方繪製按鈕即會啟用。'
              : 'Important: Add a style world (click "Edit styles" above), describe your idea on the left, or attach a reference photo to enable drawing.'}
          </p>
        ) : null}

        <button
          type="button"
          className={styles.btnPrimary}
          disabled={generating || !readiness.ready || (authenticated && !canDrawNow)}
          onClick={onDraw}
          style={{ width: '100%' }}
        >
          {generating
            ? (generatingLabel || (isTw ? '正在親手繪製專屬手稿…' : 'Illustrating your hand sketch…'))
            : !authenticated
              ? (isTw ? '確認要素，登入後免費繪製手繪稿' : 'Confirm & Sign In to Draw Free Sketch')
              : !canDrawNow
                ? (isTw ? '暫無可用額度（請先加購或明日再試）' : 'No Sketch Credit Available Today')
                : !unlimitedTest && !dailyFreeAvailable && paidCreditsUsable && paidCreditsAvailable > 0
                  ? (isTw
                      ? `確認以上要素，使用付費額度繪製（剩餘 ${paidCreditsAvailable} 次）`
                      : `Confirm & Draw Using Paid Credit (${paidCreditsAvailable} left)`)
                  : (isTw ? '確認以上要素，繪製免費手繪稿' : 'Confirm Elements & Draw Free Sketch')}
        </button>
        <span style={{ textAlign: 'center', color: '#2c2822', fontWeight: 600, fontSize: '0.82rem' }}>
          {isTw ? '已啟用品類鎖定、風格鎖定與雙面結構預檢' : 'Piece lock, style DNA lock & geometry check active'}
        </span>
      </div>
    </div>
  );
}
