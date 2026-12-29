import type { Metadata } from 'next';
import Link from 'next/link';
import { getRequestLocale } from '../../lib/i18n/request';
import { getStudioPricing } from '../../lib/studio/pricing';
import styles from './terms.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const isTw = locale === 'zh-TW';
  const pricing = getStudioPricing(isTw ? 'zh-TW' : 'en');
  return {
    title: isTw ? '服務條款與退款政策' : 'Terms & Refund Policy',
    description: isTw
      ? 'NOVORA 數位珠寶概念設計與客製流程的服務範圍、交付方式、取消條件與退款聯絡資訊。'
      : 'Service scope, delivery details, cancellation terms, and refund contact information for NOVORA bespoke jewelry concepts.',
    alternates: {
      canonical: isTw
        ? 'https://www.novora.design/zh-TW/terms'
        : 'https://www.novora.design/terms',
      languages: {
        en: '/terms',
        'zh-TW': '/zh-TW/terms',
      },
    },
  };
}

export default async function TermsPage() {
  const locale = await getRequestLocale();
  const isTw = locale === 'zh-TW';
  const pricing = getStudioPricing(isTw ? 'zh-TW' : 'en');

  if (isTw) {
    return (
      <main className={styles.page} lang="zh-Hant">
        <article>
          <header>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <Link href="/zh-TW">返回 NOVORA 首頁</Link>
              <Link href="/terms">English version</Link>
            </div>
            <h1>服務條款與退款政策</h1>
            <p>適用於 NOVORA 手繪概念工作室免費試用與以新臺幣購買之數位珠寶概念設計套餐。</p>
          </header>
          <section id="store-contact" aria-labelledby="store-contact-title">
            <h2 id="store-contact-title">商店地址與客服資訊</h2>
            <p><strong>商店地址</strong>　105台北市松山區南京東路三段248號15樓</p>
            <p><strong>客服電話</strong>　<a href="tel:+886988199097">0988199097</a></p>
            <p><strong>客服信箱</strong>　<a href="mailto:privacy@novora.design">privacy@novora.design</a></p>
          </section>
          <section>
            <h2>服務內容與交付</h2>
            <p>新會員註冊後 7 天內，於手繪工作室（/zh-TW/studio）可享最多 3 份免費專屬珠寶手繪概念稿（每日限 1 份，台北時間午夜更新），且每張手繪稿皆含最多三次免費微調，並提供會員中心畫廊永久保存與 PNG 下載／郵件備份。</p>
            <p>單次設計加購 {pricing.packs[0].price}、三次設計 {pricing.packs[1].price}、五次設計 {pricing.packs[2].price}，均為一次付款，無自動續約。台灣站已開放藍新金流線上付款，款項確認後設計次數將即時登錄至您的帳戶，提交完整需求後即可查看、下載與備份。</p>
            <p>若您決定進入正式製作階段，可另行預約可噴蠟 3D CAD 建模，費用 {pricing.cadPriceFrom}（{pricing.cadComplexityNote}）；寶石甄選與實體首飾製作另行報價，經您確認委託後辦理。</p>
          </section>
          <section id="refunds">
            <h2>取消與退款政策</h2>
            <h3>尚未委託設計</h3>
            <p>若僅購買套餐，尚未提交個別設計需求，未委託的次數依一般通訊交易解除規定處理。依法適用七日解除權時，您可於接受服務後七日內以電子郵件或其他書面方式通知解除，無須說明理由或負擔費用。</p>
            <h3>已委託客製設計</h3>
            <p>我們會在接受個別委託前說明取消條件。依您的個別要求製作且已事先告知、符合法定客製化給付例外的當次設計，不適用七日無理由解除權。依約完成交付後，單純改變心意不予退款；當次設計所含的免費微調或既有方案約定的修改次數仍可依約使用。</p>
            <p>若要中途停止尚未完成的設計，請聯絡我們。我們會列明製作進度與已完成項目，依約及依法核算應付或應退金額。</p>
            <h3>交付異常或重複扣款</h3>
            <p>如有漏交、檔案無法開啟或內容與約定不符，可要求補交、修正或依法退款。重複扣款經核對後全額退回。</p>
          </section>
          <section id="contact">
            <h2>如何申請退款</h2>
            <p>請寄信至 <a href="mailto:privacy@novora.design">privacy@novora.design</a>，附上下單信箱、申請項目及訂單編號（如有）。我們會以電子郵件回覆處理結果。</p>
            <p>退款原則上循原付款方式辦理；如無法原路退回，我們會與您確認其他返還方式。依法解除服務契約時，自收到解除通知之次日起十五日內返還已付對價。</p>
          </section>
        </article>
      </main>
    );
  }

  return (
    <main className={styles.page} lang="en">
      <article>
        <header>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <Link href="/">Back to NOVORA Home</Link>
            <Link href="/zh-TW/terms">繁體中文版條款</Link>
          </div>
          <h1>Terms &amp; Refund Policy</h1>
          <p>Applies to NOVORA Sketch Studio complimentary trials and digital bespoke jewelry concept design packages billed in {pricing.currencyLabel}.</p>
        </header>
        <section id="store-contact" aria-labelledby="store-contact-title">
          <h2 id="store-contact-title">Studio Address &amp; Support</h2>
          <p><strong>Address</strong>　15F, No. 248, Sec. 3, Nanjing E. Rd., Songshan Dist., Taipei City 105, Taiwan</p>
          <p><strong>Phone</strong>　<a href="tel:+886988199097">+886 988 199 097</a></p>
          <p><strong>Email</strong>　<a href="mailto:privacy@novora.design">privacy@novora.design</a></p>
        </section>
        <section>
          <h2>Service Scope &amp; Delivery</h2>
          <p>New verified members receive up to 3 complimentary bespoke hand sketches within 7 days of registration in Sketch Studio (/studio), limited to 1 new sketch per day (resetting at midnight Taipei time). Each sketch includes up to 3 free refinements, permanent Member Gallery storage, PNG download, and email backup.</p>
          <p>Optional additional sketch packages for North America are listed in USD: 1 design for {pricing.packs[0].price}, 3 designs for {pricing.packs[1].price}, and 5 designs for {pricing.packs[2].price} — all one-time purchases with no auto-renewal. Online checkout is not yet open to the public; no charges are taken before checkout is explicitly enabled.</p>
          <p>When you are ready to move beyond concept sketching, a precision castable 3D CAD file is offered separately — {pricing.cadPriceFrom} ({pricing.cadComplexityNote}). Gemstones and physical jewelry production are quoted separately and proceed only after your explicit confirmation.</p>
        </section>
        <section id="refunds">
          <h2>Cancellation &amp; Refund Policy</h2>
          <h3>Unused Credit Packages</h3>
          <p>If you purchased a credit package and have not yet submitted a design request, unused credits remain eligible for statutory cancellation. Where the 7-day statutory withdrawal right applies, you may notify us by email or writing within 7 days without stating a reason or incurring a fee.</p>
          <h3>Commissioned Custom Designs</h3>
          <p>Cancellation terms are communicated prior to accepting an individual custom commission. Bespoke designs created specifically to your instructions fall under the statutory exemption for customized digital goods once disclosed in advance; after delivery, simple changes of mind are non-refundable, though all included free refinements remain available for use.</p>
          <p>To pause or stop an in-progress design, please contact us so we can document completed work and calculate any applicable refund transparently.</p>
          <h3>Delivery Issues or Duplicate Charges</h3>
          <p>If a file is missing, unreadable, or materially different from the agreed brief, you may request redelivery, revision, or a refund. Verified duplicate charges are refunded in full.</p>
        </section>
        <section id="contact">
          <h2>How to Request a Refund</h2>
          <p>Email <a href="mailto:privacy@novora.design">privacy@novora.design</a> with your order email, requested item, and order reference (if available). We will confirm the outcome by email.</p>
          <p>Approved refunds are returned via the original payment method whenever possible. Where statutory withdrawal applies, funds are refunded within 15 days after the day we receive your notice.</p>
        </section>
      </article>
    </main>
  );
}
