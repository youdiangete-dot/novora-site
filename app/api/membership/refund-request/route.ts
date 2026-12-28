import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClientOrNull } from '../../../../lib/server/supabase';
import { buildStudioMailtoUrl, NOVORA_STUDIO_EMAIL } from '../../../../lib/studio/i18n';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../../lib/studio/rate-limit';
import { readStudioMember, recordStudioInquiry } from '../../../../lib/studio/server-store';

export const runtime = 'nodejs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_KINDS = new Set(['studio_pack', 'cad_order', 'legacy_credit']);

type OwnedOrderSnapshot = {
  ref: string;
  title: string;
  currency: string;
  amountMinor: number;
  status: string;
  providerTxId: string | null;
  unitsInfo: string | null;
};

async function sendRefundEmail(payload: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<{ status: 'sent' | 'failed' | 'unconfigured'; resendMessageId: string | null }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.NOVORA_EMAIL_FROM?.trim();
  if (!resendKey || !emailFrom || !payload.to.trim()) {
    return { status: 'unconfigured', resendMessageId: null };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [payload.to.trim()],
        reply_to: payload.replyTo || process.env.NOVORA_EMAIL_REPLY_TO?.trim() || NOVORA_STUDIO_EMAIL,
        subject: payload.subject,
        text: payload.text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { status: 'failed', resendMessageId: null };
    const json = (await res.json()) as { id?: unknown };
    return { status: 'sent', resendMessageId: typeof json.id === 'string' ? json.id : null };
  } catch {
    return { status: 'failed', resendMessageId: null };
  }
}

function formatMoney(currency: string, amountMinor: number): string {
  if (currency === 'TWD') {
    return `NT$${Math.round(amountMinor / 100).toLocaleString('en-US')}`;
  }
  if (currency === 'USD') {
    return `US$${(amountMinor / 100).toFixed(2)}`;
  }
  return `${currency} ${(amountMinor / 100).toFixed(2)}`;
}

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'membership-refund-request',
    keyPrefix: 'novora:refund-request',
    limit: 5,
    windowSeconds: 600,
  });
  if (limited) return limited;

  const member = await readStudioMember(request);
  if (!member) {
    return NextResponse.json(
      { error: 'Please sign in first.', code: 'AUTH_REQUIRED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  let body: {
    orderKind?: string;
    orderRef?: string;
    orderId?: string;
    reason?: string;
    locale?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const locale: 'en' | 'zh-TW' = body.locale === 'en' ? 'en' : 'zh-TW';
  const orderKind = typeof body.orderKind === 'string' ? body.orderKind.trim() : '';
  const orderRef = typeof body.orderRef === 'string' ? body.orderRef.trim().slice(0, 80) : '';
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 600) : '';

  if (!ALLOWED_KINDS.has(orderKind) || !orderRef || reason.length < 2) {
    return NextResponse.json(
      {
        error:
          locale === 'zh-TW'
            ? '請選擇有效的訂單並簡短填寫退款原因。'
            : 'Please select a valid order and provide a short refund reason.',
      },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const db = createSupabaseAdminClientOrNull();
  if (!db) {
    return NextResponse.json(
      { error: 'Order database unavailable right now.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  let snapshot: OwnedOrderSnapshot | null = null;

  if (orderKind === 'studio_pack') {
    const query = db
      .from('novora_studio_pack_orders')
      .select('order_id, merchant_order_ref, sku, currency, amount_minor, units_granted, units_used, units_reserved, status, provider_transaction_id')
      .eq('member_id', member.id);
    const { data } = orderId && UUID_PATTERN.test(orderId)
      ? await query.eq('order_id', orderId).maybeSingle()
      : await query.eq('merchant_order_ref', orderRef).maybeSingle();
    if (data) {
      const granted = Number(data.units_granted ?? 0);
      const used = Number(data.units_used ?? 0);
      const reserved = Number(data.units_reserved ?? 0);
      snapshot = {
        ref: String(data.merchant_order_ref || data.order_id),
        title: `手繪加購包 (${String(data.sku ?? granted)})`,
        currency: String(data.currency ?? 'TWD'),
        amountMinor: Number(data.amount_minor ?? 0),
        status: String(data.status ?? 'unknown'),
        providerTxId: typeof data.provider_transaction_id === 'string' ? data.provider_transaction_id : null,
        unitsInfo: `${granted} 次總額 / 已用 ${used} / 保留 ${reserved}`,
      };
    }
  } else if (orderKind === 'cad_order') {
    const { data } = await db
      .from('novora_cad_orders')
      .select('order_id, order_ref, title, currency, cad_amount_minor, status, provider_transaction_id, member_id, client_email')
      .eq(orderId && UUID_PATTERN.test(orderId) ? 'order_id' : 'order_ref', orderId && UUID_PATTERN.test(orderId) ? orderId : orderRef)
      .maybeSingle();
    if (
      data &&
      (data.member_id === member.id ||
        (data.member_id === null && String(data.client_email ?? '').toLowerCase() === member.email.toLowerCase()))
    ) {
      snapshot = {
        ref: String(data.order_ref),
        title: `3D CAD 工單 — ${String(data.title ?? '')}`,
        currency: String(data.currency ?? 'TWD'),
        amountMinor: Number(data.cad_amount_minor ?? 0),
        status: String(data.status ?? 'unknown'),
        providerTxId: typeof data.provider_transaction_id === 'string' ? data.provider_transaction_id : null,
        unitsInfo: null,
      };
    }
  } else if (orderKind === 'legacy_credit' && UUID_PATTERN.test(orderId || orderRef)) {
    const targetId = orderId || orderRef;
    const { data } = await db
      .from('novora_credit_order')
      .select('id, sku, currency, amount_minor')
      .eq('id', targetId)
      .eq('member_id', member.id)
      .maybeSingle();
    if (data) {
      snapshot = {
        ref: String(data.id),
        title: `設計次數訂單 (${String(data.sku ?? 'credit')})`,
        currency: String(data.currency ?? 'TWD'),
        amountMinor: Number(data.amount_minor ?? 0),
        status: 'legacy',
        providerTxId: null,
        unitsInfo: null,
      };
    }
  }

  if (!snapshot) {
    return NextResponse.json(
      { error: locale === 'zh-TW' ? '找不到此筆屬於您的訂單。' : 'Order not found for your account.' },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const amountText = formatMoney(snapshot.currency, snapshot.amountMinor);
  const studioInbox = process.env.NOVORA_ADMIN_NOTIFICATION_EMAIL?.trim() || NOVORA_STUDIO_EMAIL;
  const fullMessage = [
    `申請類型：退款申請／交易協助`,
    `訂單編號：${snapshot.ref}`,
    `品項：${snapshot.title}`,
    `訂單金額：${amountText} (${snapshot.currency})`,
    `目前狀態：${snapshot.status}`,
    snapshot.providerTxId ? `金流交易序號：${snapshot.providerTxId}` : null,
    snapshot.unitsInfo ? `額度狀態：${snapshot.unitsInfo}` : null,
    `申請人信箱：${member.email}`,
    '',
    `退款／協助原因：`,
    reason,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const studioSubject = `【退款申請】${snapshot.ref} — ${amountText} (${member.email})`;
  const clientSubject =
    locale === 'zh-TW'
      ? `【NOVORA】已收到您的退款申請（${snapshot.ref}）`
      : `NOVORA Refund Request Received (${snapshot.ref})`;
  const clientText =
    locale === 'zh-TW'
      ? [
          '您好，',
          '',
          `我們已收到您針對訂單 ${snapshot.ref}（${amountText}）的退款／交易協助申請。`,
          `原因說明：${reason}`,
          '',
          '工作室將於 1–2 個工作天內完成核對並以電子郵件回覆；核准退款後，約需 3–7 個工作天退回原刷卡帳戶。',
          `如需補充資訊，請直接回覆本信至 ${NOVORA_STUDIO_EMAIL}。`,
        ].join('\n')
      : [
          'Hello,',
          '',
          `We have received your refund/payment support request for order ${snapshot.ref} (${amountText}).`,
          `Reason: ${reason}`,
          '',
          'Our studio will review within 1–2 business days and reply via email. Approved refunds return to your original payment method in 3–7 business days.',
          `To add details, reply directly to ${NOVORA_STUDIO_EMAIL}.`,
        ].join('\n');

  const [studioMail] = await Promise.allSettled([
    sendRefundEmail({ to: studioInbox, subject: studioSubject, text: fullMessage, replyTo: member.email }),
    sendRefundEmail({ to: member.email, subject: clientSubject, text: clientText }),
  ]);
  const studioRes = studioMail.status === 'fulfilled' ? studioMail.value : { status: 'failed' as const, resendMessageId: null };

  const { inquiry } = await recordStudioInquiry({
    memberId: member.id,
    sketchId: null,
    assetId: null,
    title: `退款申請 — ${snapshot.ref}`,
    briefSummary: `${snapshot.title} · ${amountText}`,
    clientName: null,
    clientEmail: member.email,
    message: fullMessage,
    locale,
    studioEmail: studioInbox,
    emailStatus: studioRes.status === 'sent' ? 'sent' : 'local_recorded',
    resendMessageId: studioRes.resendMessageId,
  });

  const mailtoUrl = buildStudioMailtoUrl({
    to: NOVORA_STUDIO_EMAIL,
    locale,
    inquiryRef: inquiry.inquiryId,
    title: `Refund Request ${snapshot.ref}`,
    summary: `${snapshot.title} · ${amountText}`,
    note: fullMessage,
  });

  return NextResponse.json(
    {
      ok: true,
      ticketId: inquiry.inquiryId,
      orderRef: snapshot.ref,
      emailStatus: studioRes.status,
      studioEmail: NOVORA_STUDIO_EMAIL,
      mailtoUrl,
    },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
