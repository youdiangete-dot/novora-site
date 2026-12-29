import { NextRequest, NextResponse } from 'next/server';
import {
  buildJewelerHandoffPackage,
  validateCadPrecheckPayload,
  type CadOriginalSketchContext,
  type CadPrecheckSnapshot,
} from '../../../lib/studio/cad-precheck';
import {
  createOrReuseCadOrder,
  getDefaultCadAmountMinor,
  resubmitRevisedCadOrder,
} from '../../../lib/studio/cad-orders';
import { buildStudioMailtoUrl, NOVORA_STUDIO_EMAIL } from '../../../lib/studio/i18n';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../lib/studio/rate-limit';
import { readStudioAssetBytes, readStudioMember, recordStudioInquiry } from '../../../lib/studio/server-store';

export const runtime = 'nodejs';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'studio-inquiry',
    keyPrefix: 'novora:studio-inquiry',
    limit: 5,
    windowSeconds: 600,
  });
  if (limited) return limited;

  let body: {
    locale?: string;
    clientEmail?: string;
    clientName?: string;
    message?: string;
    sketchId?: string;
    assetId?: string;
    title?: string;
    briefSummary?: string;
    cadSpec?: unknown;
    cadReceipt?: unknown;
    originalSketchContext?: unknown;
    reviseOrderId?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const locale: 'en' | 'zh-TW' = body.locale === 'zh-TW' ? 'zh-TW' : 'en';
  const clientEmail = typeof body.clientEmail === 'string' ? body.clientEmail.trim().toLowerCase() : '';
  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

  let validatedCad: { spec: CadPrecheckSnapshot; receipt: string } | null = null;
  if (body.cadSpec !== undefined || body.cadReceipt !== undefined) {
    const cadCheck = validateCadPrecheckPayload({
      cadSpec: body.cadSpec,
      cadReceipt: body.cadReceipt,
    });
    if (cadCheck.ok === false) {
      return NextResponse.json(
        { error: cadCheck.error, code: 'INVALID_CAD_SPEC' },
        { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    if (body.locale !== undefined && body.locale !== cadCheck.spec.locale) {
      return NextResponse.json(
        { error: 'Locale mismatch between inquiry request and CAD specification.', code: 'INVALID_CAD_SPEC' },
        { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    validatedCad = { spec: cadCheck.spec, receipt: cadCheck.receipt };
  }

  if (!EMAIL_PATTERN.test(clientEmail) || (!validatedCad && rawMessage.length < 3)) {
    return NextResponse.json(
      { error: 'Please provide a valid email address and message (at least 3 characters).' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const member = await readStudioMember(request);
  const title = typeof body.title === 'string' && body.title.trim()
    ? body.title.trim().slice(0, 120)
    : validatedCad
      ? (locale === 'zh-TW' ? `3D CAD 規格確認 — ${validatedCad.receipt}` : `3D CAD Spec — ${validatedCad.receipt}`)
      : (locale === 'zh-TW' ? '手繪概念稿諮詢' : 'Concept Sketch Inquiry');
  const sketchId = typeof body.sketchId === 'string' ? body.sketchId.trim().slice(0, 64) : null;
  const assetId = typeof body.assetId === 'string' && UUID_PATTERN.test(body.assetId) ? body.assetId : null;
  const reviseOrderId = typeof body.reviseOrderId === 'string' && UUID_PATTERN.test(body.reviseOrderId.trim())
    ? body.reviseOrderId.trim()
    : null;
  const clientName = typeof body.clientName === 'string' && body.clientName.trim() ? body.clientName.trim().slice(0, 80) : null;

  let originalSketchContext: CadOriginalSketchContext | null = null;
  if (body.originalSketchContext && typeof body.originalSketchContext === 'object' && !Array.isArray(body.originalSketchContext)) {
    const rawCtx = body.originalSketchContext as Record<string, unknown>;
    originalSketchContext = {
      storySummary: typeof rawCtx.storySummary === 'string' ? rawCtx.storySummary.trim().slice(0, 600) : null,
      visualElements: typeof rawCtx.visualElements === 'string' ? rawCtx.visualElements.trim().slice(0, 600) : null,
      detailNotesSummary: typeof rawCtx.detailNotesSummary === 'string' ? rawCtx.detailNotesSummary.trim().slice(0, 800) : null,
      conversationText: typeof rawCtx.conversationText === 'string' ? rawCtx.conversationText.trim().slice(0, 1600) : null,
    };
  }

  const cadFormatted = validatedCad
    ? buildJewelerHandoffPackage({
        snapshot: validatedCad.spec,
        receipt: validatedCad.receipt,
        locale,
        sketchId,
        assetId,
        sketchTitle: title,
        originalSketchContext,
      })
    : null;
  const message = cadFormatted
    ? (rawMessage.includes(validatedCad!.receipt)
        ? rawMessage
        : [rawMessage, cadFormatted.handoffText].filter(Boolean).join('\n\n')
      ).slice(0, 6000)
    : rawMessage.slice(0, 2000);

  const briefSummary = typeof body.briefSummary === 'string' && body.briefSummary.trim()
    ? body.briefSummary.trim().slice(0, 600)
    : (cadFormatted ? cadFormatted.briefSummaryLine : null);

  // Persist inquiry & CAD order FIRST for CAD submissions so studio emails carry the real CADORD ref
  // and any DB failure fails loudly instead of silently dropping the customer's order.
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.NOVORA_EMAIL_FROM?.trim();
  const studioInbox = process.env.NOVORA_ADMIN_NOTIFICATION_EMAIL?.trim() || NOVORA_STUDIO_EMAIL;
  const emailReplyTo = process.env.NOVORA_EMAIL_REPLY_TO?.trim();

  let emailStatus: 'sent' | 'local_recorded' = 'local_recorded';
  let resendMessageId: string | null = null;
  let emailAttachment: { filename: string; content: string } | null = null;
  let cadOrderSummary: { orderId: string; orderRef: string; status: string; revised?: boolean } | null = null;

  const { inquiry, persisted } = await recordStudioInquiry({
    memberId: member?.id ?? null,
    sketchId,
    assetId,
    title,
    briefSummary,
    clientName,
    clientEmail,
    message,
    locale,
    studioEmail: studioInbox,
    emailStatus,
    resendMessageId,
  });

  const mailtoUrl = buildStudioMailtoUrl({
    to: NOVORA_STUDIO_EMAIL,
    locale,
    inquiryRef: inquiry.inquiryId,
    sketchId: sketchId ?? undefined,
    title,
    summary: briefSummary ?? undefined,
    note: message,
  });

  if (validatedCad && !persisted) {
    return NextResponse.json(
      {
        error: locale === 'zh-TW'
          ? `目前暫時無法將諮詢寫入工作室系統或寄出通知，請直接點擊「開啟郵件程式寄信」寄至 ${NOVORA_STUDIO_EMAIL}。`
          : `We could not save your inquiry or deliver the studio notification right now. Please email us directly at ${NOVORA_STUDIO_EMAIL}.`,
        code: 'INQUIRY_UNAVAILABLE',
        studioEmail: NOVORA_STUDIO_EMAIL,
        mailtoUrl,
        persisted: false,
      },
      { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (validatedCad && persisted && cadFormatted) {
    try {
      if (member && reviseOrderId) {
        const revised = await resubmitRevisedCadOrder({
          orderId: reviseOrderId,
          memberId: member.id,
          memberEmail: member.email,
          inquiryId: inquiry.inquiryId,
          cadReceipt: validatedCad.receipt,
          title,
          cadSpec: validatedCad.spec,
          handoffText: cadFormatted.handoffText,
        });
        if (revised) {
          cadOrderSummary = {
            orderId: revised.order.orderId,
            orderRef: revised.order.orderRef,
            status: revised.order.status,
            revised: true,
          };
        }
      }
      if (!cadOrderSummary) {
        const currency: 'TWD' | 'USD' = validatedCad.spec.currency;
        const created = await createOrReuseCadOrder({
          inquiryId: inquiry.inquiryId,
          cadReceipt: validatedCad.receipt,
          memberId: member?.id ?? null,
          clientEmail,
          clientName,
          sketchId,
          assetId,
          title,
          locale,
          currency,
          cadAmountMinor: getDefaultCadAmountMinor(currency),
          cadSpec: validatedCad.spec,
          handoffText: cadFormatted.handoffText,
        });
        if (created.order) {
          cadOrderSummary = {
            orderId: created.order.orderId,
            orderRef: created.order.orderRef,
            status: created.order.status,
          };
        } else if (!created.schemaPending) {
          return NextResponse.json(
            {
              error: locale === 'zh-TW'
                ? '目前暫時無法建立您的 CAD 工單，請稍後重試以免漏單。'
                : 'Unable to create your CAD order record right now. Please retry shortly.',
              code: 'CAD_ORDER_UNAVAILABLE',
              studioEmail: NOVORA_STUDIO_EMAIL,
              mailtoUrl,
            },
            { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
          );
        }
      }
    } catch (err) {
      console.error('[novora] createOrReuseCadOrder failed:', err instanceof Error ? err.message : err);
      return NextResponse.json(
        {
          error: locale === 'zh-TW'
            ? '目前暫時無法建立您的 CAD 工單，請稍後重試以免漏單。'
            : 'Unable to create your CAD order record right now. Please retry shortly.',
          code: 'CAD_ORDER_UNAVAILABLE',
          studioEmail: NOVORA_STUDIO_EMAIL,
          mailtoUrl,
        },
        { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
  }

  if (resendKey && emailFrom && studioInbox) {
    // Strictly ownership-verified: never attach an asset unless it belongs to the authenticated member.
    if (assetId && member) {
      try {
        const owned = await readStudioAssetBytes({ assetId, memberId: member.id });
        if (owned && owned.bytes.length > 0 && owned.bytes.length <= 8 * 1024 * 1024) {
          const ext = owned.mimeType === 'image/jpeg' ? 'jpg' : owned.mimeType === 'image/webp' ? 'webp' : 'png';
          const safeRef = (cadOrderSummary?.orderRef ?? validatedCad?.receipt ?? sketchId ?? assetId.slice(0, 8)).replace(/[^A-Za-z0-9_-]+/g, '') || 'sketch';
          emailAttachment = {
            filename: `NOVORA-${safeRef}-sketch.${ext}`,
            content: Buffer.from(owned.bytes).toString('base64'),
          };
        }
      } catch {
        // Storage read failure must not block inquiry delivery or DB persistence.
        emailAttachment = null;
      }
    }
    try {
      const subject = validatedCad
        ? (locale === 'zh-TW'
            ? `NOVORA CAD ${cadOrderSummary?.revised ? '修訂重送' : '規格確認'} [${cadOrderSummary?.orderRef ?? validatedCad.receipt}] — ${title}`
            : `NOVORA CAD ${cadOrderSummary?.revised ? 'Revised Spec' : 'Spec Confirmation'} [${cadOrderSummary?.orderRef ?? validatedCad.receipt}] — ${title}`)
        : (locale === 'zh-TW'
            ? `NOVORA 手繪稿諮詢 — ${title}`
            : `NOVORA Sketch Inquiry — ${title}`);
      const text = [
        cadOrderSummary ? `CAD Order Ref: ${cadOrderSummary.orderRef}${cadOrderSummary.revised ? ' (Revised Resubmission)' : ''}` : null,
        validatedCad ? `CAD Receipt: ${validatedCad.receipt}` : null,
        validatedCad ? `Admin Review & Unlock Payment: https://www.novora.design/admin/cad-orders` : null,
        sketchId ? `Sketch ID: ${sketchId}` : null,
        assetId ? `Asset ID: ${assetId}` : null,
        emailAttachment ? `Attached Sketch File: ${emailAttachment.filename}` : null,
        `Piece Title: ${title}`,
        `Client Email: ${clientEmail}`,
        clientName ? `Client Name: ${clientName}` : null,
        briefSummary ? `Design Summary: ${briefSummary}` : null,
        '',
        'Client Message:',
        message,
      ].filter((line): line is string => line !== null).join('\n');

      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [studioInbox],
          reply_to: clientEmail || emailReplyTo,
          subject,
          text,
          ...(emailAttachment ? { attachments: [emailAttachment] } : {}),
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (resendRes.ok) {
        const resJson = (await resendRes.json()) as { id?: unknown };
        resendMessageId = typeof resJson.id === 'string' ? resJson.id : null;
        emailStatus = 'sent';
      }
    } catch {
      // Keep record safely even if outbound email fails transiently.
    }
  }

  if ((validatedCad && !persisted) || (!persisted && emailStatus !== 'sent')) {
    return NextResponse.json(
      {
        error: locale === 'zh-TW'
          ? `目前暫時無法將諮詢寫入工作室系統或寄出通知，請直接點擊「開啟郵件程式寄信」寄至 ${NOVORA_STUDIO_EMAIL}。`
          : `We could not save your inquiry or deliver the studio notification right now. Please email us directly at ${NOVORA_STUDIO_EMAIL}.`,
        code: 'INQUIRY_UNAVAILABLE',
        studioEmail: NOVORA_STUDIO_EMAIL,
        mailtoUrl,
        persisted: false,
      },
      { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  return NextResponse.json(
    {
      inquiry: { ...inquiry, emailStatus, resendMessageId },
      persisted,
      sketchAttached: Boolean(emailAttachment && emailStatus === 'sent'),
      cadOrder: cadOrderSummary,
      studioEmail: NOVORA_STUDIO_EMAIL,
      mailtoUrl,
    },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
