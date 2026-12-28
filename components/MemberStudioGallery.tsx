'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n/client';
import { localizePath } from '../lib/i18n/routing';
import styles from './member-studio-gallery.module.css';

type GallerySketch = {
  sketchId: string;
  rootSketchId: string;
  assetId: string;
  assetUrl: string;
  downloadUrl: string;
  title: string;
  locale: 'en' | 'zh-TW';
  createdAt: string;
  isFreeRefinement: boolean;
  refinementsTotal: number;
  refinementsUsed: number;
  refinementsRemaining: number;
};

type BackupFeedback = {
  kind: 'ok' | 'err';
  text: string;
};

export default function MemberStudioGallery() {
  const { locale } = useI18n();
  const isTw = locale === 'zh-TW';
  const t = (tw: string, en: string) => (isTw ? tw : en);

  const [items, setItems] = useState<GallerySketch[] | null>(null);
  const [maskedEmail, setMaskedEmail] = useState<string>('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedbackById, setFeedbackById] = useState<Record<string, BackupFeedback>>({});
  const [activePreview, setActivePreview] = useState<GallerySketch | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/studio-sketches', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = (await r.json()) as { memberEmail?: string; sketches?: GallerySketch[] };
        if (!Array.isArray(data.sketches)) throw new Error();
        if (active) {
          setItems(data.sketches);
          if (typeof data.memberEmail === 'string') setMaskedEmail(data.memberEmail);
        }
      })
      .catch(() => {
        if (active) {
          setError(
            t(
              '暫時無法讀取手繪工作室畫廊，請重新登入或稍後再試。',
              'Could not load your Sketch Studio gallery. Please sign in again or try later.',
            ),
          );
        }
      });
    return () => {
      active = false;
    };
  }, [isTw]);

  useEffect(() => {
    if (activePreview) {
      dialogRef.current?.showModal();
    }
  }, [activePreview]);

  async function sendEmailBackup(item: GallerySketch) {
    if (busyId) return;
    setBusyId(item.assetId);
    setFeedbackById((prev) => {
      const next = { ...prev };
      delete next[item.assetId];
      return next;
    });
    try {
      const res = await fetch('/api/studio-sketches/backup-email', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: item.assetId, locale: isTw ? 'zh-TW' : 'en' }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; sentTo?: string; error?: string } | null;
      if (!res.ok || !json?.ok) {
        setFeedbackById((prev) => ({
          ...prev,
          [item.assetId]: {
            kind: 'err',
            text:
              json?.error ||
              t(
                '郵件寄送失敗，請稍後再試或直接下載 PNG。',
                'Could not send backup email right now. Please try again or download the PNG.',
              ),
          },
        }));
        return;
      }
      const target = json.sentTo || maskedEmail || t('您的信箱', 'your email');
      setFeedbackById((prev) => ({
        ...prev,
        [item.assetId]: {
          kind: 'ok',
          text: t(
            `✓ 已將 PNG 備份寄出至 ${target}`,
            `✓ PNG backup emailed to ${target}`,
          ),
        },
      }));
    } catch {
      setFeedbackById((prev) => ({
        ...prev,
        [item.assetId]: {
          kind: 'err',
          text: t(
            '連線異常，請稍後再試或使用下載 PNG。',
            'Network error. Please retry or use Download PNG.',
          ),
        },
      }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="member-studio-gallery" className={styles.section}>
      <div className={styles.header}>
        <h2 id="member-studio-gallery" className={styles.heading}>
          {t('我的手繪工作室畫廊', 'My Sketch Studio Gallery')}
        </h2>
        <p className={styles.sub}>
          {t(
            '所有在手繪工作室產生的專屬概念稿皆永久保存於此。您可隨時放大檢視、下載高畫質 PNG 原圖，或寄送一份完整備份至您的會員信箱。',
            'Every bespoke concept sketch created in Sketch Studio is kept here. Enlarge, download full-resolution PNG files, or send a backup copy to your verified email anytime.',
          )}
        </p>
      </div>

      {error ? <p role="alert" className={styles.errorText}>{error}</p> : null}
      {!items && !error ? (
        <p role="status" className={styles.statusText}>
          {t('正在讀取您的手繪作品⋯', 'Loading your sketches…')}
        </p>
      ) : null}

      {items && items.length === 0 ? (
        <div className={styles.emptyCard}>
          <p className={styles.sub}>
            {t(
              '目前尚未在手繪工作室生成專屬手稿。新會員註冊 7 天內享最多 3 份免費手繪稿，每張含 3 次免費微調。',
              'You have not generated any sketches in Sketch Studio yet. New members enjoy up to 3 free bespoke sketches within 7 days, each with 3 free refinements.',
            )}
          </p>
          <Link href={localizePath('/studio', locale)} className={styles.btnPrimary}>
            {t('前往手繪工作室創作', 'Create a sketch in Studio')}
          </Link>
        </div>
      ) : null}

      {items && items.length > 0 ? (
        <div className={styles.grid}>
          {items.map((item) => {
            const fb = feedbackById[item.assetId];
            const isSending = busyId === item.assetId;
            return (
              <article key={item.sketchId} className={styles.card}>
                <button
                  type="button"
                  className={styles.thumbBtn}
                  onClick={() => setActivePreview(item)}
                  aria-label={t(`放大檢視 ${item.title}`, `Enlarge ${item.title}`)}
                >
                  <img src={item.assetUrl} alt={item.title} className={styles.thumbImg} loading="lazy" />
                </button>
                <div className={styles.cardBody}>
                  <div className={styles.metaRow}>
                    <span className={`${styles.badge} ${item.isFreeRefinement ? styles.badgeAlt : ''}`}>
                      {item.isFreeRefinement ? t('微調版', 'Refinement') : t('初稿', 'Original')}
                    </span>
                    <span className={styles.sketchId}>{item.sketchId}</span>
                  </div>
                  <h3 className={styles.cardTitle}>{item.title}</h3>
                  <p className={styles.timeText}>
                    <time dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleString(locale, { timeZone: 'Asia/Taipei' })}
                    </time>
                    {t('（台北時間）', ' (Taipei time)')}
                    {' · '}
                    {item.refinementsRemaining > 0
                      ? t(`剩餘 ${item.refinementsRemaining} 次免費微調`, `${item.refinementsRemaining} free tweaks left`)
                      : t('免費微調已用完', 'Free tweaks used')}
                  </p>
                  <div className={styles.actions}>
                    <a href={item.downloadUrl} download className={styles.btnPrimary}>
                      {t('下載 PNG', 'Download PNG')}
                    </a>
                    <button
                      type="button"
                      className={styles.btnOutline}
                      disabled={isSending || busyId !== null}
                      onClick={() => void sendEmailBackup(item)}
                    >
                      {isSending
                        ? t('寄送中…', 'Sending…')
                        : t('寄送郵件備份', 'Email PNG backup')}
                    </button>
                    <Link
                      href={`${localizePath('/studio', locale)}?sketch=${encodeURIComponent(item.assetId)}`}
                      className={styles.btnOutline}
                    >
                      {t('在工作室開啟', 'Open in Studio')}
                    </Link>
                    <Link
                      href={`${localizePath('/studio', locale)}?sketch=${encodeURIComponent(item.assetId)}&action=cad`}
                      className={styles.btnOutline}
                    >
                      {t('確認 CAD 規格', '3D CAD Specs')}
                    </Link>
                  </div>
                  {fb ? (
                    <p
                      role="status"
                      className={fb.kind === 'ok' ? styles.feedbackOk : styles.feedbackErr}
                    >
                      {fb.text}
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        onCancel={() => setActivePreview(null)}
        onClose={() => setActivePreview(null)}
      >
        {activePreview ? (
          <>
            <div className={styles.dialogHead}>
              <span className={styles.dialogTitle}>{activePreview.title}</span>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <a href={activePreview.downloadUrl} download className={styles.btnPrimary}>
                  {t('下載 PNG', 'Download PNG')}
                </a>
                <button
                  type="button"
                  className={styles.btnOutline}
                  onClick={() => {
                    dialogRef.current?.close();
                    setActivePreview(null);
                  }}
                >
                  {t('關閉', 'Close')}
                </button>
              </div>
            </div>
            <div className={styles.dialogBody}>
              <img src={activePreview.assetUrl} alt={activePreview.title} className={styles.dialogImg} />
            </div>
          </>
        ) : null}
      </dialog>
    </section>
  );
}
