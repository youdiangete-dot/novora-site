import type { LocalizedDetailCard } from './sketch-guardrails';
import { getStudioPricing } from './pricing';
import { NOVORA_STUDIO_EMAIL } from './i18n';

export type SketchBackupEmailResult = {
  status: 'sent' | 'unconfigured' | 'failed';
  resendMessageId: string | null;
};

const APP_BASE_ORIGIN = 'https://www.novora.design';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return '***';
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  if (local.length <= 2) {
    return `${local.slice(0, 1)}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

function sanitizeIdForFilename(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9_-]+/g, '').slice(0, 40);
  return cleaned || 'sketch';
}

function sanitizeTitleForFilename(title: string | null | undefined): string {
  if (!title) return '';
  return title
    .replace(/[\u0000-\u001F\u007F/\\:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function buildDownloadContentDisposition(sketchId: string, title?: string | null): string {
  const cleanId = sanitizeIdForFilename(sketchId);
  const asciiFallback = `novora-sketch-${cleanId}.png`;
  const cleanTitle = sanitizeTitleForFilename(title);
  const utf8Name = cleanTitle ? `${cleanTitle}-${cleanId}.png` : asciiFallback;
  const encoded = encodeURIComponent(utf8Name)
    .replaceAll("'", '%27')
    .replaceAll('(', '%28')
    .replaceAll(')', '%29')
    .replaceAll('*', '%2A');
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

function formatTaipeiTime(iso?: string): string {
  try {
    const dt = iso ? new Date(iso) : new Date();
    if (Number.isNaN(dt.getTime())) return '';
    return new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt);
  } catch {
    return '';
  }
}

export function buildSketchBackupEmailContent(input: {
  locale: 'en' | 'zh-TW';
  title: string;
  sketchId: string;
  assetId: string;
  createdAt?: string;
  detailNotes?: LocalizedDetailCard | null;
  isRefinement?: boolean;
}): { subject: string; text: string; html: string; attachmentFilename: string } {
  const isTw = input.locale === 'zh-TW';
  const pricing = getStudioPricing(input.locale);
  const cleanId = sanitizeIdForFilename(input.sketchId);
  const attachmentFilename = `novora-sketch-${cleanId}.png`;
  const membershipUrl = isTw
    ? `${APP_BASE_ORIGIN}/zh-TW/membership`
    : `${APP_BASE_ORIGIN}/membership`;
  const studioUrl = isTw
    ? `${APP_BASE_ORIGIN}/zh-TW/studio?sketch=${encodeURIComponent(input.assetId)}`
    : `${APP_BASE_ORIGIN}/studio?sketch=${encodeURIComponent(input.assetId)}`;
  const cadOrderUrl = `${studioUrl}&action=cad`;
  const taipeiStamp = formatTaipeiTime(input.createdAt);
  const versionLabel = input.isRefinement
    ? (isTw ? '微調版本' : 'Refinement')
    : (isTw ? '專屬手繪初稿' : 'Original Concept Sketch');

  const safeTitle = input.title.trim().slice(0, 120) || (isTw ? 'NOVORA 專屬手繪稿' : 'NOVORA Bespoke Sketch');
  const noteItems = Array.isArray(input.detailNotes?.items)
    ? input.detailNotes.items.filter((row) => row && row.label && row.value).slice(0, 10)
    : [];

  const subject = isTw
    ? `【NOVORA】您的專屬珠寶手繪稿備份 — ${safeTitle}`
    : `NOVORA Sketch Backup — ${safeTitle}`;

  const textLines: string[] = isTw
    ? [
        '您好，',
        '',
        '我們已將您在 NOVORA 手繪工作室生成的完整解析度 PNG 手繪稿（含品牌落款）附於本信件中，方便您永久留存與備份。',
        '',
        `作品名稱：${safeTitle}`,
        `手稿編號：${input.sketchId}`,
        `版本類型：${versionLabel}`,
        taipeiStamp ? `建立時間：${taipeiStamp}（台北時間）` : '',
        '',
        ...(noteItems.length > 0
          ? [
              input.detailNotes?.heading || '設計細節摘要',
              ...noteItems.map((row) => `- ${row.label}：${row.value}`),
              '',
            ]
          : []),
        `於會員中心查看所有手繪紀錄：${membershipUrl}`,
        `回到工作室繼續微調：${studioUrl}`,
        `後續繼續下單步驟：`,
        `1. 本信件附件為完整解析度 PNG 手繪稿（含品牌落款），請永久留存。`,
        `2. 滿意此設計後，點擊下方連結啟動第二階段可噴蠟 3D CAD（${pricing.cadPrice}，日後${pricing.cadCreditNote}）：${cadOrderUrl}`,
        `3. 亦可直接回覆本信並附上編號 ${input.sketchId}，由設計師一對一協助您選石與報價：${NOVORA_STUDIO_EMAIL}`,
        '',
        'NOVORA Custom Jewelry Studio',
      ]
    : [
        'Hello,',
        '',
        'Your full-resolution NOVORA concept sketch PNG (with official atelier letterhead) is attached directly to this email for permanent safekeeping.',
        '',
        `Piece Title: ${safeTitle}`,
        `Sketch ID: ${input.sketchId}`,
        `Version: ${versionLabel}`,
        taipeiStamp ? `Created: ${taipeiStamp} (Taipei time)` : '',
        '',
        ...(noteItems.length > 0
          ? [
              input.detailNotes?.heading || 'Design Details',
              ...noteItems.map((row) => `- ${row.label}: ${row.value}`),
              '',
            ]
          : []),
        `View your full sketch gallery: ${membershipUrl}`,
        `Open this sketch in Studio: ${studioUrl}`,
        `Continue your custom order:`,
        `1. Your full-resolution NOVORA-stamped PNG is attached directly for permanent safekeeping.`,
        `2. Ready to craft this piece? Continue to Stage 2 castable 3D CAD (${pricing.cadPrice}, ${pricing.cadCreditNote}): ${cadOrderUrl}`,
        `3. Or reply directly to this email with Sketch ID ${input.sketchId} to work 1-on-1 with our studio at ${NOVORA_STUDIO_EMAIL}.`,
        '',
        'NOVORA Custom Jewelry Studio',
      ];

  const htmlRows = noteItems
    .map(
      (row) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#645d53;font-size:13px;vertical-align:top;white-space:nowrap;">${escapeHtml(row.label)}</td><td style="padding:6px 0;color:#2c2822;font-size:13px;vertical-align:top;">${escapeHtml(row.value)}</td></tr>`,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="${isTw ? 'zh-Hant' : 'en'}">
<body style="margin:0;padding:24px;background-color:#faf9f7;color:#2c2822;font-family:Georgia,'Noto Serif TC','Microsoft JhengHei',serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#fffefb;border:1px solid #e4ded5;border-radius:12px;">
    <tr>
      <td style="padding:28px 32px 20px;border-bottom:1px solid #ebe5db;">
        <div style="font-size:12px;letter-spacing:0.22em;color:#645d53;">NOVORA</div>
        <h1 style="margin:10px 0 0;font-size:21px;font-weight:500;color:#223c32;line-height:1.4;">${escapeHtml(safeTitle)}</h1>
        <p style="margin:8px 0 0;font-size:13px;color:#645d53;">${escapeHtml(
          isTw
            ? '您的專屬珠寶手繪稿 PNG 原圖已隨信附上，建議保留此信件作為設計存檔。'
            : 'Your full-resolution NOVORA concept sketch PNG is attached below for permanent safekeeping.',
        )}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 32px;">
        <table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="padding:5px 12px 5px 0;color:#645d53;font-size:13px;white-space:nowrap;">${isTw ? '手稿編號' : 'Sketch ID'}</td>
            <td style="padding:5px 0;color:#2c2822;font-size:13px;font-family:monospace;">${escapeHtml(input.sketchId)}</td>
          </tr>
          <tr>
            <td style="padding:5px 12px 5px 0;color:#645d53;font-size:13px;white-space:nowrap;">${isTw ? '版本類型' : 'Version'}</td>
            <td style="padding:5px 0;color:#2c2822;font-size:13px;">${escapeHtml(versionLabel)}</td>
          </tr>
          ${
            taipeiStamp
              ? `<tr><td style="padding:5px 12px 5px 0;color:#645d53;font-size:13px;white-space:nowrap;">${isTw ? '建立時間' : 'Created'}</td><td style="padding:5px 0;color:#2c2822;font-size:13px;">${escapeHtml(taipeiStamp)}${isTw ? '（台北時間）' : ' (Taipei time)'}</td></tr>`
              : ''
          }
        </table>
        ${
          htmlRows
            ? `<div style="margin-top:18px;padding-top:14px;border-top:1px dashed #dfd7cb;">
                <div style="font-size:12px;letter-spacing:0.08em;color:#645d53;margin-bottom:6px;font-weight:600;">${escapeHtml(
                  input.detailNotes?.heading || (isTw ? '設計細節摘要' : 'Design Details'),
                )}</div>
                <table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">${htmlRows}</table>
              </div>`
            : ''
        }
        <div style="margin-top:20px;padding:14px 16px;background-color:#f6f2ea;border-radius:8px;font-size:13px;color:#3d372f;line-height:1.65;">
          <strong style="color:#223c32;display:block;margin-bottom:4px;">${isTw ? '後續繼續下單步驟' : 'Continue Your Custom Order'}</strong>
          ${isTw
            ? `1. 本信附件為完整解析度 PNG 手繪稿（含品牌落款），方便隨時留存與分享。<br/>2. 隨時點擊下方按鈕重開此手稿，繼續免費微調或啟動可噴蠟 3D CAD（${pricing.cadPrice}，${pricing.cadCreditNote}）。<br/>3. 亦可直接回覆此信並附上編號 <code>${escapeHtml(input.sketchId)}</code>，由工作室為您對接選石與報價。`
            : `1. Your full-resolution NOVORA-stamped PNG is attached directly for safekeeping.<br/>2. Click below anytime to reopen this exact sketch for free refinements or Stage 2 castable 3D CAD (${pricing.cadPrice}, ${pricing.cadCreditNote}).<br/>3. Or reply directly to this email with Sketch ID <code>${escapeHtml(input.sketchId)}</code> for 1-on-1 stone selection and quoting.`}
        </div>
        <div style="margin-top:22px;">
          <a href="${escapeHtml(cadOrderUrl)}" style="display:inline-block;padding:11px 20px;background-color:#223c32;color:#faf9f7;text-decoration:none;border-radius:8px;font-size:14px;margin-right:10px;">${isTw ? '繼續微調或啟動 CAD 下單' : 'Continue to CAD &amp; Order'}</a>
          <a href="${escapeHtml(membershipUrl)}" style="display:inline-block;padding:10px 18px;border:1px solid #cfc7ba;color:#2c2822;text-decoration:none;border-radius:8px;font-size:14px;">${isTw ? '前往會員中心畫廊' : 'Open Member Gallery'}</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 32px 24px;border-top:1px solid #ebe5db;font-size:12px;color:#645d53;line-height:1.6;">
        ${isTw ? '本信件附上之附件為：' : 'Attachment: '}<code>${escapeHtml(attachmentFilename)}</code><br/>
        ${isTw ? '如需討論 CAD 建模、選石或工藝細節，請聯絡：' : 'For CAD modeling, stone selection, or craft questions: '}
        <a href="mailto:${escapeHtml(NOVORA_STUDIO_EMAIL)}" style="color:#223c32;">${escapeHtml(NOVORA_STUDIO_EMAIL)}</a>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    text: textLines.filter((line) => line !== '' || true).join('\n'),
    html,
    attachmentFilename,
  };
}

export async function sendStudioSketchBackupEmail(input: {
  toEmail: string;
  locale: 'en' | 'zh-TW';
  title: string;
  sketchId: string;
  assetId: string;
  createdAt?: string;
  detailNotes?: LocalizedDetailCard | null;
  isRefinement?: boolean;
  pngBytes: Buffer;
  timeoutMs?: number;
}): Promise<SketchBackupEmailResult> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.NOVORA_EMAIL_FROM?.trim();
  const replyTo = process.env.NOVORA_EMAIL_REPLY_TO?.trim() || NOVORA_STUDIO_EMAIL;

  if (!resendKey || !emailFrom || !input.toEmail.trim()) {
    console.warn('[studio-backup-email] unconfigured', { sketchId: input.sketchId });
    return { status: 'unconfigured', resendMessageId: null };
  }

  let payloadBytes = input.pngBytes;
  if (payloadBytes.length > 6 * 1024 * 1024) {
    try {
      const sharp = (await import('sharp')).default;
      const compressed = await sharp(payloadBytes).png({ compressionLevel: 9, palette: false }).toBuffer();
      if (compressed.length > 0 && compressed.length < payloadBytes.length) {
        payloadBytes = compressed;
      }
    } catch {
      // Keep original buffer if compression is unavailable.
    }
  }

  const content = buildSketchBackupEmailContent({
    locale: input.locale,
    title: input.title,
    sketchId: input.sketchId,
    assetId: input.assetId,
    createdAt: input.createdAt,
    detailNotes: input.detailNotes,
    isRefinement: input.isRefinement,
  });

  const bodyJson = JSON.stringify({
    from: emailFrom,
    to: [input.toEmail.trim()],
    reply_to: replyTo,
    subject: content.subject,
    text: content.text,
    html: content.html,
    attachments: [
      {
        filename: content.attachmentFilename,
        content: payloadBytes.toString('base64'),
      },
    ],
  });

  const timeoutMs = input.timeoutMs ?? 25_000;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: bodyJson,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) {
        const json = (await res.json()) as { id?: unknown };
        const resendMessageId = typeof json.id === 'string' ? json.id : null;
        console.info('[studio-backup-email] sent', { sketchId: input.sketchId, bytes: payloadBytes.length, attempt });
        return { status: 'sent', resendMessageId };
      }
      const errSnippet = await res.text().catch(() => '');
      console.warn('[studio-backup-email] failed', {
        status: res.status,
        sketchId: input.sketchId,
        attempt,
        detail: errSnippet.slice(0, 180),
      });
      if (attempt === 0 && (res.status === 429 || res.status >= 500)) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        continue;
      }
      return { status: 'failed', resendMessageId: null };
    } catch (err) {
      console.warn('[studio-backup-email] failed', {
        status: 'network_error',
        sketchId: input.sketchId,
        attempt,
        detail: err instanceof Error ? err.message.slice(0, 180) : 'unknown',
      });
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        continue;
      }
      return { status: 'failed', resendMessageId: null };
    }
  }
  return { status: 'failed', resendMessageId: null };
}
