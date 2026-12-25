import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './terms.module.css';

export const metadata: Metadata = {
  title: '服務條款與退款政策',
  description: 'NOVORA 數位珠寶概念設計套餐的服務範圍、交付方式、取消條件與退款聯絡資訊。',
  alternates: { canonical: 'https://www.novora.design/terms' },
};

export default function TermsPage() {
  return (
    <main className={styles.page} lang="zh-Hant">
      <article>
        <header>
          <Link href="/zh-TW">返回 NOVORA 首頁</Link>
          <h1>服務條款與退款政策</h1>
          <p>適用於以新臺幣購買的 NOVORA 數位珠寶概念設計套餐。</p>
        </header>
        <section id="store-contact" aria-labelledby="store-contact-title">
          <h2 id="store-contact-title">商店地址與客服資訊</h2>
          <p><strong>商店地址</strong>　105台北市松山區南京東路三段248號15樓</p>
          <p><strong>客服電話</strong>　<a href="tel:+886988199097">0988199097</a></p>
          <p><strong>客服信箱</strong>　<a href="mailto:privacy@novora.design">privacy@novora.design</a></p>
        </section>
        <section>
          <h2>服務內容與交付</h2>
          <p>每次設計對應一份首飾需求。於手繪工作室（/studio）中，每次設計提供專屬手繪風格數位初稿，並含最多三次免費微調；若使用既有設計需求表單流程，則依該流程頁面說明交付初稿與優化稿。</p>
          <p>單次設計 NT$130、三次設計 NT$390、五次設計 NT$650，均為一次付款，無自動續約。款項確認後，設計次數登錄至您的帳戶。提交完整需求後，依雙方約定的交期交稿，您可登入帳戶查看及下載。</p>
          <p>CAD 建模、寶石與實體首飾製作另行報價，經您確認委託後辦理。</p>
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
