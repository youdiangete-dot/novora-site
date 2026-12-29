import type { Metadata } from 'next';
import Link from 'next/link';
import CadPrecheckCard from '../../../components/CadPrecheckCard';
import { getRequestLocale } from '../../../lib/i18n/request';
import { localizePath } from '../../../lib/i18n/routing';
import { NOVORA_STUDIO_EMAIL } from '../../../lib/studio/i18n';
import { getStudioPricing } from '../../../lib/studio/pricing';
import styles from './pro-cad.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isTw = locale === 'zh-TW';
  const pricing = getStudioPricing(isTw ? 'zh-TW' : 'en');
  return {
    title: isTw ? 'CAD 建模與製作流程 | NOVORA' : 'CAD & Casting Process | NOVORA',
    description: isTw
      ? `從免費手繪概念稿到 ${pricing.cadPrice} 可噴蠟 3D CAD（${pricing.cadCreditNote}）、實石甄選、3D 噴蠟樣模試戴與保價快遞。`
      : `Move calmly from a complimentary hand sketch to a ${pricing.cadPrice} castable 3D CAD (${pricing.cadCreditNote}), stone sourcing, optional wax try-on, and insured dispatch.`,
    alternates: {
      canonical: isTw ? 'https://www.novora.design/zh-TW/design/pro-cad' : 'https://www.novora.design/design/pro-cad',
      languages: {
        en: '/design/pro-cad',
        'zh-TW': '/zh-TW/design/pro-cad',
      },
    },
  };
}

export default async function ProCadPage({
  searchParams,
}: {
  searchParams?: Promise<{ reviseOrder?: string }>;
}) {
  const [locale, sp] = await Promise.all([getRequestLocale(), searchParams]);
  const isTw = locale === 'zh-TW';
  const pricing = getStudioPricing(isTw ? 'zh-TW' : 'en');
  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const reviseOrderId = sp?.reviseOrder && UUID_PATTERN.test(sp.reviseOrder) ? sp.reviseOrder : null;
  const studioHref = localizePath('/studio', locale);
  const termsHref = localizePath('/terms', locale);
  const membershipHref = localizePath('/membership', locale);

  const steps = isTw
    ? [
        {
          num: '01 · STAGE TWO',
          title: `${pricing.cadPriceFrom} 可噴蠟 3D CAD 建模`,
          body: `當您確定喜歡第一階段的免費手繪概念稿後，才送交工作室審核確認起版費（${pricing.cadPriceFrom}，${pricing.cadComplexityNote}）並啟動精密可噴蠟 3D CAD 建模。`,
        },
        {
          num: '02 · STONE & QUOTE',
          title: '實石甄選、精準報價與上手試戴',
          body: 'CAD 結構確認後，工作室會提供對應的培育鑽石／寶石實拍與精準金重報價，並同步開放虛擬上手試戴比例參考，透明確認後才會進入製作。',
        },
        {
          num: '03 · WAX & BENCH QC',
          title: '可選 3D 噴蠟實物樣模與工藝 QC',
          body: '進入倒模前，您可選擇自付運費寄送 3D 噴蠟實物樣模到府試戴確認指圍與視覺比例；隨後按進度回傳鑄造、鑲嵌與拋光自然光 QC 照片。',
        },
        {
          num: '04 · BALANCE & DISPATCH',
          title: '自然光驗收尾款與保價快遞送達',
          body: '確認成品 QC 照片滿意後支付尾款，隨即安排國際保價快遞寄出並提供全程追蹤單號。如您對關稅或寄送方式有特別需求，也可直接與工作室確認。',
        },
      ]
    : [
        {
          num: '01 · STAGE TWO',
          title: `${pricing.cadPriceFrom} Castable 3D CAD (100% Credited)`,
          body: `Only after you fall in love with your complimentary Stage 1 hand sketch do we review your specs and begin precision castable 3D CAD modeling (${pricing.cadPriceFrom} — ${pricing.cadComplexityNote}).`,
        },
        {
          num: '02 · STONE & QUOTE',
          title: 'Stone Sourcing, Exact Quote & Virtual Try-On',
          body: 'Once CAD proportions are locked, we share curated lab-grown or natural stone options, exact metal-weight pricing, and virtual try-on views before anything moves to casting.',
        },
        {
          num: '03 · WAX & BENCH QC',
          title: 'Optional 3D Wax Try-On & Bench QC',
          body: 'You may optionally request a physical 3D wax try-on model shipped to your door (shipping at cost) to check comfort and scale, followed by casting, setting, and natural-light QC photos.',
        },
        {
          num: '04 · BALANCE & DISPATCH',
          title: 'Final Balance & Insured Courier Dispatch',
          body: 'Approve your finished piece from natural-light QC photos, settle the remaining balance, and track insured international courier delivery right to your doorstep.',
        },
      ];

  return (
    <div className={styles.page} data-locale={locale}>
      <main className={styles.shell}>
        <header className={styles.hero}>
          <p className={styles.eyebrow}>
            {isTw ? 'CAD 建模與落地製作' : 'CAD & Production Process'}
          </p>
          <h1 className={styles.title}>
            {isTw
              ? '從一張心動的手繪稿，走向可噴蠟鑄造的真實珠寶。'
              : 'From a hand-drawn concept to castable fine jewelry.'}
          </h1>
          <p className={styles.lead}>
            {isTw
              ? '我們不會在第一階段用複雜的毫米規格或報價表打擾您。當您透過手繪工作室完成專屬概念稿、真正確定喜歡後，才按下列四個透明步驟啟動 CAD 建模與製作。'
              : 'Stage 1 stays calm and creative without overwhelming specs or upfront quotes. Only once you approve your bespoke hand sketch do we step cleanly into castable 3D CAD and bench production.'}
          </p>
        </header>

        <section className={styles.stepsGrid} aria-label={isTw ? 'CAD 製作步驟' : 'CAD production steps'}>
          {steps.map((step) => (
            <article key={step.num} className={styles.stepCard}>
              <p className={styles.stepNum}>{step.num}</p>
              <h2 className={styles.stepTitle}>{step.title}</h2>
              <p className={styles.stepBody}>{step.body}</p>
            </article>
          ))}
        </section>

        <section className={styles.proofBand} aria-label={isTw ? '工藝落地實證' : 'Craft evidence'}>
          <div className={styles.proofHead}>
            <h2 className={styles.proofTitle}>
              {isTw ? '工藝落地實證：紙上手稿 → 真金成品' : 'From paper sketch to finished gold'}
            </h2>
            <p className={styles.proofSub}>
              {isTw
                ? '每一款進入 CAD 階段的設計，都會重新校準鑲爪強度、戒臂厚度與貼膚弧度，確保佩戴舒適並能長久保存。'
                : 'Every piece entering CAD is calibrated for real prong integrity, balanced weight, and comfort-fit wearability before casting.'}
            </p>
          </div>
          <div className={styles.proofPair}>
            <figure className={styles.proofFigure}>
              <img src="/novora/proof/solitaire-before.jpg" alt={isTw ? '手繪概念稿' : 'Hand sketch concept'} />
              <span className={styles.proofTag}>{isTw ? '手繪概念稿' : 'Concept Sketch'}</span>
            </figure>
            <figure className={styles.proofFigure}>
              <img src="/novora/proof/solitaire-after.jpg" alt={isTw ? '真金成品實拍' : 'Finished piece'} />
              <span className={styles.proofTag}>{isTw ? '成品實拍' : 'Finished Piece'}</span>
            </figure>
          </div>
        </section>

        <section id="cad-precheck" className={styles.cadFolioBand} aria-label={isTw ? '3D CAD 規格對話卡' : '3D CAD Specification Folio'}>
          <div className={styles.cadFolioHead}>
            <p className={styles.eyebrow}>
              {isTw ? '手繪完成 → 出 CAD 前必備' : 'POST-SKETCH · PRE-CAD FOLIO'}
            </p>
            <h2 className={styles.proofTitle}>
              {isTw ? '互動式 3D CAD 規格確認對話卡' : 'Interactive 3D CAD Specification Folio'}
            </h2>
            <p className={styles.proofSub}>
              {isTw
                ? '不熟悉專業術語也能輕鬆確認：滑動手繪水彩圖鑑挑選鑲爪、戒臂、耳迫、扣件與實物比例，鎖定規格後即可直接送交工作室審核（此步驟不會自動扣款）。'
                : 'Built for effortless clarity: browse watercolor craft studies for settings, profiles, clasps, and true hand-scale proportions, then lock and send your spec folio to the studio (no automatic charge).'}
            </p>
          </div>
          <CadPrecheckCard locale={isTw ? 'zh-TW' : 'en'} mode="standalone" reviseOrderId={reviseOrderId} />
        </section>

        <section className={styles.noteBand}>
          <h2 className={styles.noteTitle}>
            {isTw ? '開始前的透明說明' : 'Good to know before starting CAD'}
          </h2>
          <ul className={styles.noteList}>
            <li>
              {isTw
                ? '新會員註冊 7 天內可先於手繪工作室領取最多 3 份免費手繪概念稿（每日限 1 份，每張含 3 次免費微調）。'
                : 'New verified members enjoy up to 3 complimentary hand sketches within 7 days (1/day, 3 free refinements per sketch).'}
            </li>
            <li>
              {isTw
                ? '網站不會自動扣款啟動 CAD 或下單製作；所有 CAD 範圍、選石報價與最終製作決定，皆經您明確確認後才會辦理。'
                : 'The site never automatically charges for CAD or production; every CAD scope, stone option, and final quote requires your explicit approval.'}
            </li>
            <li>
              {isTw
                ? `若後續需要額外手繪加購包，以${pricing.currencyLabel}計價（${pricing.packsInline}，台灣藍新線上付款已開放）；正式 CAD 服務為 ${pricing.cadPriceFrom}（${pricing.cadComplexityNote}）。`
                : `Optional extra sketch packs are billed in ${pricing.currencyLabel} (${pricing.packsInline}; USD checkout opening soon). Castable 3D CAD is ${pricing.cadPriceFrom} (${pricing.cadComplexityNote}).`}
            </li>
          </ul>
        </section>

        <div className={styles.ctaRow}>
          <Link href={studioHref} className={styles.btnPrimary}>
            {isTw ? '前往手繪工作室，先領免費手繪稿 →' : 'Start with a Free Hand Sketch →'}
          </Link>
          <a href={`mailto:${NOVORA_STUDIO_EMAIL}`} className={styles.btnOutline}>
            {isTw ? '直接來信工作室討論 CAD' : 'Email Studio About CAD'}
          </a>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>{isTw ? 'NOVORA 客製珠寶工作室' : 'NOVORA Custom Jewelry Studio'}</span>
          <nav className={styles.footerLinks} aria-label="Footer">
            <Link href={studioHref}>{isTw ? '手繪工作室' : 'Sketch Studio'}</Link>
            <Link href={membershipHref}>{isTw ? '會員中心' : 'Member Account'}</Link>
            <Link href={termsHref}>{isTw ? '服務條款與退款政策' : 'Terms & Refund Policy'}</Link>
            <a href={`mailto:${NOVORA_STUDIO_EMAIL}`}>{isTw ? '聯絡工作室' : 'Email Studio'}</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
