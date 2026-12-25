'use client';

import Link from 'next/link';
import { useState } from 'react';
import { getStudioCopy } from '../lib/studio/i18n';
import type { StudioLocale } from '../lib/studio/style-archetypes';
import { localizePath } from '../lib/i18n/routing';
import styles from './studio-workspace.module.css';

type ShareData = {
  shareId: string;
  imageUrl: string;
  title: string;
  storyNote: string | null;
  tally: { love: number; tweak: number; question: number; total: number };
  votes: Array<{ voterName: string; verdict: 'love' | 'tweak' | 'question'; comment: string | null; createdAt: string }>;
};

export default function StudioShareClient({
  locale,
  initialShare,
}: {
  locale: StudioLocale;
  initialShare: ShareData;
}) {
  const copy = getStudioCopy(locale).share;
  const [share, setShare] = useState(initialShare);
  const [voterName, setVoterName] = useState('');
  const [verdict, setVerdict] = useState<'love' | 'tweak' | 'question'>('love');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/studio-shares/${share.shareId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voterName: voterName.trim(), verdict, comment: comment.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit feedback.');
      setShare(json.share);
      setDone(true);
      setVoterName('');
      setComment('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not submit feedback.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.page} data-locale={locale}>
      <div className={styles.wrap} style={{ padding: '3rem 1.5rem', maxWidth: '920px' }}>
        <p className={styles.advisorLabel}>{copy.brandSub}</p>
        <h1 style={{ fontFamily: 'var(--nv-serif)', fontWeight: 400, margin: '0 0 0.5rem', fontSize: '2rem' }}>{share.title}</h1>
        <p className={styles.muted} style={{ marginBottom: '1.5rem' }}>{copy.hiddenPriceNote}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', alignItems: 'start' }}>
          <div style={{ border: '1px solid var(--nv-rule)', background: '#fff' }}>
            <img src={share.imageUrl} alt={share.title} style={{ width: '100%', display: 'block' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {share.storyNote ? <p className={styles.clientMsg}>{share.storyNote}</p> : null}
            <div className={styles.calloutBox}>
              <strong style={{ fontFamily: 'var(--nv-serif)', fontWeight: 400, fontSize: '1.2rem' }}>{copy.voteHeading}</strong>
              <span className={styles.muted}>{copy.votesCount(share.tally.total)}</span>
              <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <input type="text" required className={styles.input} placeholder={copy.namePlaceholder} value={voterName} onChange={(e) => setVoterName(e.target.value)} />
                <div className={styles.row}>
                  {(['love', 'tweak', 'question'] as const).map((v) => (
                    <button key={v} type="button" className={`${styles.chip} ${verdict === v ? styles.chipSelected : ''}`} onClick={() => setVerdict(v)}>
                      {copy.verdicts[v]}
                    </button>
                  ))}
                </div>
                <textarea rows={3} className={styles.input} placeholder={copy.commentPlaceholder} value={comment} onChange={(e) => setComment(e.target.value)} />
                {err ? <p className={styles.error}>{err}</p> : null}
                {done ? <p className={styles.notice}>{copy.voteSuccess}</p> : null}
                <button type="submit" className={styles.btnPrimary} disabled={busy || !voterName.trim()}>
                  {copy.submitVote}
                </button>
              </form>
            </div>
            <div className={styles.calloutBox}>
              <strong style={{ fontFamily: 'var(--nv-serif)', fontWeight: 400, fontSize: '1.1rem' }}>{copy.viralHeading}</strong>
              <p className={styles.muted}>{copy.viralBody}</p>
              <Link href={localizePath('/studio', locale)} className={styles.btnOutline} style={{ alignSelf: 'flex-start' }}>
                {copy.viralCta} →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
