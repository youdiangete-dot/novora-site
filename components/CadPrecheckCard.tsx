'use client';

import { useMemo, useRef, useState } from 'react';
import {
  BAILS,
  BAND_WIDTH_OPTIONS,
  BANDS,
  buildCadPrecheckSnapshot,
  buildCadPrecheckSummary,
  CAD_CATEGORIES,
  CAD_HERO_PLATES,
  CHAINS,
  computeCadPrecheckIssues,
  computeCadReceiptFingerprint,
  confirmAllDisplayedDefaults,
  createDefaultCadPrecheckState,
  CUT_WIDTH_FACTORS,
  CUTS,
  CUSTOM_BACKS,
  EAR_BACKS,
  FINISHES,
  formatCadSpecForInquiry,
  getAllowedClasps,
  getAllowedPearlMounts,
  getAllowedSettings,
  getCadTileUrl,
  getCutOverlayUrl,
  getEngravingPosOptions,
  getPearlOverlayUrl,
  HAND_SCALE_BASE_URL,
  HAND_SCALE_META,
  HEIGHTS,
  METALS,
  PEARL_SCALES,
  PEARL_SHAPES,
  PEARL_TYPES,
  PEARL_WIDTH_FACTORS,
  POINTED_OR_CUSTOM_CUTS,
  resolveActiveStoneMetrics,
  RING_SIZES,
  sanitizeCadPrecheckState,
  SPECIALTY_CUT_PRESETS,
  STONE_SCALES,
  type CadBandWidth,
  type CadChainLen,
  type CadChainThickness,
  type CadDelegateKey,
  type CadEarPair,
  type CadEarSize,
  type CadEngravingFont,
  type CadEngravingMode,
  type CadOptionItem,
  type CadPendantOrient,
  type CadPendantSize,
  type CadPrecheckState,
  type CadSlotKey,
  type CadStoneSource,
} from '../lib/studio/cad-precheck';
import { buildStudioMailtoUrl, NOVORA_STUDIO_EMAIL } from '../lib/studio/i18n';
import { getStudioPricing } from '../lib/studio/pricing';
import type { LocalizedDetailCard, SketchBriefForGuard } from '../lib/studio/sketch-guardrails';
import type { StudioLocale } from '../lib/studio/style-archetypes';
import styles from './cad-precheck-card.module.css';

export type CadPrecheckCardProps = {
  locale: StudioLocale;
  mode: 'studio' | 'standalone';
  initialBrief?: SketchBriefForGuard | null;
  initialDetailNotes?: LocalizedDetailCard | null;
  sketchId?: string | null;
  assetId?: string | null;
  sketchTitle?: string | null;
  sketchAssetUrl?: string | null;
  initialMemberEmail?: string | null;
  onClose?: () => void;
};

type SubmitSuccess = {
  inquiryId: string;
  receipt: string;
  emailStatus: 'sent' | 'local_recorded';
  studioEmail: string;
  mailtoUrl: string;
};

function BenzeneCutSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <polygon
        points="40,6 69,23 69,57 40,74 11,57 11,23"
        fill="rgba(244,247,248,0.85)"
        stroke="#4a433a"
        strokeWidth="1.6"
      />
      <polygon
        points="40,18 59,29 59,51 40,62 21,51 21,29"
        fill="rgba(255,255,255,0.75)"
        stroke="#7a7062"
        strokeWidth="1.1"
      />
      <line x1="40" y1="6" x2="40" y2="18" stroke="#7a7062" strokeWidth="1" />
      <line x1="69" y1="23" x2="59" y2="29" stroke="#7a7062" strokeWidth="1" />
      <line x1="69" y1="57" x2="59" y2="51" stroke="#7a7062" strokeWidth="1" />
      <line x1="40" y1="74" x2="40" y2="62" stroke="#7a7062" strokeWidth="1" />
      <line x1="11" y1="57" x2="21" y2="51" stroke="#7a7062" strokeWidth="1" />
      <line x1="11" y1="23" x2="21" y2="29" stroke="#7a7062" strokeWidth="1" />
      <circle cx="40" cy="40" r="10" fill="none" stroke="#9a7b4f" strokeWidth="1" strokeDasharray="3 2" />
    </svg>
  );
}

export default function CadPrecheckCard({
  locale,
  mode,
  initialBrief = null,
  initialDetailNotes = null,
  sketchId = null,
  assetId = null,
  sketchTitle = null,
  sketchAssetUrl = null,
  initialMemberEmail = null,
  onClose,
}: CadPrecheckCardProps) {
  const isTw = locale === 'zh-TW';
  const t = (zh: string, en: string) => (isTw ? zh : en);
  const pricing = getStudioPricing(locale);

  const [state, setState] = useState<CadPrecheckState>(() =>
    createDefaultCadPrecheckState({
      locale,
      brief: initialBrief,
      detailNotes: initialDetailNotes,
      mode,
    }),
  );
  const [showMeasureHelp, setShowMeasureHelp] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [lockedReceipt, setLockedReceipt] = useState<string | null>(null);
  const [clientEmail, setClientEmail] = useState(initialMemberEmail ?? '');
  const [clientName, setClientName] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [submitFallbackMailto, setSubmitFallbackMailto] = useState<string | null>(null);
  const [submitDone, setSubmitDone] = useState<SubmitSuccess | null>(null);

  const stripRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const updateState = (
    updater: (prev: CadPrecheckState) => CadPrecheckState,
    markSlots: CadSlotKey[] = [],
    options?: { skipSanitize?: boolean },
  ) => {
    setLockedReceipt(null);
    setSubmitDone(null);
    setSubmitErr(null);
    setSubmitFallbackMailto(null);
    setState((prev) => {
      const next = updater({ ...prev, locale });
      if (markSlots.length > 0) {
        const cf = { ...next.confirmedFields };
        const del = { ...next.delegated };
        for (const sk of markSlots) {
          cf[sk] = 'user';
          if (sk in del) del[sk as CadDelegateKey] = false;
        }
        next.confirmedFields = cf;
        next.delegated = del;
      }
      return options?.skipSanitize ? next : sanitizeCadPrecheckState(next);
    });
  };

  const toggleDelegate = (key: CadDelegateKey) => {
    updateState((prev) => {
      const willDelegate = !prev.delegated[key];
      const nextConfirmed = { ...prev.confirmedFields };
      if (willDelegate) delete nextConfirmed[key as CadSlotKey];
      return {
        ...prev,
        delegated: {
          ...prev.delegated,
          [key]: willDelegate,
        },
        confirmedFields: nextConfirmed,
      };
    });
  };

  const handleConfirmAllDefaults = () => {
    updateState((prev) => confirmAllDisplayedDefaults(prev));
  };

  const scrollStrip = (id: string, dir: -1 | 1) => {
    const el = stripRefs.current[id];
    if (el) el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const current = useMemo(() => ({ ...state, locale }), [state, locale]);
  const issues = useMemo(() => computeCadPrecheckIssues(current), [current]);
  const summary = useMemo(() => buildCadPrecheckSummary(current), [current]);
  const snapshot = useMemo(() => buildCadPrecheckSnapshot(current), [current]);
  const allowedSettings = useMemo(() => getAllowedSettings(current), [current]);
  const allowedPearlMounts = useMemo(() => getAllowedPearlMounts(current), [current]);
  const allowedClasps = useMemo(() => getAllowedClasps(current), [current]);
  const engPosOptions = useMemo(
    () => getEngravingPosOptions(current.category, locale),
    [current.category, locale],
  );
  const stoneMetrics = useMemo(() => resolveActiveStoneMetrics(current), [current]);

  const rs = RING_SIZES[current.ringSizeIdx] ?? RING_SIZES[2];
  const sc = STONE_SCALES[current.stoneScaleIdx] ?? STONE_SCALES[5];
  const pm = PEARL_SCALES[current.pearlMmIdx] ?? PEARL_SCALES[1];
  const isColored =
    current.stoneSource === 'sapphire' || current.stoneSource === 'emerald';

  const totalSlots =
    summary.confirmed.length + summary.delegated.length + summary.pending.length;
  const resolvedSlots = summary.confirmed.length + summary.delegated.length;
  const pct = Math.round((resolvedSlots / Math.max(1, totalSlots)) * 100);

  const pendingKeySet = useMemo(
    () => new Set(summary.pending.map((p) => p.slotKey)),
    [summary.pending],
  );

  const sectionHasPending = (keys: CadSlotKey[]) => keys.some((k) => pendingKeySet.has(k));

  const heroSrc =
    mode === 'studio' &&
    sketchAssetUrl &&
    current.category === (initialBrief?.category ?? current.category)
      ? sketchAssetUrl
      : CAD_HERO_PLATES[current.category];

  const scaleCaption =
    current.category === 'ring'
      ? t('實物比例參考 · 女生無名指寬約 15.5 mm', 'True scale · ~15.5 mm finger width')
      : t(
          '實物毫米參照（借 15.5 mm 指寬做 1:1 比例尺，非戒指造型）',
          'True mm benchmark (15.5 mm finger width, not a ring layout)',
        );

  const displayStoneMm = stoneMetrics.valid && stoneMetrics.mm !== null ? stoneMetrics.mm : sc.mm;
  const stoneOverlayWidthPct = Math.min(
    42,
    HAND_SCALE_META.fingerWidthPct *
      ((displayStoneMm * CUT_WIDTH_FACTORS[current.cut]) / 15.5),
  ).toFixed(2);

  const handleLockSpec = () => {
    if (issues.blocking.length > 0) return;
    const fp = computeCadReceiptFingerprint(snapshot);
    setLockedReceipt(fp);
    setSubmitErr(null);
    setSubmitDone(null);
  };

  const handleSubmitCadSpec = async () => {
    if (!lockedReceipt || submitting || !clientEmail.trim()) return;
    setSubmitting(true);
    setSubmitErr(null);
    setSubmitFallbackMailto(null);
    const { messageBlock, briefSummaryLine } = formatCadSpecForInquiry(
      snapshot,
      lockedReceipt,
      locale,
    );
    const fullNote = extraNote.trim()
      ? `${extraNote.trim()}\n\n${messageBlock}`
      : messageBlock;
    const resolvedTitle =
      sketchTitle?.trim() ||
      t(`3D CAD 規格確認 — ${lockedReceipt}`, `3D CAD Spec — ${lockedReceipt}`);
    try {
      const res = await fetch('/api/studio-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale,
          clientEmail: clientEmail.trim(),
          ...(clientName.trim() ? { clientName: clientName.trim() } : {}),
          message: fullNote,
          ...(sketchId ? { sketchId } : {}),
          ...(assetId ? { assetId } : {}),
          title: resolvedTitle,
          briefSummary: briefSummaryLine,
          cadSpec: snapshot,
          cadReceipt: lockedReceipt,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
        mailtoUrl?: string;
        studioEmail?: string;
        inquiry?: { inquiryId?: string; emailStatus?: 'sent' | 'local_recorded' };
      } | null;
      if (!res.ok || !json?.inquiry?.inquiryId) {
        setSubmitErr(
          json?.error ||
            t(
              `暫時無法送出規格單，請稍後重試或直接寄信至 ${NOVORA_STUDIO_EMAIL}。`,
              `Could not submit your CAD spec right now. Please retry or email ${NOVORA_STUDIO_EMAIL}.`,
            ),
        );
        if (json?.mailtoUrl) setSubmitFallbackMailto(json.mailtoUrl);
        return;
      }
      setSubmitDone({
        inquiryId: json.inquiry.inquiryId,
        receipt: lockedReceipt,
        emailStatus: json.inquiry.emailStatus === 'sent' ? 'sent' : 'local_recorded',
        studioEmail: json.studioEmail || NOVORA_STUDIO_EMAIL,
        mailtoUrl:
          json.mailtoUrl ||
          buildStudioMailtoUrl({
            locale,
            inquiryRef: json.inquiry.inquiryId,
            sketchId: sketchId ?? undefined,
            title: resolvedTitle,
            summary: briefSummaryLine,
            note: fullNote,
          }),
      });
    } catch {
      setSubmitErr(
        t(
          '網路連線異常，請稍後再試或改用郵件程式送出。',
          'Network error. Please retry or send via your email app.',
        ),
      );
      setSubmitFallbackMailto(
        buildStudioMailtoUrl({
          locale,
          sketchId: sketchId ?? undefined,
          title: resolvedTitle,
          summary: briefSummaryLine,
          note: fullNote,
        }),
      );
    } finally {
      setSubmitting(false);
    }
  };

  function renderSlotBadge(keys: CadSlotKey[]) {
    if (sectionHasPending(keys)) {
      return <span className={styles.pendingBadge}>{t('尚有待確認', 'Pending')}</span>;
    }
    return <span className={styles.confirmedBadge}>✓ {t('已確認', 'Ready')}</span>;
  }

  function renderStrip<T extends string>(
    id: string,
    title: string,
    items: readonly CadOptionItem<T>[],
    currentValue: T,
    slotKey: CadSlotKey,
    delegateKey: CadDelegateKey,
    onPick: (value: T) => void,
    extraControl?: React.ReactNode,
    disabledReasonFn?: (item: CadOptionItem<T>) => string | null,
  ) {
    const isDel = Boolean(current.delegated[delegateKey]);
    const isConfirmed = Boolean(current.confirmedFields[slotKey]);
    return (
      <div className={styles.stripWrap}>
        <div className={styles.stripHead}>
          <div className={styles.stripTitleRow}>
            <h4 className={styles.stripTitle}>{title}</h4>
            {isDel ? (
              <span className={styles.delegatedTag}>
                ◇ {t('已委託設計師建議', 'Delegated to atelier')}
              </span>
            ) : !isConfirmed ? (
              <span className={styles.pendingBadge}>{t('待點選', 'Select')}</span>
            ) : null}
          </div>
          <div className={styles.stripControls}>
            {extraControl}
            <button
              type="button"
              onClick={() => toggleDelegate(delegateKey)}
              className={`${styles.delegateLink} ${isDel ? styles.delegateLinkActive : ''}`}
            >
              {isDel
                ? t('改回自行選擇', 'Choose myself')
                : t('不確定，請設計師建議', 'Let studio recommend')}
            </button>
            <div className={styles.scrollBtns}>
              <button
                type="button"
                className={styles.scrollBtn}
                onClick={() => scrollStrip(id, -1)}
                aria-label={t('向左滑動', 'Scroll left')}
              >
                ‹
              </button>
              <button
                type="button"
                className={styles.scrollBtn}
                onClick={() => scrollStrip(id, 1)}
                aria-label={t('向右滑動', 'Scroll right')}
              >
                ›
              </button>
            </div>
          </div>
        </div>
        <div
          ref={(el) => {
            stripRefs.current[id] = el;
          }}
          className={`${styles.pickerStrip} ${isDel ? styles.dimmed : ''}`}
        >
          {items.map((item) => {
            const blockedReason = disabledReasonFn ? disabledReasonFn(item) : null;
            const active = !isDel && !blockedReason && currentValue === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={Boolean(blockedReason)}
                title={blockedReason ?? undefined}
                onClick={() => {
                  if (blockedReason) return;
                  onPick(item.id);
                }}
                className={`${styles.specimen} ${active ? styles.specimenSelected : ''}`}
              >
                {active && isConfirmed ? <span className={styles.stampCheck}>✓</span> : null}
                <div className={styles.artFrame}>
                  {item.img === 'cut_custom' ? (
                    <BenzeneCutSvg className={styles.inlineHexSvg} />
                  ) : (
                    <img
                      src={getCadTileUrl(item.img)}
                      alt={t(item.zh, item.en)}
                      loading="lazy"
                    />
                  )}
                </div>
                <div className={styles.specimenTitle}>{t(item.zh, item.en)}</div>
                <div className={styles.specimenTip}>
                  {blockedReason || t(item.tipZh, item.tipEn)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root} data-locale={locale}>
      <header className={styles.header}>
        <div className={styles.headerTitleGroup}>
          <div className={styles.eyebrow}>
            NOVORA · {t('手稿簿工藝圖鑑', 'Atelier Specification Folio')}
          </div>
          <h2 className={styles.heading}>
            {t(
              '手繪稿完成後的 3D CAD 規格對話卡',
              'From Hand Sketch to 3D CAD — Specification Folio',
            )}
          </h2>
        </div>
        <div className={styles.headerMeta}>
          <span className={styles.feeTag}>
            {t('可噴蠟 3D CAD', 'Castable 3D CAD')} · {pricing.cadPrice}
          </span>
          {onClose ? (
            <button type="button" className={styles.closeBtn} onClick={onClose}>
              {t('收起規格卡', 'Close Folio')}
            </button>
          ) : null}
        </div>
      </header>

      <nav className={styles.catNav} aria-label={t('切換作品品類', 'Piece categories')}>
        <span className={styles.catNavLabel}>
          {t('依作品類型展開：', 'Switch piece study:')}
        </span>
        {CAD_CATEGORIES.map((c, idx) => (
          <button
            key={c.id}
            type="button"
            onClick={() => updateState((prev) => ({ ...prev, category: c.id }), ['category'])}
            className={`${styles.stageTab} ${current.category === c.id ? styles.stageTabActive : ''}`}
          >
            <span className={styles.tabNum}>0{idx + 1}</span>
            {t(c.zh, c.en)}
          </button>
        ))}
      </nav>

      <div className={styles.layoutGrid}>
        <aside className={styles.leftCol}>
          <div className={styles.sheet}>
            <div className={styles.folioTopRow}>
              <span className={styles.folioBrand}>NOVORA</span>
              <span className={styles.folioTag}>
                {mode === 'studio' && sketchId
                  ? t('本次手繪稿規格綁定', 'Linked to Approved Sketch')
                  : t('工藝圖鑑參考範例', 'Studio Reference Plate')}
              </span>
            </div>
            <div className={styles.heroFrame}>
              <img
                src={heroSrc}
                alt={sketchTitle || t('手繪參考圖', 'Approved sketch reference')}
                className={styles.heroImg}
              />
            </div>
            {sketchTitle || sketchId ? (
              <div className={styles.sketchMeta}>
                <span>{sketchTitle || t('專屬概念稿', 'Bespoke Sketch')}</span>
                {sketchId ? <span className={styles.sketchIdBadge}>{sketchId}</span> : null}
              </div>
            ) : null}
            <p className={styles.heroCaption}>
              {t(
                '※ 圖紙左上角標誌僅為工作室紙面抬頭，不會自動刻在實物金屬上。',
                '※ Top-left NOVORA mark is paper letterhead only, never engraved unless requested.',
              )}
            </p>
            <div className={styles.progressWrap}>
              <div className={styles.progressRow}>
                <span>{t('規格確認進度', 'Specification progress')}</span>
                <span className={styles.progressVal} data-testid="cad-progress">
                  {summary.confirmed.length} / {totalSlots}
                  {summary.delegated.length > 0
                    ? `（${summary.delegated.length} ${t('委託', 'del.')}）`
                    : ''}
                  {summary.pending.length > 0
                    ? ` · ${summary.pending.length} ${t('待確認', 'pending')}`
                    : ''}
                </span>
              </div>
              <div className={styles.progressTrack}>
                <div className={styles.progressFill} style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>

          {!issues.blocking.length && !issues.advisories.length ? (
            <div className={styles.issueOk}>
              ✓{' '}
              {t(
                '目前所有工藝與結構選項均已確認且彼此相容，可直接鎖定規格並送交工作室準備 CAD。',
                'All selected craft details are confirmed, consistent, and ready for CAD drafting.',
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {issues.blocking.length > 0 ? (
                <div className={styles.issueBlock} role="alert">
                  <strong>{t('需修正後方可鎖定送出', 'Action Required')}</strong>
                  {issues.blocking.map((m, i) => (
                    <span key={i}>— {m}</span>
                  ))}
                </div>
              ) : null}
              {issues.advisories.length > 0 ? (
                <div className={styles.issueWarn} role="status">
                  <strong>{t('工藝結構提醒', 'Craft Advisory')}</strong>
                  {issues.advisories.map((m, i) => (
                    <span key={i}>— {m}</span>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </aside>

        <div className={styles.rightCol}>
          {/* Section I: Metal & Finish */}
          <section className={styles.sheet}>
            <div className={styles.sectionHead}>
              <div className={styles.sectionHeadTitle}>
                <span className={styles.sectionNum}>I.</span>
                <h3 className={styles.sectionTitle}>
                  {t('貴金屬純度、色澤與表面肌理', 'Precious Metal, Purity & Finish')}
                </h3>
                {renderSlotBadge(['metal', 'finish'])}
              </div>
              <div className={styles.sectionHeadRight}>
                <span className={styles.mutedItalic}>
                  {t('僅 14K / 18K / PT950 / S925（禁 9K/10K）', '14K / 18K / PT950 / S925 only')}
                </span>
                <button
                  type="button"
                  onClick={() => toggleDelegate('metal')}
                  className={`${styles.delegateLink} ${current.delegated.metal ? styles.delegateLinkActive : ''}`}
                >
                  {current.delegated.metal
                    ? t('改回自選', 'Choose myself')
                    : t('不確定，請設計師建議', 'Let studio recommend')}
                </button>
              </div>
            </div>

            <div className={`${styles.metalGrid} ${current.delegated.metal ? styles.dimmed : ''}`}>
              {METALS.map((m) => {
                const active = !current.delegated.metal && current.metal === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateState((prev) => ({ ...prev, metal: m.id }), ['metal'])}
                    className={`${styles.metalBtn} ${active ? styles.metalBtnActive : ''}`}
                  >
                    <span className={styles.swatch} style={{ background: m.swatch }} />
                    <span className={styles.metalText}>
                      <span className={styles.metalName}>{t(m.zh, m.en)}</span>
                      <span className={styles.metalNote}>{t(m.noteZh, m.noteEn)}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {renderStrip(
              'finishes',
              t('金屬表面肌理圖鑑（左右滑動挑選）', 'Surface Finish Studies'),
              FINISHES,
              current.finish,
              'finish',
              'finish',
              (v) => updateState((prev) => ({ ...prev, finish: v }), ['finish']),
            )}
          </section>

          {/* Section II: Gemstones / Pearls */}
          <section className={styles.sheet}>
            <div className={styles.sectionHead}>
              <div className={styles.sectionHeadTitle}>
                <span className={styles.sectionNum}>II.</span>
                <h3 className={styles.sectionTitle}>
                  {current.stoneSource === 'pearl'
                    ? t('珍珠品系、珠形直徑與珠托工藝', 'Pearl Origin, Shape & Mounting Craft')
                    : t('寶石來源、佈局與鑲嵌工藝', 'Gemstones, Layout & Setting Craft')}
                </h3>
                {renderSlotBadge(
                  current.hasStones
                    ? current.stoneSource === 'pearl'
                      ? ['stoneConfig', 'pearlShape', 'pearlSize', 'pearlMount']
                      : ['stoneConfig', 'cut', 'stoneSize', 'setting']
                    : ['stoneConfig'],
                )}
              </div>
              <label className={styles.toggleLabel}>
                <input
                  type="checkbox"
                  checked={current.hasStones}
                  onChange={(e) =>
                    updateState(
                      (prev) => ({ ...prev, hasStones: e.target.checked }),
                      ['stoneConfig'],
                    )
                  }
                />
                {t('包含寶石／珍珠（素金可取消）', 'Includes stones / pearls')}
              </label>
            </div>

            {current.hasStones ? (
              <>
                <div className={styles.chipRow}>
                  {(
                    [
                      ['lab_diamond', t('培育鑽石（CIBJO 標準）', 'Lab-Grown Diamond')],
                      ['natural_diamond', t('天然鑽石', 'Natural Diamond')],
                      ['sapphire', t('藍寶石', 'Sapphire')],
                      ['emerald', t('祖母綠', 'Emerald')],
                      ['pearl', t('珍珠', 'Pearl')],
                    ] as [CadStoneSource, string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, stoneSource: val }), ['stoneConfig'])
                      }
                      className={`${styles.chip} ${current.stoneSource === val ? styles.chipActive : ''}`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {current.stoneSource === 'pearl' ? (
                  <div className={styles.sectionDivider}>
                    <div className={styles.chipRow}>
                      <span className={styles.mutedItalic}>
                        {t('珍珠品系與色澤：', 'Pearl type & overtone:')}
                      </span>
                      {PEARL_TYPES.map((pt) => (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() =>
                            updateState((prev) => ({ ...prev, pearlType: pt.id }), ['stoneConfig'])
                          }
                          className={`${styles.chip} ${current.pearlType === pt.id ? styles.chipActive : ''}`}
                        >
                          {t(pt.zh, pt.en)}
                        </button>
                      ))}
                    </div>
                    <p className={styles.noteBorder}>
                      {t(
                        '珍珠屬天然有機寶石，無刻面切割、亦不以克拉（ct）計量；已自動切換為珍珠專屬「形狀 · 毫米直徑 · 珠托工藝」。',
                        'Pearls have organic shapes measured in mm diameter (not carat or faceted cuts). Switched to dedicated pearl options below.',
                      )}
                    </p>
                    {renderStrip(
                      'pearl-shapes',
                      t('珍珠形狀水彩圖鑑（4 款）', 'Pearl Shape Studies (4)'),
                      PEARL_SHAPES,
                      current.pearlShape,
                      'pearlShape',
                      'pearlShape',
                      (v) => updateState((prev) => ({ ...prev, pearlShape: v }), ['pearlShape']),
                    )}
                    <div className={styles.subBox}>
                      <div className={styles.subBoxTop}>
                        <div>
                          <h4 className={styles.subBoxHeading}>
                            {t('珍珠毫米直徑比例尺（mm）', 'Pearl Diameter Hand Scale (mm)')}
                          </h4>
                          <p className={styles.subBoxSub}>
                            {t(
                              '拖動滑桿或切換上方珠形，即時預覽手部佩戴大小',
                              'Slide or switch pearl shape above to preview true mm scale',
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleDelegate('pearlSize')}
                          className={`${styles.delegateLink} ${current.delegated.pearlSize ? styles.delegateLinkActive : ''}`}
                        >
                          {current.delegated.pearlSize
                            ? t('改回自選直徑', 'Set myself')
                            : t('不確定，請設計師建議', 'Let studio recommend')}
                        </button>
                      </div>
                      <div
                        className={`${styles.scaleGrid} ${current.delegated.pearlSize ? styles.dimmed : ''}`}
                      >
                        <div className={styles.rangeCol}>
                          <input
                            type="range"
                            className={styles.range}
                            min={0}
                            max={PEARL_SCALES.length - 1}
                            step={1}
                            value={current.pearlMmIdx}
                            onChange={(e) =>
                              updateState(
                                (prev) => ({ ...prev, pearlMmIdx: Number(e.target.value) }),
                                ['pearlSize'],
                              )
                            }
                          />
                          <div className={styles.scaleTicks}>
                            <span>6.5mm</span>
                            <span>8.0mm</span>
                            <span>9.5mm</span>
                            <span>11mm</span>
                            <span>13mm</span>
                          </div>
                          <div className={styles.readout}>
                            <strong>{pm.mm.toFixed(1)} mm</strong> ·{' '}
                            <span className={styles.brassItalic}>{t(pm.zh, pm.en)}</span>
                          </div>
                        </div>
                        <div className={styles.stickyHandCard}>
                          <div className={styles.handStage}>
                            <img
                              src={HAND_SCALE_BASE_URL}
                              alt={t('手部比例尺', 'Hand scale study')}
                              className={styles.handBaseImg}
                            />
                            <img
                              src={getPearlOverlayUrl(current.pearlShape)}
                              alt={current.pearlShape}
                              className={styles.handOverlayImg}
                              style={{
                                left: `${HAND_SCALE_META.cxPct}%`,
                                top: `${HAND_SCALE_META.cyPct}%`,
                                width: `${(
                                  HAND_SCALE_META.fingerWidthPct *
                                  ((pm.mm * PEARL_WIDTH_FACTORS[current.pearlShape]) / 15.5)
                                ).toFixed(2)}%`,
                              }}
                            />
                          </div>
                          <div className={styles.handCaption}>{scaleCaption}</div>
                        </div>
                      </div>
                    </div>
                    {renderStrip(
                      'pearl-mounts',
                      t(
                        `珍珠鑲嵌與珠托工藝（${allowedPearlMounts.length} 款適用當前品類）`,
                        `Pearl Mounting Studies (${allowedPearlMounts.length} for piece)`,
                      ),
                      allowedPearlMounts,
                      current.pearlMount,
                      'pearlMount',
                      'pearlMount',
                      (v) => updateState((prev) => ({ ...prev, pearlMount: v }), ['pearlMount']),
                    )}
                  </div>
                ) : (
                  <div className={styles.sectionDivider}>
                    <div className={styles.chipRow}>
                      <span className={styles.mutedItalic}>
                        {t('寶石佈局邏輯：', 'Stone arrangement:')}
                      </span>
                      {(
                        [
                          ['solitaire', t('單主石', 'Solitaire')],
                          ['center_plus_accent', t('主石＋配石', 'Center + Accents')],
                          ['continuous_line', t('排鑽／連續滿鑲', 'Continuous Line')],
                        ] as const
                      ).map(([v, l]) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            updateState((prev) => ({ ...prev, stoneLogic: v }), ['stoneConfig'])
                          }
                          className={`${styles.chip} ${current.stoneLogic === v ? styles.chipActive : ''}`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>

                    {current.stoneLogic === 'center_plus_accent' ? (
                      <div className={styles.chipRow}>
                        <span className={styles.mutedItalic}>
                          {t('配石配置：', 'Accent stones:')}
                        </span>
                        {(
                          [
                            ['shoulder_pave', t('戒肩／兩側微鑲', 'Pavé shoulders')],
                            ['halo', t('圍鑲光環', 'Halo surround')],
                            ['trilogy', t('兩側對稱配石', 'Side stones')],
                            ['none', t('暫無配石', 'None')],
                          ] as const
                        ).map(([v, l]) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              updateState((prev) => ({ ...prev, accentStyle: v }), ['stoneConfig'])
                            }
                            className={`${styles.chip} ${current.accentStyle === v ? styles.chipActive : ''}`}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {current.stoneLogic === 'continuous_line' ? (
                      <div className={styles.chipRow}>
                        <span className={styles.mutedItalic}>{t('排數：', 'Rows:')}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateState((prev) => ({ ...prev, lineRows: 'single' }), ['stoneConfig'])
                          }
                          className={`${styles.chip} ${current.lineRows === 'single' ? styles.chipActive : ''}`}
                        >
                          {t('單排', 'Single row')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateState((prev) => ({ ...prev, lineRows: 'double' }), ['stoneConfig'])
                          }
                          className={`${styles.chip} ${current.lineRows === 'double' ? styles.chipActive : ''}`}
                        >
                          {t('雙排', 'Double row')}
                        </button>
                        {current.category === 'ring' ? (
                          <>
                            <span className={styles.mutedItalic} style={{ marginLeft: '0.4rem' }}>
                              {t('覆蓋範圍：', 'Coverage:')}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateState(
                                  (prev) => ({ ...prev, lineCoverage: 'full' }),
                                  ['stoneConfig'],
                                )
                              }
                              className={`${styles.chip} ${current.lineCoverage === 'full' ? styles.chipActive : ''}`}
                            >
                              {t('全圈滿鑲', 'Full eternity')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateState(
                                  (prev) => ({ ...prev, lineCoverage: 'half' }),
                                  ['stoneConfig'],
                                )
                              }
                              className={`${styles.chip} ${current.lineCoverage === 'half' ? styles.chipActive : ''}`}
                            >
                              {t('半圈覆蓋', 'Half band')}
                            </button>
                          </>
                        ) : null}
                      </div>
                    ) : null}

                    {renderStrip(
                      'cuts',
                      t('寶石切割水彩圖鑑（含特殊／苯環切割，共 9 款）', 'Gemstone Cut Studies (9 incl. Specialty)'),
                      CUTS,
                      current.cut,
                      'cut',
                      'cut',
                      (v) => updateState((prev) => ({ ...prev, cut: v }), ['cut']),
                    )}

                    {current.cut === 'custom_cut' && !current.delegated.cut ? (
                      <div className={styles.customCutBox}>
                        <div className={styles.chipRow}>
                          <span className={styles.mutedItalic}>
                            {t('常見特殊切割快選：', 'Specialty presets:')}
                          </span>
                          {SPECIALTY_CUT_PRESETS.map((preset) => {
                            const label = t(preset.zh, preset.en);
                            return (
                              <button
                                key={preset.en}
                                type="button"
                                onClick={() =>
                                  updateState(
                                    (prev) => ({ ...prev, customCutName: label }),
                                    ['cut'],
                                  )
                                }
                                className={`${styles.chip} ${current.customCutName === label ? styles.chipActive : ''}`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          maxLength={40}
                          className={styles.input}
                          value={current.customCutName}
                          onChange={(e) =>
                            updateState(
                              (prev) => ({ ...prev, customCutName: e.target.value }),
                              ['cut'],
                            )
                          }
                          placeholder={t(
                            '或輸入自訂切割名稱，例如：苯環切割（六角形）、盾形、星芒切…',
                            'Or enter custom cut name, e.g. Benzene / Hexagon Cut…',
                          )}
                        />
                      </div>
                    ) : null}

                    {isColored ? (
                      <p className={styles.noteBorder}>
                        {t(
                          '彩寶比重與鑽石不同，同克拉的實際大小會有差異；CAD 建模一律以毫米（mm）尺寸為準。',
                          'Colored gems vary in density — CAD drafting locks to exact mm dimensions, not carat weight alone.',
                        )}
                      </p>
                    ) : null}

                    <div className={styles.subBox}>
                      <div className={styles.subBoxTop}>
                        <div>
                          <h4 className={styles.subBoxHeading}>
                            {isColored
                              ? t('主石視覺比例尺（0.10–10.00 ct / 自訂 mm）', 'Visual Gem Scale (0.10–10.00 ct / Custom mm)')
                              : t('寶石視覺比例尺（0.10–10.00 ct / 精確自訂）', 'Visual Stone Scale (0.10–10.00 ct / Custom)')}
                          </h4>
                          <p className={styles.subBoxSub}>
                            {t(
                              '可選擇常用預設或切換為「精確自訂」輸入 0.05–20.00 ct／1.0–25.0 mm',
                              'Choose a preset or enter exact 0.05–20.00 ct / 1.0–25.0 mm',
                            )}
                          </p>
                        </div>
                        <div className={styles.rowFlex}>
                          <button
                            type="button"
                            onClick={() =>
                              updateState((prev) => ({ ...prev, stoneSizeMode: 'preset' }), [
                                'stoneSize',
                              ])
                            }
                            className={`${styles.chip} ${current.stoneSizeMode === 'preset' ? styles.chipActive : ''}`}
                          >
                            {t('常用預設', 'Presets')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateState(
                                (prev) => ({
                                  ...prev,
                                  stoneSizeMode: 'custom',
                                  customStoneCt: prev.customStoneCt || String(STONE_SCALES[prev.stoneScaleIdx]?.ct ?? '1.00'),
                                  customStoneMm: prev.customStoneMm || String(STONE_SCALES[prev.stoneScaleIdx]?.mm ?? '6.5'),
                                }),
                                ['stoneSize'],
                              )
                            }
                            className={`${styles.chip} ${current.stoneSizeMode === 'custom' ? styles.chipActive : ''}`}
                          >
                            {t('精確自訂 ct / mm', 'Exact ct / mm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDelegate('stoneSize')}
                            className={`${styles.delegateLink} ${current.delegated.stoneSize ? styles.delegateLinkActive : ''}`}
                          >
                            {current.delegated.stoneSize
                              ? t('改回自選大小', 'Set myself')
                              : t('不確定，請設計師建議', 'Let studio recommend')}
                          </button>
                        </div>
                      </div>
                      <div
                        className={`${styles.scaleGrid} ${current.delegated.stoneSize ? styles.dimmed : ''}`}
                      >
                        <div className={styles.rangeCol}>
                          {current.stoneSizeMode === 'preset' ? (
                            <>
                              <input
                                type="range"
                                className={styles.range}
                                min={0}
                                max={STONE_SCALES.length - 1}
                                step={1}
                                value={current.stoneScaleIdx}
                                onChange={(e) =>
                                  updateState(
                                    (prev) => ({ ...prev, stoneScaleIdx: Number(e.target.value) }),
                                    ['stoneSize'],
                                  )
                                }
                              />
                              <div className={styles.scaleTicks}>
                                <span>0.1ct</span>
                                <span>0.2ct</span>
                                <span>0.5ct</span>
                                <span>1ct</span>
                                <span>2ct</span>
                                <span>5ct</span>
                                <span>10ct</span>
                              </div>
                            </>
                          ) : (
                            <div className={styles.customSizeGrid}>
                              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.74rem', color: 'var(--nv-muted)' }}>
                                {t('克拉數（ct，0.05–20.00）', 'Carat (0.05–20.00)')}
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.05"
                                  max="20"
                                  className={styles.input}
                                  value={current.customStoneCt}
                                  onChange={(e) => {
                                    const nextCt = e.target.value;
                                    const n = Number(nextCt);
                                    const estMm =
                                      Number.isFinite(n) && n > 0
                                        ? String(Math.round(6.5 * Math.cbrt(n) * 10) / 10)
                                        : '';
                                    updateState(
                                      (prev) => ({
                                        ...prev,
                                        customStoneCt: nextCt,
                                        customStoneMm: estMm || prev.customStoneMm,
                                      }),
                                      ['stoneSize'],
                                    );
                                  }}
                                  placeholder="0.20"
                                />
                              </label>
                              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.74rem', color: 'var(--nv-muted)' }}>
                                {t('直徑（mm，1.0–25.0）', 'Diameter mm (1.0–25.0)')}
                                <input
                                  type="number"
                                  step="0.1"
                                  min="1"
                                  max="25"
                                  className={styles.input}
                                  value={current.customStoneMm}
                                  onChange={(e) =>
                                    updateState(
                                      (prev) => ({ ...prev, customStoneMm: e.target.value }),
                                      ['stoneSize'],
                                    )
                                  }
                                  placeholder="3.8"
                                />
                              </label>
                            </div>
                          )}
                          <div className={styles.readout}>
                            {stoneMetrics.valid ? (
                              isColored ? (
                                <>
                                  <strong>{stoneMetrics.mm?.toFixed(1)} mm</strong> ·{' '}
                                  {t('約當鑽徑', 'approx. diamond eq.')}{' '}
                                  {stoneMetrics.ct?.toFixed(2) ?? '-'} ct
                                </>
                              ) : (
                                <>
                                  <strong>{stoneMetrics.ct?.toFixed(2) ?? '-'} ct</strong> ·{' '}
                                  {t('直徑約', 'approx.')}{' '}
                                  <strong>{stoneMetrics.mm?.toFixed(1)} mm</strong>
                                  {current.stoneSizeMode === 'preset' ? (
                                    <>
                                      {' '}
                                      · <span className={styles.brassItalic}>{t(sc.zh, sc.en)}</span>
                                    </>
                                  ) : null}
                                </>
                              )
                            ) : (
                              <span style={{ color: 'var(--nv-warn)' }}>
                                {t(
                                  '請輸入有效尺寸（0.05–20.00 ct 或 1.0–25.0 mm）',
                                  'Enter valid size (0.05–20.00 ct or 1.0–25.0 mm)',
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className={styles.stickyHandCard}>
                          <div className={styles.handStage}>
                            <img
                              src={HAND_SCALE_BASE_URL}
                              alt={t('手部比例尺', 'Hand scale study')}
                              className={styles.handBaseImg}
                            />
                            {current.cut === 'custom_cut' ? (
                              <svg
                                viewBox="0 0 80 80"
                                className={styles.handOverlaySvg}
                                style={{
                                  left: `${HAND_SCALE_META.cxPct}%`,
                                  top: `${HAND_SCALE_META.cyPct}%`,
                                  width: `${stoneOverlayWidthPct}%`,
                                }}
                                aria-label="custom_cut"
                              >
                                <polygon
                                  points="40,6 69,23 69,57 40,74 11,57 11,23"
                                  fill="rgba(245,248,250,0.92)"
                                  stroke="#4a433a"
                                  strokeWidth="2.4"
                                />
                                <polygon
                                  points="40,18 59,29 59,51 40,62 21,51 21,29"
                                  fill="rgba(255,255,255,0.9)"
                                  stroke="#7a7062"
                                  strokeWidth="1.6"
                                />
                              </svg>
                            ) : (
                              <img
                                src={getCutOverlayUrl(current.cut)}
                                alt={current.cut}
                                className={styles.handOverlayImg}
                                style={{
                                  left: `${HAND_SCALE_META.cxPct}%`,
                                  top: `${HAND_SCALE_META.cyPct}%`,
                                  width: `${stoneOverlayWidthPct}%`,
                                }}
                              />
                            )}
                          </div>
                          <div className={styles.handCaption}>{scaleCaption}</div>
                        </div>
                      </div>
                    </div>

                    {renderStrip(
                      'settings',
                      t(
                        `鑲口與鑲爪工藝（${allowedSettings.length} 款適用當前佈局）`,
                        `Setting Studies (${allowedSettings.length} for layout)`,
                      ),
                      allowedSettings,
                      current.setting,
                      'setting',
                      'setting',
                      (v) =>
                        updateState((prev) => ({ ...prev, setting: v }), ['setting'], {
                          skipSanitize: false,
                        }),
                      undefined,
                      (item) =>
                        item.id === 'vprong' && !POINTED_OR_CUSTOM_CUTS.has(current.cut)
                          ? t('限尖角／特殊切割', 'Pointed & specialty cuts')
                          : null,
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className={styles.mutedItalic}>
                {t(
                  '已選擇純金屬素金，自動略過寶石與鑲爪步驟。',
                  'Solid plain metal selected — gemstone and setting steps skipped.',
                )}
              </p>
            )}
          </section>

          {/* Section III: Category-Specific Architecture */}
          <section className={styles.sheet}>
            <div className={styles.sectionHead}>
              <div className={styles.sectionHeadTitle}>
                <span className={styles.sectionNum}>III.</span>
                <h3 className={styles.sectionTitle}>
                  {current.category === 'ring'
                    ? t('戒指專屬結構（戒圍、戒臂剖面與托高疊戴）', 'Ring Architecture — Size, Band Profile & Height')
                    : current.category === 'pendant'
                      ? t('吊墜與項鍊專屬結構（穿鏈吊環、鏈型粗細與開關）', 'Pendant & Necklace — Bail, Chain & Clasp')
                      : current.category === 'bracelet'
                        ? t('手鍊與手鐲專屬結構（尺寸換算與開合扣件）', 'Bracelet & Bangle — Fit & Closure Mechanics')
                        : current.category === 'earring'
                          ? t('耳飾專屬結構（耳針、耳迫與扣件圖鑑）', 'Earrings — Post, Backing & Fastener Studies')
                          : t('客製異形件專屬結構（尺寸與背面固定）', 'Custom Piece — Scale & Rear Fixing')}
                </h3>
                {renderSlotBadge(
                  current.category === 'ring'
                    ? ['ringSize', 'band', 'height']
                    : current.category === 'pendant'
                      ? current.chainIncluded
                        ? ['pendantDims', 'bail', 'chain', 'clasp']
                        : ['pendantDims', 'bail']
                      : current.category === 'bracelet'
                        ? current.braceletStyle === 'bangle'
                          ? ['wrist', 'clasp']
                          : ['wrist', 'clasp', 'claspStones']
                        : current.category === 'earring'
                          ? ['earConfig', 'earBack']
                          : ['customDims', 'customBack'],
                )}
              </div>
            </div>

            {current.category === 'ring' ? (
              <>
                <div className={styles.subBox}>
                  <div className={styles.subBoxTop}>
                    <h4 className={styles.subBoxHeading}>
                      {t('戒圍制式即時換算（HK / US / EU / 內徑）', 'Ring Size Converter (HK / US / EU / mm)')}
                    </h4>
                    <div className={styles.rowFlex}>
                      <button
                        type="button"
                        onClick={() => setShowMeasureHelp((s) => !s)}
                        className={styles.delegateLink}
                      >
                        {showMeasureHelp
                          ? t('收起測量指引', 'Hide guide')
                          : t('不會量？30 秒居家測量圖解', '30-second home guide')}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDelegate('ringSize')}
                        className={`${styles.delegateLink} ${current.delegated.ringSize ? styles.delegateLinkActive : ''}`}
                      >
                        {current.delegated.ringSize
                          ? t('改回自填戒圍', 'Set size')
                          : t('不確定，請設計師建議', 'Let studio recommend')}
                      </button>
                    </div>
                  </div>
                  <div
                    className={`${styles.ringSizeGrid} ${current.delegated.ringSize ? styles.dimmed : ''}`}
                  >
                    <div className={styles.rangeCol}>
                      <input
                        type="range"
                        className={styles.range}
                        min={0}
                        max={RING_SIZES.length - 1}
                        value={current.ringSizeIdx}
                        onChange={(e) =>
                          updateState(
                            (prev) => ({ ...prev, ringSizeIdx: Number(e.target.value) }),
                            ['ringSize'],
                          )
                        }
                      />
                      <div className={styles.scaleTicks}>
                        <span>HK 10</span>
                        <span>HK 14</span>
                        <span>HK 18</span>
                        <span>HK 21</span>
                      </div>
                    </div>
                    <div className={styles.sizeBoxes}>
                      <div className={styles.sizeBox}>
                        <div className={styles.sizeBoxLabel}>HK</div>
                        <div className={styles.sizeBoxVal}>{rs.hk}</div>
                      </div>
                      <div className={styles.sizeBox}>
                        <div className={styles.sizeBoxLabel}>US</div>
                        <div className={styles.sizeBoxVal}>{rs.us}</div>
                      </div>
                      <div className={styles.sizeBox}>
                        <div className={styles.sizeBoxLabel}>EU</div>
                        <div className={styles.sizeBoxVal}>{rs.eu}</div>
                      </div>
                      <div className={styles.sizeBox}>
                        <div className={styles.sizeBoxLabel}>mm</div>
                        <div className={styles.sizeBoxVal}>{rs.mm}</div>
                      </div>
                    </div>
                  </div>
                  {showMeasureHelp ? (
                    <div
                      className={styles.sectionDivider}
                      style={{ fontSize: '0.76rem', color: 'var(--nv-muted)' }}
                    >
                      <div>
                        1.{' '}
                        {t(
                          '剪一條約 5mm 寬的紙條繞指根一圈，做記號後量取周長 mm。',
                          'Wrap a 5 mm paper strip snugly around your finger base and measure circumference.',
                        )}
                      </div>
                      <div>
                        2.{' '}
                        {t(
                          '或平放一枚最常戴的舊戒，量出「內徑」對照上方 mm 欄。',
                          'Or measure the inner diameter of a well-fitting ring against the mm box above.',
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>

                {renderStrip(
                  'bands',
                  t('戒臂剖面與造型圖鑑（5 款）', 'Band Profile Studies (5)'),
                  BANDS,
                  current.band,
                  'band',
                  'band',
                  (v) => updateState((prev) => ({ ...prev, band: v }), ['band']),
                  <select
                    className={styles.selectInput}
                    value={current.bandWidth}
                    aria-label={t('戒臂寬度', 'Band width')}
                    onChange={(e) =>
                      updateState(
                        (prev) => ({ ...prev, bandWidth: e.target.value as CadBandWidth }),
                        ['band'],
                      )
                    }
                  >
                    {BAND_WIDTH_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>,
                )}

                {renderStrip(
                  'heights',
                  t('主石托高側視圖鑑（3 款）', 'Setting Height Profiles (3)'),
                  HEIGHTS,
                  current.height,
                  'height',
                  'height',
                  (v) => updateState((prev) => ({ ...prev, height: v }), ['height']),
                )}

                <div className={styles.chipRow}>
                  <span className={styles.mutedItalic}>
                    {t('疊戴避讓關係：', 'Stacking clearance:')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({ ...prev, ringStacking: 'solo' }), ['height'])
                    }
                    className={`${styles.chip} ${current.ringStacking === 'solo' ? styles.chipActive : ''}`}
                  >
                    {t('單獨佩戴', 'Worn solo')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({ ...prev, ringStacking: 'flush' }), ['height'])
                    }
                    className={`${styles.chip} ${current.ringStacking === 'flush' ? styles.chipActive : ''}`}
                  >
                    {t('需與直臂婚戒無縫疊戴', 'Flush stack with straight band')}
                  </button>
                </div>
              </>
            ) : null}

            {current.category === 'pendant' ? (
              <>
                <div className={styles.chipRow}>
                  <span className={styles.mutedItalic}>{t('吊墜尺寸感：', 'Scale:')}</span>
                  {(
                    [
                      ['8mm', t('精緻鎖骨', 'Petite')],
                      ['15mm', t('經典日常', 'Classic')],
                      ['22mm+', t('醒目焦點', 'Statement')],
                    ] as [CadPendantSize, string][]
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, pendantSize: v }), ['pendantDims'])
                      }
                      className={`${styles.chip} ${current.pendantSize === v ? styles.chipActive : ''}`}
                    >
                      {v} · {l}
                    </button>
                  ))}
                  <span className={styles.mutedItalic} style={{ marginLeft: '0.4rem' }}>
                    {t('方向：', 'Orientation:')}
                  </span>
                  {(
                    [
                      ['vertical', t('直向', 'Vertical')],
                      ['horizontal', t('橫向', 'Horizontal')],
                    ] as [CadPendantOrient, string][]
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, pendantOrient: v }), ['pendantDims'])
                      }
                      className={`${styles.chip} ${current.pendantOrient === v ? styles.chipActive : ''}`}
                    >
                      {l}
                    </button>
                  ))}
                  <label className={styles.toggleLabel} style={{ marginLeft: '0.4rem' }}>
                    <input
                      type="checkbox"
                      checked={current.chainIncluded}
                      onChange={(e) =>
                        updateState(
                          (prev) => ({ ...prev, chainIncluded: e.target.checked }),
                          ['pendantDims'],
                        )
                      }
                    />
                    {t('包含配鏈', 'Include chain')}
                  </label>
                </div>

                {renderStrip(
                  'bails',
                  t('穿鏈吊環方式圖鑑（4 款）', 'Pendant Bail Studies (4)'),
                  BAILS,
                  current.bail,
                  'bail',
                  'bail',
                  (v) => updateState((prev) => ({ ...prev, bail: v }), ['bail']),
                )}

                {current.chainIncluded ? (
                  <>
                    {renderStrip(
                      'chains',
                      t('配鏈鏈型微距圖鑑（5 款）', 'Chain Link Studies (5)'),
                      CHAINS,
                      current.chain,
                      'chain',
                      'chain',
                      (v) => updateState((prev) => ({ ...prev, chain: v }), ['chain']),
                      <div className={styles.rowFlex}>
                        <select
                          className={styles.selectInput}
                          value={current.chainThickness}
                          aria-label={t('配鏈粗細', 'Chain width')}
                          onChange={(e) =>
                            updateState(
                              (prev) => ({
                                ...prev,
                                chainThickness: e.target.value as CadChainThickness,
                              }),
                              ['chain'],
                            )
                          }
                        >
                          <option value="1.0mm">{t('1.0mm 纖細', '1.0mm Delicate')}</option>
                          <option value="1.3mm">{t('1.3mm 經典', '1.3mm Classic')}</option>
                          <option value="1.8mm+">{t('1.8mm+ 紮實', '1.8mm+ Bold')}</option>
                        </select>
                        <select
                          className={styles.selectInput}
                          value={current.chainLen}
                          aria-label={t('項鍊長度', 'Chain length')}
                          onChange={(e) =>
                            updateState(
                              (prev) => ({ ...prev, chainLen: e.target.value as CadChainLen }),
                              ['chain'],
                            )
                          }
                        >
                          {(['40+5cm', '45cm', '50+5cm', '60cm'] as const).map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </div>,
                    )}
                    {renderStrip(
                      'clasps-neck',
                      t('項鍊開關扣件圖鑑（5 款）', 'Necklace Clasp Studies (5)'),
                      allowedClasps,
                      current.clasp,
                      'clasp',
                      'clasp',
                      (v) => updateState((prev) => ({ ...prev, clasp: v }), ['clasp']),
                    )}
                  </>
                ) : null}
              </>
            ) : null}

            {current.category === 'bracelet' ? (
              <>
                <div className={styles.subBox}>
                  <div className={styles.subBoxTop}>
                    <div className={styles.chipRow}>
                      {(
                        [
                          ['tennis', t('網球排鑽手鍊', 'Tennis')],
                          ['link', t('造型鍊條', 'Link / Motif')],
                          ['bangle', t('雕塑手鐲', 'Bangle / Cuff')],
                        ] as const
                      ).map(([v, l]) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => updateState((prev) => ({ ...prev, braceletStyle: v }))}
                          className={`${styles.chip} ${current.braceletStyle === v ? styles.chipActive : ''}`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDelegate('wrist')}
                      className={`${styles.delegateLink} ${current.delegated.wrist ? styles.delegateLinkActive : ''}`}
                    >
                      {current.delegated.wrist
                        ? t('改回自填尺寸', 'Set size')
                        : t('不確定，請設計師建議', 'Let studio recommend')}
                    </button>
                  </div>

                  {current.braceletStyle === 'bangle' ? (
                    <div
                      className={`${styles.ringSizeGrid} ${current.delegated.wrist ? styles.dimmed : ''}`}
                    >
                      <div className={styles.rangeCol}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--nv-muted)' }}>
                          {t('手鐲內徑：', 'Bangle inner diameter:')}{' '}
                          <strong style={{ color: 'var(--nv-ink)' }}>
                            {current.bangleInnerMm} mm
                          </strong>
                        </div>
                        <input
                          type="range"
                          className={styles.range}
                          min={52}
                          max={64}
                          step={1}
                          value={current.bangleInnerMm}
                          onChange={(e) =>
                            updateState(
                              (prev) => ({ ...prev, bangleInnerMm: Number(e.target.value) }),
                              ['wrist'],
                            )
                          }
                        />
                        <div className={styles.scaleTicks}>
                          <span>52mm</span>
                          <span>56mm</span>
                          <span>60mm</span>
                          <span>64mm</span>
                        </div>
                      </div>
                      <div className={styles.chipRow}>
                        <button
                          type="button"
                          onClick={() =>
                            updateState((prev) => ({ ...prev, bangleShape: 'oval' }), ['wrist'])
                          }
                          className={`${styles.chip} ${current.bangleShape === 'oval' ? styles.chipActive : ''}`}
                        >
                          {t('橢圓貼腕鐲', 'Oval ergonomic')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateState((prev) => ({ ...prev, bangleShape: 'round' }), ['wrist'])
                          }
                          className={`${styles.chip} ${current.bangleShape === 'round' ? styles.chipActive : ''}`}
                        >
                          {t('經典圓鐲', 'Round bangle')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`${styles.ringSizeGrid} ${current.delegated.wrist ? styles.dimmed : ''}`}
                    >
                      <div className={styles.rangeCol}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--nv-muted)' }}>
                          {t('淨手圍：', 'Snug wrist:')}{' '}
                          <strong style={{ color: 'var(--nv-ink)' }}>
                            {current.wristCm.toFixed(1)} cm
                          </strong>
                        </div>
                        <input
                          type="range"
                          className={styles.range}
                          min={13}
                          max={20}
                          step={0.5}
                          value={current.wristCm}
                          onChange={(e) =>
                            updateState(
                              (prev) => ({ ...prev, wristCm: Number(e.target.value) }),
                              ['wrist'],
                            )
                          }
                        />
                      </div>
                      <div className={styles.rowFlex} style={{ justifyContent: 'space-between' }}>
                        <div className={styles.chipRow}>
                          {([1.0, 1.5, 2.0] as const).map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                updateState((prev) => ({ ...prev, wristFitAdd: v }), ['wrist'])
                              }
                              className={`${styles.chip} ${current.wristFitAdd === v ? styles.chipActive : ''}`}
                            >
                              +{v.toFixed(1)} cm
                            </button>
                          ))}
                        </div>
                        <strong style={{ fontSize: '0.82rem', color: 'var(--nv-green)' }}>
                          {t('建議總長', 'Target')} {(current.wristCm + current.wristFitAdd).toFixed(1)} cm
                        </strong>
                      </div>
                    </div>
                  )}
                </div>

                {renderStrip(
                  'clasps-brac',
                  current.braceletStyle === 'bangle'
                    ? t('手鐲開合結構圖鑑（3 款專屬）', 'Bangle Closure Studies (3)')
                    : t('手鍊開關扣件圖鑑（5 款專屬）', 'Bracelet Clasp Studies (5)'),
                  allowedClasps,
                  current.clasp,
                  'clasp',
                  'clasp',
                  (v) => updateState((prev) => ({ ...prev, clasp: v }), ['clasp']),
                )}

                {current.braceletStyle !== 'bangle' ? (
                  <div className={styles.chipRow}>
                    <span className={styles.mutedItalic}>
                      {t('扣面是否鑲鑽：', 'Stones on clasp:')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, claspStones: 'set' }), ['claspStones'])
                      }
                      className={`${styles.chip} ${current.claspStones === 'set' ? styles.chipActive : ''}`}
                    >
                      {t('正面連續鑲鑽', 'Stone-set clasp')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, claspStones: 'plain' }), ['claspStones'])
                      }
                      className={`${styles.chip} ${current.claspStones === 'plain' ? styles.chipActive : ''}`}
                    >
                      {t('光金素面扣', 'Plain metal clasp')}
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}

            {current.category === 'earring' ? (
              <>
                <div className={styles.chipRow}>
                  <span className={styles.mutedItalic}>
                    {t('左右耳配置：', 'Arrangement:')}
                  </span>
                  {(
                    [
                      ['matching', t('對稱一對', 'Matching pair')],
                      ['asymmetric', t('有意不對稱', 'Asymmetric')],
                      ['single', t('僅單隻', 'Single')],
                    ] as [CadEarPair, string][]
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, earPair: v }), ['earConfig'])
                      }
                      className={`${styles.chip} ${current.earPair === v ? styles.chipActive : ''}`}
                    >
                      {l}
                    </button>
                  ))}
                  <span className={styles.mutedItalic} style={{ marginLeft: '0.4rem' }}>
                    {t('尺寸參考：', 'Scale:')}
                  </span>
                  {(['5-7mm', '8-12mm', '15-25mm', '30mm+'] as CadEarSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, earSizeMm: sz }), ['earConfig'])
                      }
                      className={`${styles.chip} ${current.earSizeMm === sz ? styles.chipActive : ''}`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
                {renderStrip(
                  'earbacks',
                  t('耳針、耳迫與扣件構造圖鑑（6 款）', 'Post, Ear Back & Fastener Studies (6)'),
                  EAR_BACKS,
                  current.earBack,
                  'earBack',
                  'earBack',
                  (v) => updateState((prev) => ({ ...prev, earBack: v }), ['earBack']),
                )}
              </>
            ) : null}

            {current.category === 'custom' ? (
              <>
                <div className={styles.rowFlex}>
                  <label className={styles.mutedItalic} htmlFor="cad-custom-dim">
                    {t('總尺寸（長 × 寬）：', 'Overall dimensions:')}
                  </label>
                  <input
                    id="cad-custom-dim"
                    type="text"
                    className={styles.input}
                    style={{ width: '12rem' }}
                    value={current.customDim}
                    onChange={(e) =>
                      updateState((prev) => ({ ...prev, customDim: e.target.value }), ['customDims'])
                    }
                  />
                </div>
                {renderStrip(
                  'custombacks',
                  t('背面固定機構圖鑑（4 款）', 'Rear Fixing Mechanism Studies (4)'),
                  CUSTOM_BACKS,
                  current.customBack,
                  'customBack',
                  'customBack',
                  (v) => updateState((prev) => ({ ...prev, customBack: v }), ['customBack']),
                )}
              </>
            ) : null}
          </section>

          {/* Section IV: Physical Engraving & Studio Notes */}
          <section className={styles.sheet}>
            <div className={styles.sectionHead}>
              <div className={styles.sectionHeadTitle}>
                <span className={styles.sectionNum}>IV.</span>
                <h3 className={styles.sectionTitle}>
                  {t('金屬實物刻字與工藝備註', 'Physical Engraving & Studio Notes')}
                </h3>
                {renderSlotBadge(['engraving'])}
              </div>
              <button
                type="button"
                onClick={() => toggleDelegate('engraving')}
                className={`${styles.delegateLink} ${current.delegated.engraving ? styles.delegateLinkActive : ''}`}
              >
                {current.delegated.engraving
                  ? t('改回自訂刻字', 'Set myself')
                  : t('不確定，請設計師建議', 'Let studio recommend')}
              </button>
            </div>

            <div className={`${styles.engGrid} ${current.delegated.engraving ? styles.dimmed : ''}`}>
              {(
                [
                  ['none', t('無刻字（預設）', 'No engraving'), t('金屬表面保持純淨平滑', 'All metal stays smooth')],
                  ['custom', t('個人客製刻字', 'Personal engraving'), t('僅刻您指定文字，無品牌字印', 'Your text only, no NOVORA stamp')],
                  ['brand', t('加刻 NOVORA 品牌字印', 'NOVORA hallmark'), t('僅刻背面 180° 佩戴面', 'Inner wearing face only')],
                ] as [CadEngravingMode, string, string][]
              ).map(([v, label, sub]) => {
                const active = !current.delegated.engraving && current.engravingMode === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({ ...prev, engravingMode: v }), ['engraving'])
                    }
                    className={`${styles.engBtn} ${active ? styles.engBtnActive : ''}`}
                  >
                    <div style={{ fontWeight: 600, color: 'var(--nv-ink)' }}>{label}</div>
                    <div style={{ fontStyle: 'italic', color: 'var(--nv-muted)', marginTop: '0.25rem' }}>
                      {sub}
                    </div>
                  </button>
                );
              })}
            </div>

            {current.engravingMode === 'custom' && !current.delegated.engraving ? (
              <div className={styles.sectionDivider}>
                <input
                  type="text"
                  maxLength={24}
                  className={styles.input}
                  value={current.engravingText}
                  onChange={(e) =>
                    updateState((prev) => ({ ...prev, engravingText: e.target.value }), ['engraving'])
                  }
                  placeholder={t(
                    '輸入想刻於金屬的文字，例如 L&M 2026',
                    'Enter custom text, e.g. L&M 2026',
                  )}
                />
                <div className={styles.chipRow}>
                  <span className={styles.mutedItalic}>{t('刻字位置：', 'Placement:')}</span>
                  {engPosOptions.map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, engravingPos: v }), ['engraving'])
                      }
                      className={`${styles.chip} ${current.engravingPos === v ? styles.chipActive : ''}`}
                    >
                      {l}
                    </button>
                  ))}
                  <span className={styles.mutedItalic} style={{ marginLeft: '0.4rem' }}>
                    {t('字體：', 'Font:')}
                  </span>
                  {(
                    [
                      ['serif', t('細楷襯線', 'Serif')],
                      ['sans', t('俐落無襯線', 'Sans')],
                      ['script', t('手寫草體', 'Script')],
                    ] as [CadEngravingFont, string][]
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({ ...prev, engravingFont: v }), ['engraving'])
                      }
                      className={`${styles.chip} ${current.engravingFont === v ? styles.chipActive : ''}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className={styles.sectionDivider}>
              <label htmlFor="cad-prod-note" className={styles.mutedItalic}>
                {t(
                  '補充工藝／佩戴備註（選填，如：指節偏粗、忌尖銳邊角、需配合舊婚戒等）',
                  'Additional craft or wearability note (optional)',
                )}
              </label>
              <textarea
                id="cad-prod-note"
                maxLength={200}
                className={styles.textarea}
                value={current.productionConcernNote}
                onChange={(e) =>
                  updateState((prev) => ({ ...prev, productionConcernNote: e.target.value }))
                }
                placeholder={t(
                  '寫下建模師需要注意的細節…',
                  'Share any comfort or fit notes for the CAD modeler…',
                )}
              />
            </div>
          </section>

          {/* Section V: Ledger, Lock & Submit */}
          <section className={`${styles.sheet} ${styles.sheetLedger}`}>
            <div className={styles.ledgerHead}>
              <div>
                <div className={styles.ledgerEyebrow}>
                  {t('最終建模確認書', 'Bespoke CAD Order Ledger')}
                </div>
                <h3 className={styles.ledgerTitle}>
                  {t('《CAD 建模規格確認單》', 'CAD Specification Sign-Off')}
                </h3>
              </div>
              <div className={styles.ledgerPriceBox}>
                <div className={styles.ledgerPriceStrong}>
                  {t('可噴蠟 3D CAD 費用', 'Castable 3D CAD')} · {pricing.cadPrice}
                </div>
                <div className={styles.mutedItalic}>{pricing.cadCreditNote}</div>
              </div>
            </div>

            {summary.pending.length > 0 ? (
              <div className={styles.ledgerPendingBox}>
                <div className={styles.ledgerColTitlePending}>
                  ○ {t(`尚未確認規格（共 ${summary.pending.length} 項，需確認或委託後方可鎖定）`, `Pending Confirmation (${summary.pending.length})`)}
                </div>
                <div className={styles.pendingChipList}>
                  {summary.pending.map((row) => (
                    <span key={row.slotKey} className={styles.pendingPill}>
                      {row.label}：{row.value}
                    </span>
                  ))}
                </div>
                <div>
                  <button
                    type="button"
                    className={styles.btnOutline}
                    onClick={handleConfirmAllDefaults}
                  >
                    {t(
                      '一鍵採納目前顯示之預設建議值',
                      'Confirm Current Displayed Defaults',
                    )}
                  </button>
                </div>
              </div>
            ) : null}

            <div className={styles.ledgerGrid}>
              <div>
                <div className={styles.ledgerColTitle}>
                  ✓ {t(`客戶已確認規格（${summary.confirmed.length} 項）`, `Confirmed Specifications (${summary.confirmed.length})`)}
                </div>
                {summary.confirmed.length > 0 ? (
                  summary.confirmed.map((row, idx) => (
                    <div key={`${row.slotKey}-${idx}`} className={styles.ledgerRow}>
                      <span className={styles.ledgerLabel}>
                        {row.label}
                        {row.source === 'sketch'
                          ? t('（帶自手稿）', ' (sketch)')
                          : ''}
                      </span>
                      <span className={styles.ledgerDots} />
                      <span className={styles.ledgerVal}>{row.value}</span>
                    </div>
                  ))
                ) : (
                  <p className={styles.mutedItalic}>
                    {t(
                      '尚未點選任何確認項目；請於上方逐項選擇，或明確點選「一鍵採納目前顯示之預設建議值」。',
                      'No items confirmed yet. Select choices above or click "Confirm Current Displayed Defaults".',
                    )}
                  </p>
                )}
              </div>
              <div>
                <div className={`${styles.ledgerColTitle} ${styles.ledgerColTitleBrass}`}>
                  ◇ {t(`委託工作室建議（${summary.delegated.length} 項）`, `Delegated to Atelier (${summary.delegated.length})`)}
                </div>
                {summary.delegated.length > 0 ? (
                  summary.delegated.map((row, idx) => (
                    <div key={`${row.slotKey}-${idx}`} className={styles.ledgerRow}>
                      <span className={styles.ledgerLabel}>{row.label}</span>
                      <span className={styles.ledgerDots} />
                      <span className={styles.ledgerValBrass}>{row.value}</span>
                    </div>
                  ))
                ) : (
                  <p className={styles.mutedItalic}>
                    {t('目前無委託建議項目。', 'No delegated items.')}
                  </p>
                )}
              </div>
            </div>

            {lockedReceipt ? (
              <div className={styles.receiptCard}>
                <div>
                  ✓{' '}
                  <strong>
                    {t('已鎖定 CAD 預審單號：', 'Locked CAD Spec Receipt: ')}
                    {lockedReceipt}
                  </strong>
                </div>
                {submitDone ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div>
                      {submitDone.emailStatus === 'sent'
                        ? t(
                            `已將規格單 ${submitDone.receipt}（諮詢編號 ${submitDone.inquiryId}）送達工作室信箱 ${submitDone.studioEmail}，設計師將與您確認報價與 CAD 時程。`,
                            `CAD spec ${submitDone.receipt} (Ref ${submitDone.inquiryId}) sent to ${submitDone.studioEmail}. Our jeweler will follow up with timing & confirmation.`,
                          )
                        : t(
                            `已記錄規格單 ${submitDone.receipt}（諮詢編號 ${submitDone.inquiryId}）。如需即時通知，也可點擊下方郵件程式一併寄送至 ${submitDone.studioEmail}。`,
                            `CAD spec ${submitDone.receipt} (Ref ${submitDone.inquiryId}) recorded. You may also open your email app below to message ${submitDone.studioEmail}.`,
                          )}
                    </div>
                    <div className={styles.rowFlex}>
                      <a href={submitDone.mailtoUrl} className={styles.btnOutline}>
                        {t('開啟郵件程式備份寄出', 'Open Email Backup')} →
                      </a>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--nv-ink)' }}>
                      {t(
                        '留下您的聯繫信箱，我們將把這份完整規格快照寄交工作室審核（此步驟不會自動扣款）：',
                        'Leave your email to send this locked spec folio to the studio for review (no automatic charge):',
                      )}
                    </div>
                    <div className={styles.submitGrid}>
                      <input
                        type="email"
                        className={styles.input}
                        value={clientEmail}
                        onChange={(e) => setClientEmail(e.target.value)}
                        placeholder={t('您的電子信箱（必填）', 'Your email address (required)')}
                      />
                      <input
                        type="text"
                        className={styles.input}
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder={t('您的稱呼（選填）', 'Your name (optional)')}
                      />
                    </div>
                    <input
                      type="text"
                      className={styles.input}
                      value={extraNote}
                      onChange={(e) => setExtraNote(e.target.value)}
                      placeholder={t(
                        '補充想詢問工作室的事（如期待交期、預算範圍，選填）',
                        'Optional note (target date, budget note, or questions)',
                      )}
                    />
                    {submitErr ? (
                      <div className={styles.issueBlock} role="alert">
                        <span>{submitErr}</span>
                        {submitFallbackMailto ? (
                          <a href={submitFallbackMailto} className={styles.btnOutline}>
                            {t('改用郵件程式直接寄信', 'Email Studio Directly')} →
                          </a>
                        ) : null}
                      </div>
                    ) : null}
                    <div className={styles.rowFlex}>
                      <button
                        type="button"
                        className={styles.btnInk}
                        disabled={submitting || !clientEmail.trim()}
                        onClick={() => void handleSubmitCadSpec()}
                      >
                        {submitting
                          ? t('送出中…', 'Sending…')
                          : t('送出 CAD 規格至工作室 →', 'Send CAD Spec to Studio →')}
                      </button>
                      <button
                        type="button"
                        className={styles.btnOutline}
                        onClick={() => setLockedReceipt(null)}
                      >
                        {t('繼續修改規格', 'Edit Specs')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            <div className={styles.ledgerFooter}>
              <button
                type="button"
                className={styles.delegateLink}
                onClick={() => setShowJson((s) => !s)}
              >
                {showJson
                  ? t('收起規格資料快照', 'Hide JSON snapshot')
                  : t('檢視規格資料快照（JSON）', 'Inspect JSON snapshot')}
              </button>
              {!lockedReceipt ? (
                <button
                  type="button"
                  disabled={issues.blocking.length > 0}
                  onClick={handleLockSpec}
                  className={styles.btnInk}
                >
                  {t(
                    `鎖定規格並前往 CAD 預約（${pricing.cadPrice}）→`,
                    `Lock & Continue to CAD (${pricing.cadPrice}) →`,
                  )}
                </button>
              ) : null}
            </div>

            {showJson ? (
              <pre className={styles.jsonPre}>{JSON.stringify(snapshot, null, 2)}</pre>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
