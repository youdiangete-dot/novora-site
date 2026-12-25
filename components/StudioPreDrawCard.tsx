'use client';

import type {
  SpecReadiness,
  StudioDesignSpec,
  StudioSpecCategory,
  StudioSpecTone,
} from '../lib/studio/design-spec';
import { resolveSelectedStyles, type StudioLocale } from '../lib/studio/style-archetypes';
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

export function StudioPreDrawCard({
  locale,
  authenticated = true,
  spec,
  readiness,
  generating,
  onSelectCategory,
  onSelectTone,
  onRemoveStyle,
  onClearCustomStyle,
  onOpenStyles,
  onDraw,
}: {
  locale: StudioLocale;
  authenticated?: boolean;
  spec: StudioDesignSpec;
  readiness: SpecReadiness;
  generating: boolean;
  onSelectCategory: (category: StudioSpecCategory) => void;
  onSelectTone: (tone: StudioSpecTone) => void;
  onRemoveStyle: (styleId: string) => void;
  onClearCustomStyle: () => void;
  onOpenStyles: () => void;
  onDraw: () => void;
}) {
  const isTw = locale === 'zh-TW';
  const activeStyles = resolveSelectedStyles(spec.selectedStyles);
  const customStyle = spec.customStyle.trim();
  const detailSummary = [
    spec.metalPurity,
    spec.stoneOrMotif,
    spec.specialDetails,
    spec.hasReferenceImage ? (isTw ? '已附參考圖（將依所選品類轉化）' : 'Reference photo attached') : '',
  ].filter(Boolean).join(' · ');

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
          <span className={styles.muted}>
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

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        <span className={styles.preDrawSectionLabel} style={{ color: 'var(--nv-muted)' }}>
          {isTw ? '4. 靈感與細節' : '4. Motifs & Details'}
        </span>
        <span className={styles.detailRow}>
          {detailSummary || (isTw ? '可在左側補充寶石、成色、扣頭或刻字要求' : 'Add optional stone, karat, clasp, or engraving details on the left')}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', paddingTop: '0.5rem', borderTop: '1px solid var(--nv-rule)' }}>
        {readiness.missingCategory ? (
          <p className={styles.preDrawMeta} style={{ margin: 0, color: 'var(--nv-warn)', lineHeight: 1.45 }}>
            {isTw ? '請先點選或輸入飾品品類（如戒指、手鍊），確認品類後即可繪製。' : 'Select or type a piece type (ring, bracelet, etc.) before drawing.'}
          </p>
        ) : readiness.missingDirection ? (
          <p className={styles.muted}>
            {isTw ? '再補充一種風格、故事或參考圖，手繪稿會更貼合您的心意。' : 'Share a style, motif, or reference image to tailor your sketch.'}
          </p>
        ) : null}

        <button
          type="button"
          className={styles.btnPrimary}
          disabled={generating || !readiness.ready}
          onClick={onDraw}
          style={{ width: '100%' }}
        >
          {generating
            ? (isTw ? '正在親手繪製專屬手稿…' : 'Illustrating your hand sketch…')
            : !authenticated
              ? (isTw ? '確認要素，登入後免費繪製手繪稿' : 'Confirm & Sign In to Draw Free Sketch')
              : (isTw ? '確認以上要素，繪製免費手繪稿' : 'Confirm Elements & Draw Free Sketch')}
        </button>
        <span className={styles.muted} style={{ textAlign: 'center' }}>
          {isTw ? '已啟用品類鎖定、風格鎖定與雙面結構預檢' : 'Piece lock, style DNA lock & geometry check active'}
        </span>
      </div>
    </div>
  );
}
