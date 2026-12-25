import { getStudioPricing } from './pricing';
import type { StudioLocale } from './style-archetypes';

export const NOVORA_STUDIO_EMAIL =
  process.env.NEXT_PUBLIC_NOVORA_STUDIO_EMAIL?.trim() || 'privacy@novora.design';

export function buildStudioMailtoUrl(opts: {
  to?: string;
  locale: StudioLocale;
  title?: string;
  sketchId?: string;
  inquiryRef?: string;
  summary?: string;
  note?: string;
}): string {
  const recipient = opts.to?.trim() || NOVORA_STUDIO_EMAIL;
  const refTag = opts.inquiryRef ? ` [${opts.inquiryRef}]` : opts.sketchId ? ` [${opts.sketchId}]` : '';
  const subject = opts.locale === 'zh-TW'
    ? `NOVORA 手繪稿諮詢${refTag}${opts.title ? ` — ${opts.title}` : ''}`
    : `NOVORA Sketch Inquiry${refTag}${opts.title ? ` — ${opts.title}` : ''}`;
  const lines = opts.locale === 'zh-TW'
    ? [
        'NOVORA 工作室您好：',
        '',
        '這張手繪稿方向大致沒問題，希望直接與工作室確認細節。',
        opts.inquiryRef ? `諮詢編號：${opts.inquiryRef}` : '',
        opts.sketchId ? `手稿編號：${opts.sketchId}` : '',
        opts.title ? `作品名稱：${opts.title}` : '',
        opts.summary ? `設計摘要：${opts.summary}` : '',
        opts.note ? `想確認的內容：\n${opts.note}` : '想確認的內容：',
      ]
    : [
        'Hello NOVORA Studio,',
        '',
        'My concept sketch looks close to what I envision and I would love to discuss next details with your jeweler.',
        opts.inquiryRef ? `Inquiry Ref: ${opts.inquiryRef}` : '',
        opts.sketchId ? `Sketch ID: ${opts.sketchId}` : '',
        opts.title ? `Piece Title: ${opts.title}` : '',
        opts.summary ? `Design Summary: ${opts.summary}` : '',
        opts.note ? `Notes / Questions:\n${opts.note}` : 'Notes / Questions:',
      ];
  const body = lines.filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== '')).join('\n');
  return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export type StudioCopy = {
  stages: [string, string, string, string];
  greeting: string;
  initialChips: string[];
  exploreStylesChip: string;
  uploadIdeaChip: string;
  typeFreelyChip: string;
  styleLibraryLink: string;
  styleLibraryTitle: string;
  styleLibrarySub: string;
  styleGroups: { all: string; classic: string; trend: string; future: string; culture: string };
  customStyleLabel: string;
  customStylePlaceholder: string;
  styleSelectedCount: (n: number) => string;
  styleApplyCta: string;
  styleClearBtn: string;
  ambientLabel: string;
  bespokeLabel: string;
  inspirationLabel: string;
  advisorLabel: string;
  placeholder: string;
  attachPhoto: string;
  removePhoto: string;
  send: string;
  thinking: string;
  generateSketchCta: string;
  generatingSketch: string;
  briefReadyLead: string;
  preflightGuardNote: string;
  qaVerifiedBadge: string;
  qaAutoRepairedBadge: string;
  refineCtaWithFree: (remaining: number) => string;
  refineCtaPaid: string;
  refineFreeHelper: (remaining: number, total: number) => string;
  refinePaidHelper: (total: number) => string;
  refinePlaceholder: string;
  refineSubmit: string;
  versionLabel: (v: number) => string;
  shareCta: string;
  sharingBusy: string;
  shareReadyTitle: string;
  shareCopy: string;
  shareCopied: string;
  shareOpen: string;
  proceedCadCta: string;
  proceedCadSub: string;
  openFormalBriefCta: string;
  cadPrefillMessage: (title: string, sketchId: string) => string;
  schemaPendingHint: string;
  selectedStyleBanner: (label: string) => string;
  contactStudioCta: string;
  contactStudioTitle: string;
  contactStudioSub: string;
  contactEmailLabel: string;
  contactNameLabel: string;
  contactMessagePlaceholder: string;
  contactSendBtn: string;
  contactSending: string;
  contactOpenMailApp: string;
  contactCopyEmail: string;
  contactCopiedEmail: string;
  contactDirectHint: (email: string) => string;
  contactSuccessSent: (ref: string, email: string) => string;
  contactSuccessRecorded: (ref: string, email: string) => string;
  enlargeHint: string;
  close: string;
  guestNote: string;
  signedInFreeReady: string;
  signedInNoFree: string;
  signedInTrialReady: (remaining: number, total: number, daysLeft: number) => string;
  signedInDailyUsed: (remaining: number, total: number) => string;
  signedInTrialCapReached: (total: number) => string;
  signedInTrialExpired: (days: number) => string;
  authPromptTitle: string;
  authPromptBody: string;
  authPromptCta: string;
  quotaPromptTitle: string;
  quotaPromptBody: string;
  trialCapPromptTitle: string;
  trialCapPromptBody: string;
  trialExpiredPromptTitle: string;
  trialExpiredPromptBody: string;
  quotaPromptCta: string;
  resetConversation: string;
  uploadErrorType: string;
  uploadErrorSize: string;
  genericError: string;
  share: {
    brandSub: string;
    hiddenPriceNote: string;
    voteHeading: string;
    nameLabel: string;
    namePlaceholder: string;
    commentLabel: string;
    commentPlaceholder: string;
    verdicts: { love: string; tweak: string; question: string };
    submitVote: string;
    voteSuccess: string;
    votesCount: (n: number) => string;
    viralHeading: string;
    viralBody: string;
    viralCta: string;
    notFoundTitle: string;
    notFoundBody: string;
    backHome: string;
  };
};

const EN_PRICING = getStudioPricing('en');
const TW_PRICING = getStudioPricing('zh-TW');

const EN_STUDIO_COPY: StudioCopy = {
  stages: ['01 Hand Sketch', '02 CAD & Stone', '03 Craft & QC', '04 Delivery'],
  greeting: 'Welcome to the sketchbook. Tell me about the piece you are imagining — or explore our 18 design worlds and write in your own style.',
  initialChips: ['Any jewelry piece — start from a feeling or story', 'Redesign or customize an existing piece'],
  exploreStylesChip: 'No idea yet? Explore 18 styles & custom',
  uploadIdeaChip: 'I have a reference image',
  typeFreelyChip: 'I already have an idea — type freely',
  styleLibraryLink: 'Style Inspirations',
  styleLibraryTitle: 'Explore Design Worlds',
  styleLibrarySub: 'Hover any mood to preview sketches beside you. Pick 1–2 presets, write your own style, or blend them together.',
  styleGroups: {
    all: 'All',
    classic: 'Classic',
    trend: 'Trend & Street',
    future: 'Future',
    culture: 'Faith & Culture',
  },
  customStyleLabel: 'Or write your own style',
  customStylePlaceholder: 'e.g., Steampunk gears, Norse runes, ancient Egyptian, wasteland, balletcore…',
  styleSelectedCount: (n) => `${n}/2 selected`,
  styleApplyCta: 'Guide Me With This Style →',
  styleClearBtn: 'Clear',
  ambientLabel: 'Atelier Mood Reference',
  bespokeLabel: 'Your Bespoke Sketch',
  inspirationLabel: 'Your Inspiration',
  advisorLabel: 'NOVORA Studio',
  placeholder: 'Describe any piece freely — ring, bracelet, necklace, earrings, brooch, custom emblem, or just a mood…',
  attachPhoto: 'Add reference image',
  removePhoto: 'Remove',
  send: 'Continue',
  thinking: 'Turning sketchbook notes…',
  generateSketchCta: 'Draw My Free Sketch',
  generatingSketch: 'Illustrating your hand sketch…',
  briefReadyLead: 'Your story is ready to be drawn by hand.',
  preflightGuardNote: 'Pre-draw structural check active · Front/back geometry, clasp continuity & karat lock',
  qaVerifiedBadge: 'Structural geometry verified',
  qaAutoRepairedBadge: 'Structural geometry verified (auto-corrected)',
  refineCtaWithFree: (remaining) => `Refine Sketch (${remaining} free left)`,
  refineCtaPaid: 'Refine Sketch (1 credit)',
  refineFreeHelper: (remaining, total) => `Each sketch includes ${total} free refinements — ${remaining} remaining for this design.`,
  refinePaidHelper: (total) => `All ${total} free refinements for this sketch have been used. Redrawing again uses 1 sketch credit (with 3 new free refinements).`,
  refinePlaceholder: 'Describe an adjustment (e.g., hidden clasp details, stone size, metal tone)…',
  refineSubmit: 'Redraw Sketch',
  versionLabel: (v) => `Draft v${v}`,
  shareCta: 'Share for Votes (No Price)',
  sharingBusy: 'Creating private link…',
  shareReadyTitle: 'Private voting link ready (prices hidden)',
  shareCopy: 'Copy link',
  shareCopied: 'Copied',
  shareOpen: 'Open page',
  proceedCadCta: 'Ready for 3D CAD & Quote — Notify Studio',
  proceedCadSub: 'Accurate quotation, stone selection & virtual try-on unlock at the CAD stage',
  openFormalBriefCta: 'Carry into Formal Brief Form (/design/brief)',
  cadPrefillMessage: (title, sketchId) => `I am happy with "${title}" (${sketchId}) and would like to proceed to Stage 2: 3D CAD, stone selection, and an accurate quote.`,
  schemaPendingHint: 'Studio database tables are pending migration. No allowance was used.',
  selectedStyleBanner: (label) => `Selected starting style: ${label}`,
  contactStudioCta: 'Sketch Looks Good? Email Studio',
  contactStudioTitle: 'Direct Email to NOVORA Studio',
  contactStudioSub: 'Happy with the overall direction or want a human jeweler to review details before CAD? Send this sketch directly to our studio desk.',
  contactEmailLabel: 'Your email for our reply',
  contactNameLabel: 'Your name (optional)',
  contactMessagePlaceholder: 'e.g., The direction feels right — I would like to confirm the hidden clasp, stone options, and timeline…',
  contactSendBtn: 'Send Note to Studio',
  contactSending: 'Sending…',
  contactOpenMailApp: 'Open Email App',
  contactCopyEmail: 'Copy Studio Email',
  contactCopiedEmail: 'Email Copied',
  contactDirectHint: (email) => `Direct studio inbox: ${email}`,
  contactSuccessSent: (ref, email) => `Sent to ${email} (Ref: ${ref}). Our jeweler will reply shortly.`,
  contactSuccessRecorded: (ref, email) => `Saved to our studio desk (Ref: ${ref}). You can also send directly from your email app to ${email}.`,
  enlargeHint: 'Click sketch to enlarge',
  close: 'Close',
  guestNote: 'New members enjoy up to 3 free sketches within 7 days (1/day, 3 free refinements each). Sign in on Membership when ready.',
  signedInFreeReady: 'Daily free sketch ready · Includes 3 free refinements',
  signedInNoFree: 'Today’s free sketch is used — visit Membership for additional credits',
  signedInTrialReady: (remaining, total, daysLeft) => `New-member trial: ${remaining}/${total} free sketches left (${daysLeft}d left) · Ready today · 3 free refinements each`,
  signedInDailyUsed: (remaining, total) => `Today’s free sketch used (${remaining}/${total} trial left tomorrow) — or visit Membership for credits`,
  signedInTrialCapReached: (total) => `All ${total} new-member free trial sketches used — visit Membership for sketch packs`,
  signedInTrialExpired: (days) => `Your ${days}-day new-member free trial has ended — visit Membership for sketch packs`,
  authPromptTitle: 'Sign in to draw your bespoke sketch',
  authPromptBody: 'NOVORA uses your existing member account to protect your sketches and grant up to 3 free sketches within 7 days (1/day, 3 free refinements each).',
  authPromptCta: 'Go to Member Sign-In →',
  quotaPromptTitle: 'Today’s free sketch is used',
  quotaPromptBody: `You can return tomorrow for your next trial sketch, or visit Membership to view your allowance and pick a one-time sketch pack (${EN_PRICING.packsInline}).`,
  trialCapPromptTitle: 'All 3 free trial sketches used',
  trialCapPromptBody: `Your complimentary new-member trial allowance is complete. Visit Membership to choose a one-time sketch pack (${EN_PRICING.packsInline}, no subscription).`,
  trialExpiredPromptTitle: 'Your 7-day free trial has ended',
  trialExpiredPromptBody: `Your new-member 7-day trial window has closed. Visit Membership to choose a one-time sketch pack (${EN_PRICING.packsInline}, no subscription).`,
  quotaPromptCta: 'Open Membership →',
  resetConversation: 'Start fresh',
  uploadErrorType: 'Please attach a PNG, JPEG, or WebP image.',
  uploadErrorSize: 'Reference image must be 4 MB or smaller.',
  genericError: 'We could not complete that step right now. Please try again.',
  share: {
    brandSub: 'Private Design Poll · Prices Hidden',
    hiddenPriceNote: 'Surprise privacy mode — pricing is completely hidden from voters.',
    voteHeading: 'What do you think of this sketch?',
    nameLabel: 'Your name',
    namePlaceholder: 'e.g., Claire',
    commentLabel: 'Optional note',
    commentPlaceholder: 'Share what you love or one subtle tweak…',
    verdicts: { love: 'Love it', tweak: 'Small tweak', question: 'Have a thought' },
    submitVote: 'Leave Feedback',
    voteSuccess: 'Thank you — your feedback has been recorded for the designer.',
    votesCount: (n) => `${n} ${n === 1 ? 'vote' : 'votes'}`,
    viralHeading: 'Imagining a piece of your own?',
    viralBody: 'Begin a quiet conversation with the NOVORA sketchbook and create your own bespoke hand sketch.',
    viralCta: 'Create Your Free Sketch',
    notFoundTitle: 'This design share was not found',
    notFoundBody: 'The link may have expired or been entered incorrectly. Return to NOVORA to begin a fresh bespoke sketch.',
    backHome: 'Visit NOVORA Studio',
  },
};

const ZH_TW_STUDIO_COPY: StudioCopy = {
  stages: ['01 免費手繪', '02 CAD 與選石', '03 製作與 QC', '04 驗貨發貨'],
  greeting: '歡迎翻開工作室手稿簿。跟我聊聊您腦海裡的那件飾品；如果還沒有特別靈感，也能瀏覽 18 種設計風格，或寫下您自己想要的風格。',
  initialChips: ['不限品類，從故事或氣氛開始聊', '改造現有珠寶，或延伸現有想法'],
  exploreStylesChip: '還沒有靈感？瀏覽 18 種風格或自訂風格',
  uploadIdeaChip: '我有參考圖，想以圖發想',
  typeFreelyChip: '心裡已有想法，直接輸入',
  styleLibraryLink: '風格靈感庫',
  styleLibraryTitle: '探索設計風格靈感',
  styleLibrarySub: '滑過即可在右側即時預覽相應手稿氣質；可任選 1–2 種預設風格，也可寫下您自己的風格自由混搭。',
  styleGroups: {
    all: '全部風格',
    classic: '經典日常',
    trend: '潮流流行',
    future: '先鋒未來',
    culture: '信仰與文化',
  },
  customStyleLabel: '或者寫下您自己想要的風格',
  customStylePlaceholder: '例如：蒸氣龐克齒輪、北歐盧恩符文、古埃及圖騰、廢土風、芭蕾甜酷…',
  styleSelectedCount: (n) => `已選 ${n}/2 種風格`,
  styleApplyCta: '以此風格引導構思 →',
  styleClearBtn: '清除',
  ambientLabel: '畫室靈感參考',
  bespokeLabel: '您的專屬手繪稿',
  inspirationLabel: '您上傳的參考圖',
  advisorLabel: 'NOVORA 工作室',
  placeholder: '自由描述任何想訂製的作品——戒指、手鍊、項鍊、耳飾、胸針、圖騰或一段感覺…',
  attachPhoto: '附上參考圖',
  removePhoto: '移除',
  send: '繼續',
  thinking: '正在整理手稿筆記…',
  generateSketchCta: '繪製我的免費手繪稿',
  generatingSketch: '正在親手繪製專屬手稿…',
  briefReadyLead: '您的設計元素已齊備，隨時可以開始繪製專屬手稿。',
  preflightGuardNote: '出圖前結構邏輯預檢已啟用 · 雙面正反解剖、扣頭連貫性與成色鎖定',
  qaVerifiedBadge: '結構邏輯已通過校驗',
  qaAutoRepairedBadge: '結構邏輯已自動修正並通過校驗',
  refineCtaWithFree: (remaining) => `微調手稿（剩 ${remaining} 次免費）`,
  refineCtaPaid: '微調手稿（需 1 次額度）',
  refineFreeHelper: (remaining, total) => `每張手繪皆含 ${total} 次免費微調，此設計尚餘 ${remaining} 次。`,
  refinePaidHelper: (total) => `此手稿的 ${total} 次免費微調已用畢；繼續重繪將消耗 1 張手繪額度（並重新享有 3 次免費微調）。`,
  refinePlaceholder: '輸入想調整的細節（例如：扣頭結構、寶石大小、金屬色調）…',
  refineSubmit: '重新繪製',
  versionLabel: (v) => `第 ${v} 版`,
  shareCta: '分享投票（隱藏價格）',
  sharingBusy: '正在建立私密連結…',
  shareReadyTitle: '私密投票連結已建立（價格已隱藏）',
  shareCopy: '複製連結',
  shareCopied: '已複製',
  shareOpen: '開啟頁面',
  proceedCadCta: '進入 3D CAD 與報價 — 通知工作室',
  proceedCadSub: '精準報價、選石搭配與虛擬試戴將於 CAD 階段確認後解鎖',
  openFormalBriefCta: '帶入正式需求表單（/design/brief）',
  cadPrefillMessage: (title, sketchId) => `我對「${title}」（${sketchId}）手繪方向很滿意，希望能進入第 2 階段：3D CAD 建模、選石搭配與精準報價。`,
  schemaPendingHint: '手繪工作室資料表尚未初始化，本次未消耗額度。',
  selectedStyleBanner: (label) => `已帶入起始風格：${label}`,
  contactStudioCta: '手稿大致滿意？寫信聯絡工作室',
  contactStudioTitle: '直接寫信聯絡 NOVORA 工作室',
  contactStudioSub: '手稿方向大致沒問題，或想在進入 CAD 前先由珠寶師確認扣頭、寶石或刻字細節？直接附上這張手稿與工作室聯絡。',
  contactEmailLabel: '您的回覆電子信箱',
  contactNameLabel: '您的稱呼（選填）',
  contactMessagePlaceholder: '例如：手稿方向大致沒問題，想先向工作室確認隱藏扣頭做法、配石選擇或製作週期…',
  contactSendBtn: '送出給工作室',
  contactSending: '傳送中…',
  contactOpenMailApp: '開啟郵件程式寄信',
  contactCopyEmail: '複製工作室信箱',
  contactCopiedEmail: '已複製信箱',
  contactDirectHint: (email) => `工作室直達信箱：${email}`,
  contactSuccessSent: (ref, email) => `已寄出至 ${email}（編號：${ref}），珠寶顧問將盡快回覆您的信箱。`,
  contactSuccessRecorded: (ref, email) => `已為您登記至工作室收件匣（編號：${ref}）；您也可點擊下方按鈕直接用郵件程式寄至 ${email}。`,
  enlargeHint: '點擊手稿放大細看',
  close: '關閉',
  guestNote: '新會員註冊 7 天內享最多 3 份免費手繪（每日 1 份，每張含 3 次免費微調），準備繪製時登入即可領取。',
  signedInFreeReady: '今日免費手繪額度可用 · 每張含 3 次免費微調',
  signedInNoFree: '今日免費額度已使用，可前往會員頁查看額度或加購',
  signedInTrialReady: (remaining, total, daysLeft) => `新會員試用尚餘 ${remaining}/${total} 份（剩 ${daysLeft} 天）· 今日可用 · 每張含 3 次免費微調`,
  signedInDailyUsed: (remaining, total) => `今日免費額度已使用（試用尚餘 ${remaining}/${total} 份，明日恢復），或前往會員中心加購`,
  signedInTrialCapReached: (total) => `新會員 ${total} 份免費試用額度已用畢，歡迎前往會員中心選購設計套餐`,
  signedInTrialExpired: (days) => `新會員 ${days} 天免費試用期已結束，歡迎前往會員中心選購設計套餐`,
  authPromptTitle: '請先登入會員再繪製專屬手稿',
  authPromptBody: 'NOVORA 使用您原有的會員帳號保護您的手稿；新會員註冊 7 天內可享最多 3 份免費手繪（每日 1 份，每張含 3 次免費微調）。',
  authPromptCta: '前往會員登入 →',
  quotaPromptTitle: '今日免費額度已用畢',
  quotaPromptBody: `您可於明日繼續使用剩餘的試用額度，或前往會員中心選購單次設計套餐（${TW_PRICING.packsInline}，無自動續約）。`,
  trialCapPromptTitle: '新會員 3 份免費試用已用畢',
  trialCapPromptBody: `您已完成全部 3 份新會員免費試用手繪；歡迎前往會員中心選購單次設計套餐（${TW_PRICING.packsInline}，無自動續約）。`,
  trialExpiredPromptTitle: '新會員 7 天免費試用期已結束',
  trialExpiredPromptBody: `您的 7 天新會員試用期已屆滿；歡迎前往會員中心選購單次設計套餐（${TW_PRICING.packsInline}，無自動續約）。`,
  quotaPromptCta: '前往會員中心 →',
  resetConversation: '重新開始',
  uploadErrorType: '請上傳 PNG、JPEG 或 WebP 格式的圖片。',
  uploadErrorSize: '參考圖大小請勿超過 4 MB。',
  genericError: '暫時無法完成這一步驟，請稍後再試。',
  share: {
    brandSub: '私密設計投票 · 價格已隱藏',
    hiddenPriceNote: '已開啟驚喜隱私模式，投票頁面不會顯示任何價格。',
    voteHeading: '您覺得這張手繪設計稿如何？',
    nameLabel: '您的稱呼',
    namePlaceholder: '例如：Claire',
    commentLabel: '留下一句想法（選填）',
    commentPlaceholder: '寫下您最喜歡的地方，或想微調的小細節…',
    verdicts: { love: '非常喜歡', tweak: '小幅微調', question: '有其他想法' },
    submitVote: '送出回饋',
    voteSuccess: '感謝您的投票！已為對方保留這則心意回饋。',
    votesCount: (n) => `已收到 ${n} 票`,
    viralHeading: '也想為自己畫一件專屬珠寶嗎？',
    viralBody: '來到 NOVORA 手繪工作室聊聊您的靈感，完成您的第一張專屬手繪概念稿。',
    viralCta: '免費繪製我的手稿',
    notFoundTitle: '找不到這則設計分享',
    notFoundBody: '連結可能已失效或輸入有誤，歡迎回到 NOVORA 工作室展開全新創作。',
    backHome: '前往 NOVORA 工作室',
  },
};

export function getStudioCopy(locale: StudioLocale): StudioCopy {
  return locale === 'zh-TW' ? ZH_TW_STUDIO_COPY : EN_STUDIO_COPY;
}
