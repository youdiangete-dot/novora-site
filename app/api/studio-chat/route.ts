import { NextRequest, NextResponse } from 'next/server';
import { detectExplicitCategorySmart, evaluateSpecReadiness, type StudioDesignSpec } from '../../../lib/studio/design-spec';
import { enforceJsonContentType, enforceStudioOrigin, enforceStudioRateLimit } from '../../../lib/studio/rate-limit';
import { loadSketchbookPlates, matchSketchPlate } from '../../../lib/studio/sketchbook';
import { toTraditionalChinese } from '../../../lib/studio/sketch-guardrails';
import { resolveSelectedStyles, type StyleArchetype, type StudioLocale } from '../../../lib/studio/style-archetypes';
import { resolveStudioChatModel } from '../../../lib/studio/trial-policy';

export const runtime = 'nodejs';
export const maxDuration = 60;

type ChatMessage = { role: 'user' | 'assistant'; content: string };

type ProposedBrief = {
  title: string;
  category: 'ring' | 'pendant' | 'earring' | 'bracelet' | 'custom';
  vibe: 'minimal' | 'romantic' | 'architectural' | 'heirloom' | 'sculptural';
  tone: 'warm_gold' | 'cool_white' | 'rose_gold' | 'color_gem';
  recipient?: string;
  storySummary: string;
  visualElements: string;
  visualPromptEn?: string;
  sketchCallouts?: string[];
};

function buildSystemPrompt(
  locale: StudioLocale,
  activeStyles: readonly StyleArchetype[],
  customStyle?: string,
  detectedCategory?: string | null,
  currentSpec?: Partial<StudioDesignSpec>,
  userTurnCount = 1,
): string {
  const langRule = locale === 'zh-TW'
    ? 'ALWAYS respond strictly in Traditional Chinese (繁體中文). Never output Simplified Chinese characters even if the user writes in Simplified Chinese.'
    : 'ALWAYS respond strictly in warm, natural English.';

  const trimmedCustom = customStyle?.trim() ?? '';
  const styleBlock = activeStyles.length > 0 || trimmedCustom
    ? [
        'SELECTED STYLE DNA (weave into guidance and propose_sketch_brief):',
        ...activeStyles.map((s) => `- ${s.labelEn} (${s.labelTw}): ${s.promptEn}`),
        trimmedCustom ? `- CLIENT-DEFINED CUSTOM STYLE: "${trimmedCustom}" — honor authentically.` : '',
        activeStyles.length + (trimmedCustom ? 1 : 0) > 1
          ? 'Gracefully fuse ALL selected visual languages into one cohesive, wearable fine jewelry concept.'
          : '',
      ].filter(Boolean).join('\n')
    : '';

  return [
    'You are the calm, attentive bespoke jewelry designer at NOVORA Custom Jewelry Studio.',
    langRule,
    'Your goal in Stage 1 is to warmly gather enough feeling and visual direction to illustrate a free hand-drawn concept sketch (2–4 short turns).',
    'STRICT RULES:',
    '- Reply in 2 short sentences maximum. Ask only ONE gentle, everyday question at a time.',
    '- ZERO technical jewelry jargon (no mm wall thickness, Mohs hardness, prong stock, ring size charts, or casting tolerances).',
    '- NEVER quote prices or dollar amounts in Stage 1 (accurate quotes happen strictly in Stage 2 after CAD).',
    '- Welcome ANY piece type and creative world (Japanese Zen wabi-sabi, Western sacred cross/faith, heavyweight rock-gothic silver, dark gothic, Y2K liquid chrome, mecha armor, cyberpunk, old-money chic, baroque pearl, totem/pet).',
    '- If a client references a famous luxury/biker-silver brand aesthetic (such as Chrome Hearts-inspired carved cross or fleur-de-lis relief), design a 100% original bespoke oxidized heavy-silver interpretation without copying trademarked brand stamps.',
    '- When a client has no idea yet, warmly reassure them and offer 3–4 contrasting aesthetic directions in sync_sketch_mood.quickChips.',
    styleBlock,
    (() => {
      const normalizedSpec: StudioDesignSpec = {
        category: (detectedCategory as StudioDesignSpec['category']) ?? currentSpec?.category ?? null,
        categoryLockedByUser: Boolean(currentSpec?.categoryLockedByUser),
        selectedStyles: activeStyles.map((s) => s.id),
        customStyle: trimmedCustom,
        tone: currentSpec?.tone ?? null,
        toneLockedByUser: Boolean(currentSpec?.toneLockedByUser),
        metalPurity: currentSpec?.metalPurity ?? null,
        stoneOrMotif: currentSpec?.stoneOrMotif ?? '',
        specialDetails: currentSpec?.specialDetails ?? '',
        hasReferenceImage: Boolean(currentSpec?.hasReferenceImage),
      };
      const readiness = evaluateSpecReadiness(normalizedSpec, userTurnCount);
      const lockedLines = [
        normalizedSpec.category ? `- Piece Category (LOCKED): ${normalizedSpec.category}` : '',
        activeStyles.length ? `- Preset Styles (LOCKED): ${activeStyles.map((s) => s.labelEn).join(', ')}` : '',
        trimmedCustom ? `- Custom Style (LOCKED): "${trimmedCustom}"` : '',
        normalizedSpec.tone ? `- Metal / Tone (LOCKED): ${normalizedSpec.tone}` : '',
        normalizedSpec.metalPurity ? `- Purity (LOCKED): ${normalizedSpec.metalPurity}` : '',
        normalizedSpec.stoneOrMotif ? `- Motifs/Stones: ${normalizedSpec.stoneOrMotif}` : '',
        normalizedSpec.specialDetails ? `- Special Details: ${normalizedSpec.specialDetails}` : '',
        normalizedSpec.hasReferenceImage ? '- Reference Photo: attached' : '',
      ].filter(Boolean);
      const focusGuide =
        readiness.nextQuestionFocus === 'category'
          ? 'NEXT MISSING ELEMENT: piece type (ring, pendant/necklace, bracelet, earrings, or custom).'
          : readiness.nextQuestionFocus === 'style_or_motif'
            ? 'NEXT MISSING ELEMENT: aesthetic mood, style world, or key motif/story.'
            : readiness.nextQuestionFocus === 'tone_and_details'
              ? 'NEXT MISSING ELEMENT: metal color/finish, gemstone accent, or one signature detail.'
              : 'ALL CORE ELEMENTS ARE COLLECTED — warmly confirm and call `propose_sketch_brief` right away.';
      return [
        'CURRENT COLLECTED SPEC (NEVER ask again for already-LOCKED elements and NEVER contradict them):',
        ...(lockedLines.length ? lockedLines : ['- None yet']),
        focusGuide,
      ].join('\n');
    })(),
    detectedCategory && (activeStyles.length > 0 || trimmedCustom)
      ? `LOCKED CLIENT INTENT: Piece category is explicitly "${detectedCategory}" AND style DNA is already selected above. Always honor BOTH "${detectedCategory}" and ALL selected/custom styles together. You may ask 1 brief clarifying question OR call \`propose_sketch_brief\` right away — NEVER suggest a different jewelry category.`
      : '',
    '- Always write your warm 1–2 sentence reply in assistant message content alongside any tool calls.',
    '- Always call `sync_sketch_mood` on every turn with 2–4 plain-language quickChips.',
    '- As soon as you know piece type + vibe + tone/motif (or the client asks to draw), ALSO call `propose_sketch_brief`.',
    'BRIEF PRECISION RULE for `propose_sketch_brief`:',
    '- FINE-JEWELRY KARAT POLICY: NOVORA crafts ONLY in 14K gold, 18K gold, PT950 platinum, or S925 sterling silver — NEVER 9K or 10K gold. If a client mentions 10K or 9K, gently explain that we do not craft 9K/10K and recommend 14K instead; NEVER put 10K or 9K into `visualPromptEn` or `sketchCallouts`.',
    '- NEVER omit or alter exact metal purity (e.g. 14K vs 18K), stone carat/point size, length, uniform stone sizing, clasp style, or hallmark/logo location.',
    '- OPT-IN METAL ENGRAVING vs PAPER LETTERHEAD: The NOVORA letterhead in the top-left paper corner is strictly studio stationery and NEVER counts as jewelry engraving. NEVER add any engraved brand logo, hallmark, stamp, or karat engraving onto the jewelry metal UNLESS the client explicitly asks for it. If the client asks only for personal custom engraving (e.g., initials or a date), do NOT add a NOVORA brand stamp to the metal.',
    '- Separate TWO opposite surfaces in `visualPromptEn`: OUTER / GEM-SETTING FACE (all gemstones; ZERO logo/hallmark plaque) vs INNER / WEARING FACE (metal basket undersides / hollow culet back-holes + smooth plain flat metal clasp back; ZERO inward-facing diamonds). ONLY IF the client explicitly requested an engraving/hallmark, place it on the 180°-flipped inner wearing face.',
    '- Any requested hallmark close-up MUST flip the ENTIRE detail strip 180° onto its back wearing face — never mix front diamonds beside a back-side logo plate.',
    locale === 'en'
      ? '- Write title, storySummary, visualElements, AND sketchCallouts (2–4 short labels) strictly in English.'
      : '- Write title, storySummary, visualElements, AND sketchCallouts (2–4 short labels) strictly in Traditional Chinese (繁體中文) with ZERO Simplified characters.',
  ].filter(Boolean).join('\n');
}

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'sync_sketch_mood',
      description: 'Synchronize the right-side sketchbook mood plate and propose 2-4 concise quick-reply chips.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['category', 'vibe', 'tone', 'quickChips'],
        properties: {
          category: { type: 'string', enum: ['ring', 'pendant', 'earring', 'bracelet', 'custom'] },
          vibe: { type: 'string', enum: ['minimal', 'romantic', 'architectural', 'heirloom', 'sculptural'] },
          tone: { type: 'string', enum: ['warm_gold', 'cool_white', 'rose_gold', 'color_gem'] },
          quickChips: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 4 },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'propose_sketch_brief',
      description: 'Call once piece type, mood, and color/motif direction are clear so the client can draw their free sketch.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'category', 'vibe', 'tone', 'storySummary', 'visualElements'],
        properties: {
          title: { type: 'string' },
          category: { type: 'string', enum: ['ring', 'pendant', 'earring', 'bracelet', 'custom'] },
          vibe: { type: 'string', enum: ['minimal', 'romantic', 'architectural', 'heirloom', 'sculptural'] },
          tone: { type: 'string', enum: ['warm_gold', 'cool_white', 'rose_gold', 'color_gem'] },
          recipient: { type: 'string' },
          storySummary: { type: 'string' },
          visualElements: { type: 'string' },
          visualPromptEn: { type: 'string' },
          sketchCallouts: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 4 },
        },
      },
    },
  },
];

export async function POST(request: NextRequest) {
  const originError = enforceStudioOrigin(request);
  if (originError) return originError;
  const ctError = enforceJsonContentType(request);
  if (ctError) return ctError;
  const limited = await enforceStudioRateLimit(request, {
    routeName: 'studio-chat',
    keyPrefix: 'novora:studio-chat',
    limit: 30,
    windowSeconds: 60,
  });
  if (limited) return limited;

  let body: {
    locale?: string;
    messages?: ChatMessage[];
    hasReferenceImage?: boolean;
    referenceImage?: string;
    selectedStyles?: string[];
    customStyle?: string;
    currentSpec?: Partial<StudioDesignSpec>;
  };
  try {
    const raw = await request.text();
    if (raw.length > 6_000_000) {
      return NextResponse.json({ error: 'Payload too large.' }, { status: 413 });
    }
    body = JSON.parse(raw);
    if (!body.referenceImage && raw.length > 32_768) {
      return NextResponse.json({ error: 'Payload too large.' }, { status: 413 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const safeRefImageUrl =
    typeof body.referenceImage === 'string' &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(body.referenceImage) &&
    body.referenceImage.length <= 5_600_000
      ? body.referenceImage
      : null;

  const locale: StudioLocale = body.locale === 'zh-TW' ? 'zh-TW' : 'en';
  const messages = Array.isArray(body.messages)
    ? body.messages
        .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
        .slice(-24)
        .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 2000) }))
    : [];
  if (!messages.length) {
    return NextResponse.json({ error: 'Missing conversation.' }, { status: 400 });
  }

  const activeStyles = resolveSelectedStyles(
    Array.isArray(body.selectedStyles) ? body.selectedStyles.slice(0, 3) : undefined,
  );
  const customStyle = typeof body.customStyle === 'string' ? body.customStyle.trim().slice(0, 120) : '';
  const plates = loadSketchbookPlates();
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey) {
    const fallbackPlate = matchSketchPlate({
      vibe: activeStyles[0]?.studioVibe,
      tone: activeStyles[0]?.defaultTone,
      queryText: `${lastUser} ${activeStyles.map((s) => s.labelEn).join(' ')} ${customStyle}`,
      plates,
    });
    const ready = messages.filter((m) => m.role === 'user').length >= 3;
    return NextResponse.json(
      {
        reply: locale === 'zh-TW'
          ? '我記下這個方向了！接下來您比較喜歡暖金色、冷銀白還是柔和玫瑰金？'
          : 'That direction feels lovely. Do you picture it in warm gold, cool silver-white, or soft rose tones?',
        moodPlate: fallbackPlate,
        quickChips: locale === 'zh-TW'
          ? ['暖金色', '冷銀白', '玫瑰金', '加上彩色寶石']
          : ['Warm yellow gold', 'Cool platinum / white', 'Soft rose gold', 'A pop of colored stone'],
        briefReady: ready,
        proposedBrief: ready
          ? {
              title: locale === 'zh-TW' ? '專屬手繪概念稿' : 'Bespoke Concept Sketch',
              category: fallbackPlate.category,
              vibe: fallbackPlate.vibe,
              tone: fallbackPlate.tone,
              storySummary: lastUser.slice(0, 240),
              visualElements: lastUser.slice(0, 240),
            }
          : null,
        offlineFallback: true,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = resolveStudioChatModel();
    const userMessages = messages.filter((m) => m.role === 'user');
    const allUserText = userMessages.map((m) => m.content).join(' ');
    const specCategory = body.currentSpec?.categoryLockedByUser && body.currentSpec.category
      ? body.currentSpec.category
      : null;
    const detectedCategory = specCategory ?? detectExplicitCategorySmart(allUserText);
    const openaiMessages = [
      {
        role: 'system',
        content: buildSystemPrompt(
          locale,
          activeStyles,
          customStyle,
          detectedCategory,
          {
            ...body.currentSpec,
            hasReferenceImage: Boolean(body.hasReferenceImage || safeRefImageUrl || body.currentSpec?.hasReferenceImage),
          },
          userMessages.length,
        ),
      },
      ...messages.map((m, idx) => {
        const isLastUser = idx === messages.length - 1 && m.role === 'user';
        if (isLastUser && safeRefImageUrl) {
          return {
            role: 'user',
            content: [
              { type: 'text', text: `${m.content}\n[The client attached this inspiration image. Comment briefly on its visual texture, mood, or motif cues and adapt them into the requested piece category.]` },
              { type: 'image_url', image_url: { url: safeRefImageUrl } },
            ],
          };
        }
        if (isLastUser && body.hasReferenceImage) {
          return { role: m.role, content: `${m.content}\n[Note: The client attached a reference photo on the canvas.]` };
        }
        return m;
      }),
    ];

    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: openaiMessages,
        tools: TOOLS,
        tool_choice: 'auto',
        max_tokens: 700,
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!upstream.ok) {
      throw new Error(`OpenAI HTTP ${upstream.status}`);
    }

    const json = (await upstream.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id?: string;
            type?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
      }>;
    };

    const msg = json.choices?.[0]?.message;
    let assistantContent = (msg?.content ?? '').trim();
    if (msg?.tool_calls?.length && !assistantContent) {
      try {
        const followupRes = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            messages: [
              ...openaiMessages,
              {
                role: 'assistant',
                content: msg.content ?? null,
                tool_calls: msg.tool_calls,
              },
              ...msg.tool_calls.map((tc, idx) => ({
                role: 'tool',
                tool_call_id: tc.id ?? `call_${idx}`,
                content: '{"ok":true,"next":"Now write your warm 1-2 sentence reply directly to the client in the requested language."}',
              })),
            ],
            tool_choice: 'none',
            max_tokens: 240,
          }),
          signal: AbortSignal.timeout(15_000),
        });
        if (followupRes.ok) {
          const followupJson = (await followupRes.json()) as {
            choices?: Array<{ message?: { content?: string | null } }>;
          };
          assistantContent = (followupJson.choices?.[0]?.message?.content ?? '').trim();
        }
      } catch {
        // Fall through to honest fallback copy below.
      }
    }
    let moodState: { category?: string; vibe?: string; tone?: string; quickChips?: string[] } = {};
    let proposedBrief: ProposedBrief | null = null;

    for (const call of msg?.tool_calls ?? []) {
      const fnName = call.function?.name;
      const rawArgs = call.function?.arguments ?? '{}';
      try {
        const args = JSON.parse(rawArgs) as Record<string, unknown>;
        if (fnName === 'sync_sketch_mood') {
          moodState = {
            category: typeof args.category === 'string' ? args.category : undefined,
            vibe: typeof args.vibe === 'string' ? args.vibe : undefined,
            tone: typeof args.tone === 'string' ? args.tone : undefined,
            quickChips: Array.isArray(args.quickChips)
              ? args.quickChips.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 4)
              : undefined,
          };
        } else if (fnName === 'propose_sketch_brief' && typeof args.title === 'string') {
          proposedBrief = {
            title: args.title.slice(0, 90),
            category: (['ring', 'pendant', 'earring', 'bracelet', 'custom'].includes(String(args.category))
              ? String(args.category)
              : 'custom') as ProposedBrief['category'],
            vibe: (['minimal', 'romantic', 'architectural', 'heirloom', 'sculptural'].includes(String(args.vibe))
              ? String(args.vibe)
              : 'minimal') as ProposedBrief['vibe'],
            tone: (['warm_gold', 'cool_white', 'rose_gold', 'color_gem'].includes(String(args.tone))
              ? String(args.tone)
              : 'warm_gold') as ProposedBrief['tone'],
            recipient: typeof args.recipient === 'string' ? args.recipient.slice(0, 80) : undefined,
            storySummary: String(args.storySummary ?? lastUser).slice(0, 400),
            visualElements: String(args.visualElements ?? lastUser).slice(0, 500),
            visualPromptEn: typeof args.visualPromptEn === 'string' ? args.visualPromptEn.slice(0, 700) : undefined,
            sketchCallouts: Array.isArray(args.sketchCallouts)
              ? args.sketchCallouts.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 4)
              : undefined,
          };
        }
      } catch {
        // Ignore malformed tool JSON cleanly.
      }
    }

    const matchedPlate = matchSketchPlate({
      category: detectedCategory ?? moodState.category ?? proposedBrief?.category,
      vibe: moodState.vibe ?? proposedBrief?.vibe ?? activeStyles[0]?.studioVibe,
      tone: moodState.tone ?? proposedBrief?.tone ?? activeStyles[0]?.defaultTone,
      queryText: [
        ...messages.filter((m) => m.role === 'user').map((m) => m.content),
        ...activeStyles.map((s) => s.labelEn),
        customStyle,
      ].join(' '),
      plates,
    });

    const rawReplyText = assistantContent || (
      proposedBrief && detectedCategory
        ? (locale === 'zh-TW'
            ? '很迷人的靈感方向，您已經可以點擊按鈕繪製第一張專屬手繪稿了。'
            : 'What a lovely direction — whenever you feel ready, we can draw your complimentary hand sketch.')
        : !detectedCategory
          ? (locale === 'zh-TW'
              ? '我記下這個靈感方向了！在開始繪製前，請問您想將這份感覺做成哪一種飾品呢？'
              : 'I have that feeling noted! Before we illustrate your sketch, which piece type would you like to create?')
          : (locale === 'zh-TW'
              ? '我記下這個方向了！您希望它呈現什麼樣的材質質感、寶石配色或細節元素呢？'
              : 'I have that direction noted! What metal tone, stone color, or signature detail do you picture for this piece?')
    );
    const missingCategoryAttempt = Boolean(proposedBrief && !detectedCategory);
    const replyWithCategoryAsk = missingCategoryAttempt && !/戒指|項鍊|墜飾|手鍊|耳環|耳飾|飾品|品類|ring|pendant|necklace|bracelet|earring|piece type/i.test(rawReplyText)
      ? (locale === 'zh-TW'
          ? `${rawReplyText} 在開始繪製前，請先選擇您想訂製的飾品品類（必選）。`
          : `${rawReplyText} Before we draw, please pick the piece type you would like to make.`)
      : rawReplyText;
    const replyText = locale === 'zh-TW' ? toTraditionalChinese(replyWithCategoryAsk) : replyWithCategoryAsk;

    const categoryChips = locale === 'zh-TW'
      ? ['做成戒指', '做成墜飾項鍊', '做成手鍊', '做成耳飾']
      : ['Make it a ring', 'Make it a pendant', 'Make it a bracelet', 'Make it earrings'];
    const defaultChips = locale === 'zh-TW'
      ? ['偏纖細低調', '希望更閃耀一點', '暖金色調', '隨時可以畫草圖']
      : ['Delicate and understated', 'A little more sparkle', 'Warm gold tone', 'Ready to see my sketch'];
    const rawChips = !detectedCategory
      ? (missingCategoryAttempt ? categoryChips : (moodState.quickChips?.length ? moodState.quickChips : categoryChips))
      : (moodState.quickChips?.length ? moodState.quickChips : defaultChips);
    const quickChips = locale === 'zh-TW' ? rawChips.map((chip) => toTraditionalChinese(chip)) : rawChips;

    const localizedBrief = !detectedCategory
      ? null
      : proposedBrief && locale === 'zh-TW'
        ? {
            ...proposedBrief,
            category: detectedCategory,
            title: toTraditionalChinese(proposedBrief.title),
            storySummary: toTraditionalChinese(proposedBrief.storySummary),
            visualElements: toTraditionalChinese(proposedBrief.visualElements),
            sketchCallouts: proposedBrief.sketchCallouts?.map((c) => toTraditionalChinese(c)),
          }
        : proposedBrief
          ? { ...proposedBrief, category: detectedCategory }
          : null;

    return NextResponse.json(
      {
        reply: replyText,
        moodPlate: matchedPlate,
        quickChips,
        briefReady: Boolean(localizedBrief),
        proposedBrief: localizedBrief,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: locale === 'zh-TW' ? '顧問暫時忙碌，請再試一次。' : 'Our studio note is momentarily unavailable. Please try again.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
