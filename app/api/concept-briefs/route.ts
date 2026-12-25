import { NextResponse } from "next/server";
import { validateReferenceSubmission } from "../../../lib/server/reference-submission";
import { uploadConceptBriefReferenceAssets } from "../../../lib/server/concept-brief-reference-assets";
import { membershipEmailAllowed, membershipRequired, MEMBER_SESSION, verifyMemberToken } from "../../../lib/server/membership-session";
import { bindMemberSketch, reserveMemberSketch, settleMemberSketch } from "../../../lib/server/member-daily-sketch";

import { persistConceptBriefSubmission } from "../../../lib/server/concept-brief-persistence";
import {
  type ConceptBriefSubmissionPayload,
  validateConceptBriefSubmission,
} from "../../../lib/server/concept-brief-validation";
import {
  checkPublicApiRateLimit,
  type FixedWindowRateLimitPolicy,
  normalizePublicApiRateLimitEmail,
} from "../../../lib/server/public-api-rate-limit";
import {
  attachFirstPreviewCustomerSessionCookie,
  type FirstPreviewSessionRouteDependencies,
} from "../../../lib/server/ai-sketch/instant-first-preview-feature-flag";
import {
  FIRST_PREVIEW_CUSTOMER_ACCESS_COOKIE_NAME,
} from "../../../lib/server/ai-sketch/first-preview-customer-access-contract";
import {
  triggerAutomaticFirstPreviewAfterPersistence,
  type AutomaticFirstPreviewJewelrySkillsErrorCategory,
  type AutomaticFirstPreviewStructuredInputCategory,
  type AutomaticFirstPreviewStructuredInputRejectStage,
  type AutomaticFirstPreviewTriggerDependencies,
  type AutomaticFirstPreviewTriggerResult,
} from "../../../lib/server/ai-sketch/first-preview-automatic-trigger";

export const maxDuration = 300;

type ConceptBriefResponse = {
  ok: boolean;
  mode: "supabase";
  persisted: boolean;
  message: string;
  publicReference?: string;
  conceptBriefId?: string;
  errors?: string[];
  code?: string;
  referenceReview?: 'received' | 'upload_failed';
  referenceUploadedCount?: number;
};

const CONCEPT_BRIEF_ROUTE_NAME = "/api/concept-briefs";

// Redis/KV enforcement only activates after separately approved provider/env
// setup and later Preview/Production verification. Missing provider env stays
// disabled so current Concept Brief submissions continue to fail open.

// MVP defaults: intentionally generous for first beta/manual testing. Revisit
// after real traffic patterns and provider telemetry are available.
const CONCEPT_BRIEF_IP_RATE_LIMIT: FixedWindowRateLimitPolicy = {
  limit: 30,
  windowSeconds: 10 * 60,
  keyPrefix: "rl:v1:concept-briefs",
};

// MVP default: tighter than broad IP volume, but still allows normal correction
// and retry behavior. Requires NOVORA_INTERNAL_SIGNING_SECRET to avoid raw PII keys.
const CONCEPT_BRIEF_EMAIL_RATE_LIMIT: FixedWindowRateLimitPolicy = {
  limit: 5,
  windowSeconds: 60 * 60,
  keyPrefix: "rl:v1:concept-briefs",
};

function jsonResponse(body: ConceptBriefResponse, status: number, headers?: HeadersInit) {
  return NextResponse.json(body, { status, headers });
}

function readPayloadString(
  payload: ConceptBriefSubmissionPayload,
  field: "customerEmail",
): string | null {
  const contact =
    payload.contact && typeof payload.contact === "object" && !Array.isArray(payload.contact)
      ? payload.contact
      : {};
  const value = payload[field] ?? contact[field];

  return typeof value === "string" ? value : null;
}

function rateLimitResponse(headers?: HeadersInit) {
  return jsonResponse(
    {
      ok: false,
      mode: "supabase",
      persisted: false,
      message:
        "Too many Concept Brief submission attempts. Please wait a few minutes before trying again.",
      errors: ["Too many submission attempts. Please wait before trying again."],
    },
    429,
    headers,
  );
}

type PersistedConceptBriefIdentity = Readonly<{
  persisted: true;
  publicReference: string;
  conceptBriefId: string;
}>;

type AutomaticFirstPreviewTriggerDiagnostic = Readonly<{
  publicReference: string;
  status: AutomaticFirstPreviewTriggerResult["status"];
  reason: AutomaticFirstPreviewTriggerResult["reason"];
  structuredInputCategory?: AutomaticFirstPreviewStructuredInputCategory;
  structuredInputRejectStage?: AutomaticFirstPreviewStructuredInputRejectStage;
  jewelrySkillsErrorCategory?: AutomaticFirstPreviewJewelrySkillsErrorCategory;
}>;

function writeAutomaticFirstPreviewDiagnostic(
  diagnostic: AutomaticFirstPreviewTriggerDiagnostic,
) {
  console.info("Automatic First Preview trigger resolved.", diagnostic);
}

type ConceptBriefPostDependencies = Readonly<{
  checkRateLimit?: typeof checkPublicApiRateLimit;
  membership?: Readonly<{
    required: () => boolean;
    verify: typeof verifyMemberToken;
    reserve: typeof reserveMemberSketch;
    bind: typeof bindMemberSketch;
    settle: typeof settleMemberSketch;
  }>;
  persistSubmission?: typeof persistConceptBriefSubmission;
  sessionDependencies?: FirstPreviewSessionRouteDependencies;
  triggerAutomaticPreview?: typeof triggerAutomaticFirstPreviewAfterPersistence;
  triggerDependencies?: AutomaticFirstPreviewTriggerDependencies;
  logAutomaticPreviewDiagnostic?: (
    diagnostic: AutomaticFirstPreviewTriggerDiagnostic,
  ) => void;
}>;

export function createPersistedConceptBriefResponse(
  persistence: PersistedConceptBriefIdentity,
  dependencies: FirstPreviewSessionRouteDependencies = {},
  referenceResult?: {referenceReview:'received'|'upload_failed';referenceUploadedCount:number},
) {
  const response = jsonResponse(
    {
      ok: true,
      mode: "supabase",
      persisted: true,
      message:
        "Concept Brief submitted for NOVORA review. This is not CAD approval, pricing approval, sourcing confirmation, or production confirmation.",
      publicReference: persistence.publicReference,
      conceptBriefId: persistence.conceptBriefId,
      ...referenceResult,
    },
    201,
  );

  return attachFirstPreviewCustomerSessionCookie(
    response,
    persistence,
    dependencies,
  );
}

export function createConceptBriefPostHandler(
  dependencies: ConceptBriefPostDependencies = {},
) {
  const checkRateLimit = dependencies.checkRateLimit ?? checkPublicApiRateLimit;
  const membership = dependencies.membership ?? {
    required: membershipRequired, verify: verifyMemberToken, reserve: reserveMemberSketch,
    bind: bindMemberSketch, settle: settleMemberSketch,
  };
  const persistSubmission =
    dependencies.persistSubmission ?? persistConceptBriefSubmission;
  const triggerAutomaticPreview =
    dependencies.triggerAutomaticPreview ??
    triggerAutomaticFirstPreviewAfterPersistence;
  const logAutomaticPreviewDiagnostic =
    dependencies.logAutomaticPreviewDiagnostic ??
    writeAutomaticFirstPreviewDiagnostic;

  return async function postConceptBrief(request: Request) {
  const ipRateLimit = await checkRateLimit({
    routeName: CONCEPT_BRIEF_ROUTE_NAME,
    request,
    policy: CONCEPT_BRIEF_IP_RATE_LIMIT,
  });

  if (!ipRateLimit.allowed) {
    return rateLimitResponse(ipRateLimit.headers);
  }

  let payload: unknown;
  let referenceFiles: File[] = [];

  try {
    if(request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')){
      if(request.headers.get('origin')!==new URL(request.url).origin) return jsonResponse({ok:false,mode:'supabase',persisted:false,message:'Invalid origin.'},403);
      const form=await request.formData();
      if(form.getAll('payload').length!==1 || [...form.keys()].some(k=>k!=='payload'&&k!=='referenceImages'))throw Error('invalid form');
      const raw=form.get('payload');if(typeof raw!=='string')throw Error('invalid payload');
      payload=JSON.parse(raw);
      const files=form.getAll('referenceImages');if(!files.every((v):v is File=>v instanceof File))throw Error('invalid files');
      referenceFiles=files;
    }else payload = await request.json();
  } catch {
    return jsonResponse(
      {
        ok: false,
        mode: "supabase",
        persisted: false,
        message: "Invalid JSON body. No Concept Brief was saved.",
        errors: ["Request body must be valid JSON."],
      },
      400,
    );
  }

  const validation = validateConceptBriefSubmission(payload);

  if (!validation.valid) {
    return jsonResponse(
      {
        ok: false,
        mode: "supabase",
        persisted: false,
        message: "Concept Brief submission is missing required fields. No Concept Brief was saved.",
        errors: validation.errors,
      },
      400,
    );
  }

  const referenceCheck=await validateReferenceSubmission(payload,referenceFiles);
  if(!referenceCheck.ok)return jsonResponse({ok:false,mode:'supabase',persisted:false,code:'reference_files_invalid',message:'Reference images are missing, changed or invalid. Select original images again.'},400);
  const manualReferenceReview=referenceCheck.count>0;
  const normalizedEmail = normalizePublicApiRateLimitEmail(
    readPayloadString(payload as ConceptBriefSubmissionPayload, "customerEmail"),
  );

  if (normalizedEmail) {
    const emailRateLimit = await checkRateLimit({
      routeName: CONCEPT_BRIEF_ROUTE_NAME,
      request,
      policy: CONCEPT_BRIEF_EMAIL_RATE_LIMIT,
      normalizedEmail,
    });

    if (!emailRateLimit.allowed) {
      return rateLimitResponse(emailRateLimit.headers);
    }
  }

  const admissionError = (code: string, status: number, message: string) =>
    jsonResponse({ ok: false, mode: "supabase", persisted: false, code, message }, status, {
      "Cache-Control": "private, no-store",
    });
  let memberAttempt: string | null = null;
  if (membership.required()) {
    if(!membershipEmailAllowed(normalizedEmail))return admissionError("membership_required",401,"Membership is currently limited to invited accounts.");
    try {
      if (request.headers.get("origin") !== new URL(request.url).origin)
        return admissionError("invalid_origin", 403, "Submit your brief from NOVORA.");
      const cookie = request.headers.get("cookie")?.split(";").map((v) => v.trim())
        .find((v) => v.startsWith(MEMBER_SESSION + "="))?.slice(MEMBER_SESSION.length + 1);
      const member = await membership.verify(cookie);
      if (!member) return admissionError("membership_required", 401, "Sign in to use your daily design.");
      if (normalizedEmail !== member.email)
        return admissionError("member_email_mismatch", 403, "Use your verified membership email.");
      if(!manualReferenceReview){
        memberAttempt = await membership.reserve(member.id, process.env.VERCEL_ENV==="production" && member.email==="youdiangete@gmail.com");
        if (!memberAttempt) return admissionError("daily_design_limit", 409, "Your daily free design is used or in progress.");
      }
    } catch {
      return admissionError("quota_unavailable", 503, "We could not confirm your daily design allowance.");
    }
  }
  const releaseUnusedAttempt = async () => {
    if (memberAttempt) {
      try { await membership.settle({ attemptId: memberAttempt }, "returned"); }
      catch { console.error("Member reservation release requires reconciliation."); }
    }
  };

  let persistence: Awaited<ReturnType<typeof persistConceptBriefSubmission>>;
  try { persistence = await persistSubmission(payload as ConceptBriefSubmissionPayload); }
  catch (error) {
    if (!memberAttempt) throw error;
    await releaseUnusedAttempt();
    return admissionError("quota_unavailable", 503, "Could not submit this sketch.");
  }

  if (persistence.persisted === false) {
    await releaseUnusedAttempt();
    return jsonResponse(
      {
        ok: true,
        mode: "supabase",
        persisted: false,
        message: persistence.message,
      },
      202,
    );
  }

  const persistedIdentity = {
    persisted: true,
    publicReference: persistence.publicReference,
    conceptBriefId: persistence.conceptBriefId,
  } as const;
  // The current provider accepts text only. Do not silently ignore images,
  // dispatch a sketch, or consume a credit. Persist originals for manual review.
  if(manualReferenceReview){
    const form=new FormData();
    form.append('conceptBriefId',persistedIdentity.conceptBriefId);
    form.append('publicReference',persistedIdentity.publicReference);
    referenceFiles.forEach(f=>form.append('referenceImages',f));
    let uploadedCount=0;
    try{const result=await uploadConceptBriefReferenceAssets(form);if(result.ok)uploadedCount=result.assets.length;}
    catch{console.error('Reference upload needs manual follow-up.');}
    return createPersistedConceptBriefResponse(persistedIdentity,dependencies.sessionDependencies,{
      referenceReview:uploadedCount===referenceCheck.count?'received':'upload_failed',referenceUploadedCount:uploadedCount,
    });
  }
  const response = createPersistedConceptBriefResponse(
    persistedIdentity,
    dependencies.sessionDependencies,
  );

  if (memberAttempt) {
    try { await membership.bind(memberAttempt, persistedIdentity.conceptBriefId); }
    catch {
      await releaseUnusedAttempt();
      console.error("Member reservation could not bind to its brief; no job queued.");
      return response;
    }
  }
  const triggerResult = await triggerAutomaticPreview(
    {
      payload,
      persistenceConfirmed: true,
      customerAccessProofEstablished: Boolean(
        response.cookies.get(FIRST_PREVIEW_CUSTOMER_ACCESS_COOKIE_NAME)?.value,
      ),
      conceptBriefId: persistedIdentity.conceptBriefId,
      publicReference: persistedIdentity.publicReference,
    },
    dependencies.triggerDependencies,
  );

  if (triggerResult.status !== "enqueued" && triggerResult.reason !== "queue_publish_failed")
    await releaseUnusedAttempt();

  logAutomaticPreviewDiagnostic({
    publicReference: persistedIdentity.publicReference,
    status: triggerResult.status,
    reason: triggerResult.reason,
    ...("structuredInputCategory" in triggerResult
      ? { structuredInputCategory: triggerResult.structuredInputCategory }
      : {}),
    ...("structuredInputRejectStage" in triggerResult
      ? { structuredInputRejectStage: triggerResult.structuredInputRejectStage }
      : {}),
    ...("jewelrySkillsErrorCategory" in triggerResult
      ? {
          jewelrySkillsErrorCategory:
            triggerResult.jewelrySkillsErrorCategory,
        }
      : {}),
  });

  return response;
  };
}

export const POST = createConceptBriefPostHandler();
