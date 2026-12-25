'use client';
import { getStudioPricing } from '../lib/studio/pricing';
import Link from 'next/link';

export type DesignAllowanceTrial = {
  freeRemainingTotal: number;
  freeTotalCap: number;
  trialDaysRemaining: number;
  trialDaysTotal: number;
  reason: string;
};

export type DesignAllowance = {
  freeRemaining: number | null;
  freeState: 'available' | 'reserved' | 'delivered' | 'unknown';
  creditedDesigns: number | null;
  paidUsable: boolean;
  purchaseAvailable: boolean;
  unlimitedTest?: boolean;
  trial?: DesignAllowanceTrial | null;
};

export function parseDesignAllowance(x: unknown): DesignAllowance | null {
  if (!x || typeof x !== 'object') return null;
  const v = x as Record<string, unknown>;
  if (
    ![null, 0, 1].includes(v.freeRemaining as null | number) ||
    !['available', 'reserved', 'delivered', 'unknown'].includes(String(v.freeState)) ||
    (v.creditedDesigns !== null && (!Number.isSafeInteger(v.creditedDesigns) || Number(v.creditedDesigns) < 0)) ||
    typeof v.paidUsable !== 'boolean' ||
    typeof v.purchaseAvailable !== 'boolean'
  ) {
    return null;
  }
  let trial: DesignAllowanceTrial | null = null;
  if (v.trial && typeof v.trial === 'object') {
    const tv = v.trial as Record<string, unknown>;
    if (
      typeof tv.freeRemainingTotal === 'number' &&
      typeof tv.freeTotalCap === 'number' &&
      typeof tv.trialDaysRemaining === 'number' &&
      typeof tv.trialDaysTotal === 'number' &&
      typeof tv.reason === 'string'
    ) {
      trial = {
        freeRemainingTotal: tv.freeRemainingTotal,
        freeTotalCap: tv.freeTotalCap,
        trialDaysRemaining: tv.trialDaysRemaining,
        trialDaysTotal: tv.trialDaysTotal,
        reason: tv.reason,
      };
    }
  }
  return { ...(v as DesignAllowance), trial };
}

export default function DesignAllowanceCard({
  allowance,
  traditional,
  href,
  briefPage = false,
}: {
  allowance: DesignAllowance | null;
  traditional: boolean;
  href: string;
  briefPage?: boolean;
}) {
  const t = (zh: string, en: string) => (traditional ? zh : en);
  const pricing = getStudioPricing(traditional ? 'zh-TW' : 'en');

  if (allowance?.unlimitedTest === true) {
    return (
      <section
        aria-label={t('測試帳號', 'Test account')}
        style={{
          border: '1px solid rgba(34, 60, 50, 0.25)',
          background: 'rgba(232, 240, 235, 0.55)',
          borderRadius: 12,
          padding: '1.1rem 1.25rem',
          margin: '1rem 0',
        }}
      >
        <strong style={{ color: '#223c32' }}>
          {t('專屬測試帳號：每日出稿次數不限', 'Private test account: unlimited daily designs')}
        </strong>
        <p style={{ margin: '0.4rem 0 0', fontSize: '0.9rem', color: '#4d473f', lineHeight: 1.55 }}>
          {t(
            '每次請等目前稿件完成再提交下一次。正常出圖品質、安全及 API 預算保護仍適用。',
            'Finish one design before starting the next. Quality, security, and API budget protections remain active.',
          )}
        </p>
      </section>
    );
  }

  const trial = allowance?.trial ?? null;
  const trialEnded = trial?.reason === 'trial_expired' || trial?.reason === 'trial_cap_reached';
  const pending = allowance?.freeState === 'reserved';
  const dailyUsed = allowance?.freeState === 'delivered' || trial?.reason === 'daily_limit';
  const exhausted = trialEnded || dailyUsed;

  const headline = trial
    ? trial.reason === 'trial_expired'
      ? t(
          `新會員 ${trial.trialDaysTotal} 天免費試用已結束`,
          `Your ${trial.trialDaysTotal}-day free trial has ended`,
        )
      : trial.reason === 'trial_cap_reached'
        ? t(
            `免費手繪試用額度已用畢（0 / ${trial.freeTotalCap}）`,
            `Free trial sketches used (0 / ${trial.freeTotalCap})`,
          )
        : t(
            `新會員免費試用剩餘：${trial.freeRemainingTotal} / ${trial.freeTotalCap} 份`,
            `Free trial remaining: ${trial.freeRemainingTotal} / ${trial.freeTotalCap} sketches`,
          )
    : t(
        `今日免費設計次數：${allowance?.freeRemaining === 0 ? '0 / 1' : allowance?.freeRemaining === 1 ? '1 / 1' : t('確認中／暫不可用', 'Checking / unavailable')}`,
        `Today’s free sketch: ${allowance?.freeRemaining === 0 ? '0 / 1' : allowance?.freeRemaining === 1 ? '1 / 1' : 'Checking / unavailable'}`,
      );

  const detail = pending
    ? t(
        '已有設計正在處理中，請等待原稿完成，無需再次扣次。',
        'A sketch is currently processing. Wait for it to finish without submitting again.',
      )
    : trial?.reason === 'trial_expired'
      ? t(
          `如需繼續創作，歡迎留意即將開放之手繪加購方案，或直接聯繫工作室啟動 ${pricing.cadPrice} CAD 建模。`,
          `Paid sketch packs are opening soon. You may also contact the studio anytime to begin a ${pricing.cadPrice} CAD.`,
        )
      : trial?.reason === 'trial_cap_reached'
        ? t(
            '您已完成所有免費試用手繪稿，每張既有手稿仍可使用其含帶的免費微調次數或於畫廊下載備份。',
            'You have enjoyed all complimentary trial sketches. Existing sketches remain available in your gallery for download and any remaining free tweaks.',
          )
        : dailyUsed
          ? t(
              '今日免費額度已使用（每日限 1 份，台北時間午夜更新）；既有手稿仍可於工作室繼續免費微調。',
              'Today’s free sketch has been used (1/day, resets at midnight Taipei time). Existing sketches can still use their free refinements.',
            )
          : trial
            ? t(
                `試用期剩餘 ${trial.trialDaysRemaining} 天（每日限 1 份，台北時間午夜更新；每張含 3 次免費微調）。`,
                `${trial.trialDaysRemaining} days left in your trial (1/day, resets at midnight Taipei time; 3 free refinements per sketch).`,
              )
            : t(
                '新會員註冊 7 天內享最多 3 份免費手繪稿（每日 1 份，每張含 3 次免費微調）。',
                'New members enjoy up to 3 free sketches within 7 days (1/day, 3 free refinements each).',
              );

  return (
    <section
      aria-label={t('設計次數餘額', 'Design credits')}
      style={{
        border: exhausted ? '1px solid rgba(140, 61, 45, 0.42)' : '1px solid rgba(120, 110, 96, 0.24)',
        background: exhausted ? '#faf1ee' : 'linear-gradient(180deg, #fffefb 0%, #f7f3eb 100%)',
        borderRadius: 12,
        padding: '1.15rem 1.3rem',
        margin: '1rem 0',
      }}
    >
      <strong style={{ color: exhausted ? '#8c3d2d' : '#223c32', fontSize: '1rem' }}>{headline}</strong>
      <p style={{ margin: '0.45rem 0 0', fontSize: '0.9rem', color: '#4d473f', lineHeight: 1.58 }}>{detail}</p>
      {allowance?.creditedDesigns !== null && allowance?.creditedDesigns !== undefined && (
        <p style={{ margin: '0.45rem 0 0', fontSize: '0.88rem', color: '#554e45' }}>
          {t('已入帳付費次數', 'Paid credits recorded')}：{allowance.creditedDesigns}
          {!allowance.paidUsable && allowance.creditedDesigns > 0
            ? t('（尚未開放使用）', ' (not yet available for use)')
            : ''}
        </p>
      )}
      {exhausted && (
        <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px dashed rgba(120, 110, 96, 0.24)' }}>
          <strong style={{ fontSize: '0.92rem' }}>{t('需要更多手繪稿？', 'Need more sketches?')}</strong>
          <p style={{ margin: '0.25rem 0 0.5rem', fontSize: '0.88rem', color: '#554e45' }}>
            {t(
              `${pricing.packs.map((p) => `${p.count} 次 ${p.price}`).join(' · ')}（以${pricing.currencyLabel}計價）`,
              `${pricing.packs.map((p) => `${p.count} for ${p.price}`).join(' · ')} (billed in ${pricing.currencyLabel})`,
            )}
          </p>
          {allowance?.purchaseAvailable ? (
            briefPage ? (
              <p style={{ margin: 0, fontSize: '0.88rem' }}>{t(`請使用下方受控付款入口（目前測試單一通道）。`, `Use the controlled checkout below (test single-SKU rail).`)}</p>
            ) : (
              <Link href={href} className="btn">
                {t('前往手繪工作室', 'Open Sketch Studio')}
              </Link>
            )
          ) : (
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#6b6358' }}>
              {t('線上加購暫未開放，現階段不會扣款。', 'Online purchases are not open yet; no payment will be taken.')}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
