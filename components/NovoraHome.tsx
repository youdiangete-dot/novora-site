'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { localizePath } from '../lib/i18n/routing';
import { NOVORA_STUDIO_EMAIL } from '../lib/studio/i18n';
import { getStudioPricing } from '../lib/studio/pricing';
import type { SketchPlate } from '../lib/studio/sketchbook';
import styles from './novora-home.module.css';

type ProofPair = {
  id: string;
  sketchSrc: string;
  finishedSrc: string;
  titleEn: string;
  titleTw: string;
  noteEn: string;
  noteTw: string;
};

const TRUST_PROOF_PAIRS: readonly ProofPair[] = [
  {
    id: 'proof-solitaire',
    sketchSrc: '/novora/proof/solitaire-before.jpg',
    finishedSrc: '/novora/proof/solitaire-after.jpg',
    titleEn: 'Classic Solitaire · 1.5ct Lab Diamond',
    titleTw: '經典單鑽戒 · 1.5ct 培育鑽',
    noteEn: 'Platinum finish · Comfort-fit inner curve',
    noteTw: '950 鉑金 · 舒適貼合內弧',
  },
  {
    id: 'proof-sapphire',
    sketchSrc: '/novora/proof/sapphire-before.jpg',
    finishedSrc: '/novora/proof/sapphire-after.jpg',
    titleEn: 'Royal Sapphire Halo Ring',
    titleTw: '皇家藍光環圍鑲戒',
    noteEn: 'Oval center stone · Fine micro-pavé frame',
    noteTw: '橢圓主石 · 細緻光環襯托',
  },
  {
    id: 'proof-eternity',
    sketchSrc: '/novora/proof/pink-eternity-before.jpg',
    finishedSrc: '/novora/proof/pink-eternity-after.jpg',
    titleEn: 'Heart Pink Eternity Band',
    titleTw: '心形粉鑽滿圈排戒',
    noteEn: '18K rose gold · Warm matched tones',
    noteTw: '18K 玫瑰金 · 柔和暖色調',
  },
];

const EN_PRICING = getStudioPricing('en');
const TW_PRICING = getStudioPricing('zh-TW');

const HOME_COPY = {
  en: {
    hero: {
      headline: 'Your story, drawn by hand.',
      subtitle:
        'Tell us about the piece you have in mind in plain language. Together, we shape a complimentary hand-drawn concept sketch that feels unmistakably yours.',
      primaryCta: 'Start a Concept Brief',
      secondaryCta: 'Explore the sketches',
    },
    sketchbook: {
      title: 'From the sketchbook',
      helper: 'Click any plate to pause and enlarge. Use any study as the starting mood for your conversation.',
      previous: 'Previous',
      next: 'Next',
      play: 'Play',
      pause: 'Pause',
      soundOff: 'Sound off',
      soundOn: 'Sound on',
      startWithMood: 'Start with this mood →',
      close: 'Close',
      nextPage: 'Next page',
    },
    proof: {
      eyebrow: 'Studio Craft Evidence',
      title: 'From paper sketch to finished gold.',
      subtitle:
        'Every bespoke direction is quietly shaped for real proportions, enduring comfort, and clean casting before it ever reaches the bench.',
      sketchLabel: 'Sketch',
      finishedLabel: 'Finished Piece',
    },
    process: {
      title: 'How It Works',
      subtitle: 'Four calm, transparent stages — from your first hand-drawn sketch to insured doorstep delivery.',
      steps: [
        {
          num: '01',
          title: 'Free Hand Sketch',
          body: 'Share your story in a guided conversation while related sketches update beside you. New members receive up to 3 free bespoke sketches within 7 days (1/day) — each sketch includes 3 free refinements.',
        },
        {
          num: '02',
          title: 'Castable CAD & Stone',
          body: `Love your sketch? Request a precision 3D CAD (${EN_PRICING.cadPriceFrom}; ${EN_PRICING.cadComplexityNote}). Accurate quotes, stone selection, and virtual try-on unlock here.`,
        },
        {
          num: '03',
          title: 'Craft, Wax & QC',
          body: 'Confirm your exact sizing and engraving, optionally request a physical 3D wax try-on model shipped to your hand, and follow casting, setting, and QC photos.',
        },
        {
          num: '04',
          title: 'Balance & Dispatch',
          body: 'Approve your finished piece in natural-light QC photos, settle the remaining balance, and track insured international courier delivery right to your door.',
        },
      ],
    },
    conceptVsCad: {
      eyebrow: 'Concept Sketch vs Production CAD',
      title: 'A hand sketch captures feeling — CAD prepares the piece for casting.',
      body: `Your Stage 1 sketch is built to spark emotion without overwhelming you with millimeter specs or industry jargon. Only when you are ready do we move into a castable 3D CAD (${EN_PRICING.cadPriceFrom} — ${EN_PRICING.cadComplexityNote}), exact gemstone sourcing, accurate pricing, and virtual try-on.`,
      cta: 'Read the CAD process',
    },
    footer: {
      brandLine: 'NOVORA Custom Jewelry Studio',
      terms: 'Terms & Refund Policy',
      cadProcess: 'CAD Process',
      membership: 'Member Account',
      contactStudio: 'Email Studio',
    },
  },
  'zh-TW': {
    hero: {
      headline: '您的故事，親手勾勒。',
      subtitle: '用最日常的話聊聊您想訂製的飾品，不必懂任何珠寶術語。我們陪您完成一張專屬的免費手繪概念稿。',
      primaryCta: '開始設計諮詢',
      secondaryCta: '瀏覽手稿畫冊',
    },
    sketchbook: {
      title: '來自工作室手稿簿',
      helper: '點擊畫頁可暫停並放大細看；也能以任何一頁作為對話起點。',
      previous: '上一頁',
      next: '下一頁',
      play: '自動播放',
      pause: '暫停',
      soundOff: '靜音',
      soundOn: '翻頁音效開',
      startWithMood: '以此靈感開始對話 →',
      close: '關閉',
      nextPage: '下一頁',
    },
    proof: {
      eyebrow: '工藝落地實證',
      title: '從紙上手稿，到真金成品。',
      subtitle: '每一份靈感方向在背後都考量真實比例與配戴舒適度，確保日後順利進入可噴蠟建模與手工鑲嵌。',
      sketchLabel: '手繪概念稿',
      finishedLabel: '成品實拍',
    },
    process: {
      title: '訂製流程',
      subtitle: '四個從容、透明的階段——從第一張免費手繪稿到保價送達。',
      steps: [
        {
          num: '01',
          title: '免費手繪概念稿',
          body: '透過循序漸進的對話分享想法，右側同步浮現關聯手稿。新會員註冊 7 天內享最多 3 份免費專屬手繪（每日 1 份），且每張手繪皆含 3 次免費微調。',
        },
        {
          num: '02',
          title: '可噴蠟 CAD 與選石',
          body: `喜歡手繪稿後，預約精密 3D CAD 圖紙（${TW_PRICING.cadPriceFrom}，${TW_PRICING.cadComplexityNote}）。精準報價、寶石甄選與上手試戴於此階段解鎖。`,
        },
        {
          num: '03',
          title: '工藝確認、寄蠟與 QC',
          body: '此時再確認精確尺寸與刻字；您也可選擇自付運費寄送 3D 噴蠟實物樣模試戴確認，並追蹤倒模、鑲嵌與出廠 QC 實拍。',
        },
        {
          num: '04',
          title: '驗貨尾款與物流追蹤',
          body: '於自然光 QC 照片驗收滿意後支付尾款，隨即安排保價國際快遞寄出並提供全程追蹤單號。',
        },
      ],
    },
    conceptVsCad: {
      eyebrow: '概念手稿與正式 CAD 的區別',
      title: '手繪稿負責捕捉情感，CAD 負責準備鑄造。',
      body: `第一階段的手繪稿專注於美感與故事，不會用毫米壁厚或專業術語打擾您。唯有當您決定繼續製作時，才進入可噴蠟 3D CAD 建模（${TW_PRICING.cadPriceFrom}，${TW_PRICING.cadComplexityNote}）、精準報價、實石搭配與虛擬試戴。`,
      cta: '了解 CAD 流程',
    },
    footer: {
      brandLine: 'NOVORA 客製珠寶工作室',
      terms: '服務條款與退款政策',
      cadProcess: 'CAD 工藝',
      membership: '會員帳號',
      contactStudio: '聯絡工作室',
    },
  },
} as const;

function playPageRustle() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.08;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 0.8;
    src.connect(filter);
    filter.connect(ctx.destination);
    src.start();
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 250);
  } catch {
    // Audio playback is optional.
  }
}

type TurnState = {
  key: number;
  dir: 'next' | 'prev';
  frontPlate: SketchPlate;
  underPlate: SketchPlate;
};

function TurningLeafSegment({
  plate,
  alt,
  segIndex,
  children,
}: {
  plate: SketchPlate;
  alt: string;
  segIndex: 0 | 1 | 2 | 3;
  children?: React.ReactNode;
}) {
  const segClass =
    segIndex === 0
      ? styles.seg0
      : segIndex === 1
        ? styles.seg1
        : segIndex === 2
          ? styles.seg2
          : styles.seg3;
  const imgStyle = { left: `${-segIndex * 100}%` };
  return (
    <div className={`${styles.seg} ${segClass}`}>
      <div className={styles.stripFace}>
        <img src={plate.src} alt={segIndex === 0 ? alt : ''} className={styles.stripImg} style={imgStyle} />
        <div className={styles.stripGlint} />
      </div>
      <div className={styles.stripBack} aria-hidden="true">
        <img src={plate.src} alt="" className={styles.stripBackImg} style={imgStyle} />
        <div className={styles.stripBackShade} />
      </div>
      {children}
    </div>
  );
}

export function NovoraHome({
  locale,
  plates,
  wordmarkSrc,
}: {
  locale: 'en' | 'zh-TW';
  plates: SketchPlate[];
  wordmarkSrc: string;
}) {
  const copy = HOME_COPY[locale];
  const [index, setIndex] = useState(0);
  const [turnState, setTurnState] = useState<TurnState | null>(null);
  const [playing, setPlaying] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const clickTimerRef = useRef<number | null>(null);
  const turnTimerRef = useRef<number | null>(null);
  const turnKeyRef = useRef(0);
  const indexRef = useRef(0);
  indexRef.current = index;

  const safePlates = plates.length ? plates : [];
  const total = safePlates.length;
  const current = safePlates[index % Math.max(1, total)];
  const basePlate = turnState ? turnState.underPlate : current;

  const stepPage = useCallback(
    (dir: 'next' | 'prev') => {
      if (!total) return;
      const currentIdx = indexRef.current % total;
      const targetIdx = dir === 'next' ? (currentIdx + 1) % total : (currentIdx - 1 + total) % total;
      const currentPlate = safePlates[currentIdx];
      const targetPlate = safePlates[targetIdx];

      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
      turnKeyRef.current += 1;
      setTurnState({
        key: turnKeyRef.current,
        dir,
        frontPlate: dir === 'next' ? currentPlate : targetPlate,
        underPlate: dir === 'next' ? targetPlate : currentPlate,
      });
      setIndex(targetIdx);
      if (soundOn) playPageRustle();
      turnTimerRef.current = window.setTimeout(() => {
        turnTimerRef.current = null;
        setTurnState(null);
      }, 940);
    },
    [safePlates, soundOn, total],
  );

  // Preload adjacent sketchbook plates so page turns never flash blank
  useEffect(() => {
    if (total <= 1) return;
    const offsets = [1, 2, -1];
    for (const offset of offsets) {
      const target = safePlates[(index + offset + total) % total];
      if (!target) continue;
      const img = new window.Image();
      img.src = target.src;
    }
  }, [index, safePlates, total]);

  useEffect(() => {
    if (!playing || total <= 1) return;
    const timer = window.setInterval(() => stepPage('next'), 5000);
    return () => window.clearInterval(timer);
  }, [playing, total, stepPage]);

  useEffect(
    () => () => {
      if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current);
      if (turnTimerRef.current !== null) window.clearTimeout(turnTimerRef.current);
    },
    [],
  );

  const handlePlateClick = () => {
    if (clickTimerRef.current !== null) return;
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null;
      setPlaying(false);
      dialogRef.current?.showModal();
    }, 220);
  };

  const handlePlateDoubleClick = () => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    stepPage('next');
    setPlaying(true);
  };

  const studioHref = localizePath('/studio', locale);
  const cadHref = localizePath('/design/pro-cad', locale);
  const membershipHref = localizePath('/membership', locale);

  return (
    <main className={styles.page}>
      <section id="top" className={styles.hero}>
        <div className={styles.wrap}>
          <div className={styles.wordmarkStage}>
            <img src={wordmarkSrc} alt="NOVORA" className={styles.wordmarkImg} />
          </div>
          <h1 className={styles.heroH1}>{copy.hero.headline}</h1>
          <p className={styles.heroSub}>{copy.hero.subtitle}</p>
          <div className={styles.heroActions}>
            <Link href={studioHref} className={styles.btnPrimary}>
              {copy.hero.primaryCta}
            </Link>
            <a href="#sketches" className={styles.linkUnderline}>
              {copy.hero.secondaryCta}
            </a>
          </div>
        </div>
      </section>

      {current ? (
        <section id="sketches" className={styles.section}>
          <div className={styles.wrap}>
            <div className={styles.sectionHead}>
              <div>
                <h2 className={styles.h2}>{copy.sketchbook.title}</h2>
                <p className={styles.muted}>{copy.sketchbook.helper}</p>
              </div>
              <div className={styles.bookControls}>
                <span className={styles.bookCounter} aria-live="polite">
                  {index + 1} / {safePlates.length}
                </span>
                <button type="button" className={styles.btnOutline} onClick={() => stepPage('prev')}>
                  {copy.sketchbook.previous}
                </button>
                <button type="button" className={styles.btnOutline} onClick={() => stepPage('next')}>
                  {copy.sketchbook.next}
                </button>
                <button type="button" className={styles.btnOutline} onClick={() => setPlaying((p) => !p)}>
                  {playing ? copy.sketchbook.pause : copy.sketchbook.play}
                </button>
                <button type="button" className={styles.btnOutline} onClick={() => setSoundOn((s) => !s)}>
                  {soundOn ? copy.sketchbook.soundOn : copy.sketchbook.soundOff}
                </button>
              </div>
            </div>

            <div className={styles.bookStage}>
              <div
                role="button"
                tabIndex={0}
                className={styles.bookCard}
                onClick={handlePlateClick}
                onDoubleClick={handlePlateDoubleClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePlateClick();
                  } else if (e.key === 'ArrowRight') {
                    stepPage('next');
                  } else if (e.key === 'ArrowLeft') {
                    stepPage('prev');
                  }
                }}
              >
                <div className={styles.baseSheet}>
                  {basePlate ? (
                    <img
                      src={basePlate.src}
                      alt={locale === 'zh-TW' ? basePlate.titleTw : basePlate.titleEn}
                      className={styles.bookImg}
                    />
                  ) : null}
                  <div className={styles.spineGutter} aria-hidden="true" />
                  {!turnState ? <div className={styles.cornerPeel} aria-hidden="true" /> : null}
                  {turnState ? (
                    <div
                      key={`sh-${turnState.key}`}
                      className={`${styles.castShadow} ${turnState.dir === 'next' ? styles.castShadowNext : styles.castShadowPrev}`}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>

                {turnState ? (
                  <div
                    key={turnState.key}
                    className={`${styles.leafRoot} ${turnState.dir === 'next' ? styles.leafNext : styles.leafPrev}`}
                    aria-hidden="true"
                  >
                    <TurningLeafSegment
                      plate={turnState.frontPlate}
                      alt={locale === 'zh-TW' ? turnState.frontPlate.titleTw : turnState.frontPlate.titleEn}
                      segIndex={0}
                    >
                      <TurningLeafSegment plate={turnState.frontPlate} alt="" segIndex={1}>
                        <TurningLeafSegment plate={turnState.frontPlate} alt="" segIndex={2}>
                          <TurningLeafSegment plate={turnState.frontPlate} alt="" segIndex={3} />
                        </TurningLeafSegment>
                      </TurningLeafSegment>
                    </TurningLeafSegment>
                  </div>
                ) : null}
              </div>
            </div>

            <div className={styles.bookCaption}>
              <p className={styles.bookTitle}>{locale === 'zh-TW' ? current.titleTw : current.titleEn}</p>
              <Link href={`${studioHref}?mood=${encodeURIComponent(current.id)}`} className={styles.linkUnderline}>
                {copy.sketchbook.startWithMood}
              </Link>
            </div>
          </div>

          <dialog ref={dialogRef} className={styles.dialog} onCancel={() => dialogRef.current?.close()}>
            <div className={styles.dialogHead}>
              <span className={styles.bookTitle}>{locale === 'zh-TW' ? current.titleTw : current.titleEn}</span>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button
                  type="button"
                  className={styles.btnOutline}
                  onClick={() => {
                    stepPage('next');
                    dialogRef.current?.close();
                    setPlaying(true);
                  }}
                >
                  {copy.sketchbook.nextPage}
                </button>
                <button type="button" className={styles.btnOutline} onClick={() => dialogRef.current?.close()}>
                  {copy.sketchbook.close}
                </button>
              </div>
            </div>
            <div className={styles.dialogBody}>
              <img src={current.src} alt={locale === 'zh-TW' ? current.titleTw : current.titleEn} />
            </div>
          </dialog>
        </section>
      ) : null}

      <section className={styles.section}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>{copy.proof.eyebrow}</p>
          <h2 className={styles.h2}>{copy.proof.title}</h2>
          <p className={styles.muted} style={{ maxWidth: '42rem', marginBottom: '2.25rem' }}>
            {copy.proof.subtitle}
          </p>
          <div className={styles.proofGrid}>
            {TRUST_PROOF_PAIRS.map((pair) => (
              <article key={pair.id} className={styles.proofCard}>
                <div className={styles.proofPair}>
                  <figure>
                    <img src={pair.sketchSrc} alt={locale === 'zh-TW' ? pair.titleTw : pair.titleEn} />
                    <span className={styles.proofTag}>{copy.proof.sketchLabel}</span>
                  </figure>
                  <figure>
                    <img src={pair.finishedSrc} alt={locale === 'zh-TW' ? pair.titleTw : pair.titleEn} />
                    <span className={styles.proofTag}>{copy.proof.finishedLabel}</span>
                  </figure>
                </div>
                <h3>{locale === 'zh-TW' ? pair.titleTw : pair.titleEn}</h3>
                <p className={styles.muted} style={{ fontSize: '0.88rem' }}>
                  {locale === 'zh-TW' ? pair.noteTw : pair.noteEn}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className={styles.section}>
        <div className={styles.wrap}>
          <h2 className={styles.h2}>{copy.process.title}</h2>
          <p className={styles.muted} style={{ maxWidth: '40rem', marginBottom: '2.5rem' }}>
            {copy.process.subtitle}
          </p>
          <div className={styles.stepsGrid}>
            {copy.process.steps.map((step) => (
              <article key={step.num} className={styles.stepCard}>
                <p className={styles.stepNum}>{step.num}</p>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="concept-vs-cad" className={styles.section} style={{ borderBottom: 'none' }}>
        <div className={styles.wrap}>
          <div className={styles.conceptBand}>
            <p className={styles.eyebrow}>{copy.conceptVsCad.eyebrow}</p>
            <h2 className={styles.h2}>{copy.conceptVsCad.title}</h2>
            <p className={styles.muted} style={{ margin: '1rem 0 1.75rem' }}>
              {copy.conceptVsCad.body}
            </p>
            <Link href={cadHref} className={styles.btnOutline}>
              {copy.conceptVsCad.cta}
            </Link>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={`${styles.wrap} ${styles.footerInner}`}>
          <span>{copy.footer.brandLine}</span>
          <nav className={styles.footerLinks} aria-label="Footer">
            <Link href={localizePath('/terms', locale)}>{copy.footer.terms}</Link>
            <Link href={cadHref}>{copy.footer.cadProcess}</Link>
            <Link href={membershipHref}>{copy.footer.membership}</Link>
            <a href={`mailto:${NOVORA_STUDIO_EMAIL}`}>{copy.footer.contactStudio}</a>
          </nav>
        </div>
      </footer>
    </main>
  );
}
