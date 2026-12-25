'use client';

import Link from 'next/link';
import DesignAllowanceCard,{parseDesignAllowance,type DesignAllowance} from '../../../components/DesignAllowanceCard';
import DesignCreditSandboxButton from '../../../components/DesignCreditSandboxButton';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import styles from './brief.module.css';
import { useI18n } from '../../../lib/i18n/client';
import { formatMessage } from '../../../lib/i18n/format';
import { localizePath } from '../../../lib/i18n/routing';
import {loadReferenceDraft,saveReferenceDraft,clearReferenceDraft,validReferenceSelection,referenceManifest,sameReferenceManifest,type ReferenceManifestEntry} from '../../../lib/reference-draft-files';
import { loadDesignCreditDraft, matchesResumedReferenceSelection } from '../../../lib/design-credit-resume-client';

type StoneLogic = 'none' | 'center_stone' | 'multi_stone' | 'repeated_stone' | 'optional_stone' | 'manual_review' | '';

type SummaryItem = {
  label: string;
  value: string;
};

type ContactFields = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerCountry: string;
  contactNote: string;
};

type ContactErrors = Partial<Record<keyof Pick<ContactFields, 'customerName' | 'customerEmail'>, string>>;

type ConceptBriefApiSubmissionMetadata = {
  ok: boolean;
  persisted: boolean;
  mode?: string;
  message: string;
  publicReference?: string;
  conceptBriefId?: string;
  rateLimited?: boolean;
  admissionCode?: string;
  referenceReview?: 'received' | 'upload_failed';
  referenceUploadedCount?: number;
};

type ConfirmedConceptBriefApiSubmissionMetadata = ConceptBriefApiSubmissionMetadata & {
  persisted: true;
  publicReference: string;
  conceptBriefId: string;
};

type ConceptBriefApiResponse = {
  code?: unknown;
  referenceReview?: unknown;
  referenceUploadedCount?: unknown;
  ok?: unknown;
  persisted?: unknown;
  mode?: unknown;
  message?: unknown;
  publicReference?: unknown;
  conceptBriefId?: unknown;
};

type ReferenceAssetUploadMetadata = {
  ok: boolean;
  uploaded: boolean;
  message: string;
  uploadedCount: number;
  fileNames: string[];
};

type StartSelection = {
  pieceType?: string;
  pieceTypeLabel?: string;
  recipient?: string;
  recipientLabel?: string;
  style?: string;
  styleLabel?: string;
  budget?: string;
};

type StoredConceptBrief = {
  pieceType?: string;
  startSelection?: StartSelection;
  branch?: string;
  structure?: string;
  subStructure?: string;
  stoneLogic?: StoneLogic;
  earringPairDirection?: string;
  chainIncluded?: boolean;
  chainStyle?: string;
  chainThickness?: string;
  chainLength?: string;
  chainNote?: string;
  manualChainConfirmationRequired?: boolean;
  braceletStructureNote?: string;
  stationType?: string;
  stationSpacing?: string;
  stationDetailSize?: string;
  stationSetting?: string;
  stationNote?: string;
  focalStoneType?: string;
  focalStoneColor?: string;
  focalStoneSize?: string;
  focalStoneShape?: string;
  multiStoneTypeMix?: string;
  multiStoneShapeMix?: string;
  multiStoneSizeRelationship?: string;
  multiStoneLayout?: string;
  repeatedStoneCoverage?: string;
  repeatedStoneFeeling?: string;
  repeatedStoneSize?: string;
  individualStoneSizeMode?:string;
  individualStoneSize?:string;
  settingPreference?:string;
  pieceFit?:string;
  goldColor?:string;
  repeatedSettingStyle?: string;
  optionalStoneDirection?: string;
  stoneDirection?: string;
  visualFocus?: string;
  styleDirection?: string;
  silhouette?: string;
  sizeDirection?: string;
  metalDirection?: string;
  finishDirection?: string;
  bandWidthDirection?: string;
  bandProfileDirection?: string;
  engravingDirection?: string;
  wearability?: string;
  personalization?: string;
  emotionalStory?: string;
  referenceDetails?: string;
  referenceImageCount?: number;
  referenceImageNames?: string[];
  referenceDraftId?: string;
  referenceManifest?: ReferenceManifestEntry[];
  referenceNotes?: string;
  mustInclude?: string;
  mustAvoid?: string;
  customUse?: string;
  customLook?: string;
  customScale?: string;
  customWearable?: string;
  customSymbol?: string;
  customTextPattern?: string;
  customMetalDirection?: string;
  customPieceNote?: string;
  productionConcernNote?: string;
  manualConfirmation?: string;
  aiSketchInstruction?: string;
  summaryItems?: SummaryItem[];
};

const STORAGE_KEY = 'novora_concept_brief';
const SUBMITTED_BRIEF_STORAGE_KEY = 'novora_submitted_concept_brief';
const CONCEPT_BRIEF_SUBMISSION_TIMEOUT_MS = 60000;
const initialContactFields: ContactFields = {
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  customerCountry: '',
  contactNote: '',
};

function addBriefItem(items: SummaryItem[], labelText: string, value?: string) {
  if (value && value.trim()) {
    items.push({ label: labelText, value });
  }
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readApiString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function hasConfirmedServerReceipt(
  apiSubmission: ConceptBriefApiSubmissionMetadata,
): apiSubmission is ConfirmedConceptBriefApiSubmissionMetadata {
  return (
    apiSubmission.persisted &&
    /^NOVORA-CB-\d{8}-[A-Z0-9]{4}$/.test(apiSubmission.publicReference || '') &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(apiSubmission.conceptBriefId || '')
  );
}

async function notifyAdminConceptBrief(apiSubmission: ConceptBriefApiSubmissionMetadata) {
  if (!hasConfirmedServerReceipt(apiSubmission)) {
    return;
  }

  try {
    await fetch('/api/concept-brief-admin-notification', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        conceptBriefId: apiSubmission.conceptBriefId,
        publicReference: apiSubmission.publicReference,
      }),
    });
  } catch {
    // Admin notification is best-effort and must not block customer submission.
  }
}

export default function DesignBriefPage() {
  const { dictionary, locale } = useI18n();
  const copy = dictionary.designBrief;
  const validationCopy = dictionary.validation;
  const errorCopy = dictionary.errors;
  const labels = copy.labels as unknown as Readonly<Record<string, Readonly<Record<string, string>>>>;
  const label = (group: string, value?: string) => {
    if (!value || value === 'not_sure') return '';
    return labels[group]?.[value] || value;
  };
  const labelRequired = (group: string, value?: string) => {
    if (!value) return '';
    return labels[group]?.[value] || value;
  };
  const addChainBriefItems = (items: SummaryItem[], value: StoredConceptBrief) => {
    addBriefItem(items, copy.chainStyleLabel, labelRequired('chainStyle', value.chainStyle));
    addBriefItem(items, copy.chainThicknessLabel, labelRequired('chainThickness', value.chainThickness));
    addBriefItem(items, copy.chainLengthLabel, labelRequired('chainLength', value.chainLength));
    addBriefItem(items, copy.chainNoteLabel, value.chainNote?.trim() || copy.notSureYet);
  };
  const postConceptBriefSkeleton = async (payload: Record<string, unknown>, files:File[]): Promise<ConceptBriefApiSubmissionMetadata> => {
    const fallbackMetadata: ConceptBriefApiSubmissionMetadata = {
      ok: false,
      persisted: false,
      message: errorCopy.serverReceiptWarning,
    };
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), CONCEPT_BRIEF_SUBMISSION_TIMEOUT_MS);

    try {
      const form=new FormData();
      if(files.length){form.append('payload',JSON.stringify(payload));files.forEach(file=>form.append('referenceImages',file));}
      const response = await fetch('/api/concept-briefs', {
        method: 'POST',
        ...(files.length?{body:form}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => null)) as ConceptBriefApiResponse | null;
      if (response.status === 429) {
        return {
          ok: false,
          persisted: false,
          message: locale === 'zh-TW' ? copy.rateLimitFallback : readApiString(data?.message) || copy.rateLimitFallback,
          rateLimited: true,
        };
      }
      if (!response.ok || !data?.ok) {
        return { ...fallbackMetadata, admissionCode: readApiString(data?.code) };
      }
      return {
        ok: true,
        persisted: data.persisted === true,
        mode: readApiString(data.mode),
        message: locale === 'zh-TW' ? copy.skeletonReceivedFallback : readApiString(data.message) || copy.skeletonReceivedFallback,
        publicReference: readApiString(data.publicReference),
        conceptBriefId: readApiString(data.conceptBriefId),
        referenceReview: data.referenceReview==='received'||data.referenceReview==='upload_failed'?data.referenceReview:undefined,
        referenceUploadedCount: typeof data.referenceUploadedCount==='number'?data.referenceUploadedCount:undefined,
      };
    } catch {
      return fallbackMetadata;
    } finally {
      window.clearTimeout(timeoutId);
    }
  };
  const router = useRouter();
  const [brief, setBrief] = useState<StoredConceptBrief | null>(null);
  const [allowance,setAllowance]=useState<DesignAllowance|null>(null);
  const [verifiedMemberEmail, setVerifiedMemberEmail] = useState<string | null>(null);
  const [contactFields, setContactFields] = useState<ContactFields>(initialContactFields);
  const [contactErrors, setContactErrors] = useState<ContactErrors>({});
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [referenceUploadMessage, setReferenceUploadMessage] = useState('');
  const [submissionError, setSubmissionError] = useState('');
  const [designAdmission, setDesignAdmission] = useState('');
  const [checkoutSnapshot, setCheckoutSnapshot] = useState<Record<string, unknown> | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const [sandboxCreditState, setSandboxCreditState] = useState<'pending' | 'settled' | null>(null);
  const [resumeOrder,setResumeOrder]=useState<string|null>(null);
  const [paidResumeBusy,setPaidResumeBusy]=useState(false);
  const [paidResumeMessage,setPaidResumeMessage]=useState('');
  const [resumeReferences, setResumeReferences] = useState<{ count: number; names: string[] } | null>(null);
  const [originalReferencesMissing,setOriginalReferencesMissing]=useState(false);
  const [restoringReferences,setRestoringReferences]=useState(false);
  const mustReselectReferences = originalReferencesMissing || restoringReferences || (resumeReferences !== null &&
    !matchesResumedReferenceSelection(resumeReferences, referenceFiles));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('resumeDesignOrder')) {
      const controller = new AbortController();
      const order = params.getAll('resumeDesignOrder');
      const timeout = window.setTimeout(() => {
        setResumeError('unavailable');
        setIsLoaded(true);
        controller.abort();
      }, 10000);
      void loadDesignCreditDraft(order.length === 1 ? order[0] : '', controller.signal)
        .then(result => {
          if (controller.signal.aborted) return;
          setBrief(result.brief as StoredConceptBrief);
          setContactFields(result.contact);
          setResumeReferences(result.references);
          setSandboxCreditState(result.state);
          setResumeOrder(order[0]);
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setResumeError(error instanceof Error ? error.message : 'unavailable');
          }
        })
        .finally(() => {
          window.clearTimeout(timeout);
          if (!controller.signal.aborted) setIsLoaded(true);
        });
      return () => {
        window.clearTimeout(timeout);
        controller.abort();
      };
    }

    try {
      const rawBrief = window.sessionStorage.getItem(STORAGE_KEY);

      if (rawBrief) {
        const restored=JSON.parse(rawBrief) as StoredConceptBrief;
        setBrief(restored);
        if((restored.referenceImageCount??0)>0){
          setRestoringReferences(true);
          setOriginalReferencesMissing(true);
          if(restored.referenceDraftId && restored.referenceManifest){
            void loadReferenceDraft(restored.referenceDraftId).then(async files=>{
              if(sameReferenceManifest(await referenceManifest(files),restored.referenceManifest??[])){
                setReferenceFiles(files);setOriginalReferencesMissing(false);
              }
            }).catch(()=>{}).finally(()=>setRestoringReferences(false));
          }else setRestoringReferences(false);
        }
      }
    } catch {
      setBrief(null);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    if (new URLSearchParams(window.location.search).has('resumeDesignOrder')) return;
    void fetch('/api/membership', {credentials:'same-origin',cache:'no-store',signal:ctrl.signal})
      .then(async response => {
        if (!response.ok) return;
        const value = await response.json();
        if (ctrl.signal.aborted || value.authenticated !== true || typeof value.email !== 'string' || !isValidEmail(value.email)) return;
        setVerifiedMemberEmail(value.email);
        setAllowance(parseDesignAllowance(value.allowance));
        setContactFields(current => ({...current,customerEmail:value.email,
          customerName:current.customerName || (typeof value.profile?.name === 'string' ? value.profile.name : ''),
          customerPhone:current.customerPhone || (typeof value.profile?.phone === 'string' ? value.profile.phone : ''),
          customerCountry:current.customerCountry || (typeof value.profile?.country === 'string' ? value.profile.country : ''),
        }));
      }).catch(()=>{});
    return () => ctrl.abort();
  }, []);

  const displayItems = useMemo(() => {
    if (!brief) {
      return [];
    }

    if (brief.summaryItems?.length) {
      return brief.summaryItems;
    }

    const items: SummaryItem[] = [];
    addBriefItem(items, copy.db001, brief.startSelection?.recipientLabel);
    addBriefItem(items, copy.db002, brief.startSelection?.styleLabel);
    addBriefItem(items, copy.db003, brief.startSelection?.budget);
    addBriefItem(items, copy.db004, label('pieceType', brief.pieceType));
    addBriefItem(items, copy.db005, label('branch', brief.branch));
    addBriefItem(items, copy.db006, label('structure', brief.structure));
    addBriefItem(items, copy.db007, label('subStructure', brief.subStructure));
    if (brief.structure === 'bracelet_chain') {
      addBriefItem(items, copy.db008, brief.braceletStructureNote?.trim() || copy.db009);
    }
    if (brief.structure === 'necklace_station') {
      addBriefItem(items, copy.db010, labelRequired('stationType', brief.stationType));
      addBriefItem(items, copy.db011, labelRequired('stationSpacing', brief.stationSpacing));
      addBriefItem(items, copy.db012, labelRequired('stationDetailSize', brief.stationDetailSize));
      addBriefItem(
        items,
        copy.db013,
        labelRequired('stationSetting', brief.stationSetting),
      );
      addBriefItem(items, copy.db014, brief.stationNote?.trim() || copy.db009);
    }
    if (brief.chainIncluded) {
      addChainBriefItems(items, brief);
    }
    addBriefItem(items, copy.db015, label('stoneLogic', brief.stoneLogic));
    if (brief.stoneLogic === 'multi_stone' || brief.stoneLogic === 'repeated_stone') {
      addBriefItem(items, copy.db016, labelRequired('multiStoneTypeMix', brief.multiStoneTypeMix));
      addBriefItem(items, copy.db017, labelRequired('focalStoneColor', brief.focalStoneColor));
      addBriefItem(items, copy.db018, labelRequired('multiStoneShapeMix', brief.multiStoneShapeMix));
      addBriefItem(
        items,
        copy.db019,
        labelRequired('multiStoneSizeRelationship', brief.multiStoneSizeRelationship),
      );
      addBriefItem(items, copy.db020, brief.multiStoneLayout?.trim() || copy.db009);
      addBriefItem(items,locale==='zh-TW'?'單顆寶石大小':'Per-stone size',brief.individualStoneSizeMode==='designer_recommend'?(locale==='zh-TW'?'由設計師建議':'Designer recommendation'):brief.individualStoneSize?`${brief.individualStoneSize} ${brief.individualStoneSizeMode}`:copy.db009);
    }
    addBriefItem(items, copy.db021, brief.visualFocus);
    addBriefItem(items, copy.db022, label('styleDirection', brief.styleDirection));
    if (brief.pieceType === 'ring' && brief.structure === 'ring_simple_band') {
      addBriefItem(items, copy.db023, labelRequired('bandWidthDirection', brief.bandWidthDirection));
      addBriefItem(items, copy.db024, labelRequired('bandProfileDirection', brief.bandProfileDirection));
      addBriefItem(items, copy.db025, labelRequired('engravingDirection', brief.engravingDirection));
    }
    addBriefItem(items, copy.db026, label('metalDirection', brief.metalDirection));
    addBriefItem(items, copy.db027, label('finishDirection', brief.finishDirection));
    addBriefItem(items, copy.db028, brief.wearability);
    addBriefItem(items, copy.db029, brief.personalization);
    addBriefItem(items, copy.db030, brief.referenceDetails);
    addBriefItem(items, copy.db031, formatMessage(copy.db032, { value0: brief.referenceImageCount || 0 }));
    if (brief.referenceImageNames?.length) {
      addBriefItem(items, copy.db033, brief.referenceImageNames.join(', '));
    }
    addBriefItem(items, copy.db034, brief.referenceNotes?.trim() || copy.db009);
    addBriefItem(items,locale==="zh-TW"?"佩戴尺寸／長度":"Wearer size / length",brief.pieceFit);
    addBriefItem(items,locale==="zh-TW"?"鑲嵌方式偏好":"Setting preference",brief.settingPreference);
    addBriefItem(items,locale==="zh-TW"?"金屬顏色":"Metal color",brief.goldColor);
    addBriefItem(items, copy.db035, brief.mustInclude);
    addBriefItem(items, copy.db036, brief.mustAvoid);
    return items;
  }, [brief, copy, locale]);

  function validateContactFields() {
    const nextErrors: ContactErrors = {};
    const customerName = contactFields.customerName.trim();
    const customerEmail = contactFields.customerEmail.trim();

    if (!customerName) {
      nextErrors.customerName = validationCopy.customerNameRequired;
    }

    if (!customerEmail) {
      nextErrors.customerEmail = validationCopy.emailRequired;
    } else if (!isValidEmail(customerEmail)) {
      nextErrors.customerEmail = validationCopy.emailInvalid;
    }

    setContactErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  function updateContactField(field: keyof ContactFields, value: string) {
    if (field === 'customerEmail' && verifiedMemberEmail) return;
    setCheckoutSnapshot(null);
    setContactFields((current) => ({
      ...current,
      [field]: value,
    }));

    if (field === 'customerName' || field === 'customerEmail') {
      setContactErrors((current) => ({
        ...current,
        [field]: undefined,
      }));
    }
  }

  async function updateReferenceFiles(files: FileList | null) {
    setCheckoutSnapshot(null);
    const nextFiles = Array.from(files || []);
    if(!validReferenceSelection(nextFiles)){
      setReferenceUploadMessage(locale==='zh-TW'?'最多 3 張 JPG、PNG 或 WebP，合計不超過 4 MB。':'Up to 3 JPG, PNG or WebP files, 4 MB total.');
      return;
    }
    if(!nextFiles.length)return;
    if(restoringReferences || isSubmitting || !brief)return;
    setRestoringReferences(true);
    try{
      const nextManifest=await referenceManifest(nextFiles);
      if(originalReferencesMissing && brief.referenceManifest && !sameReferenceManifest(nextManifest,brief.referenceManifest)){
        setReferenceUploadMessage(locale==='zh-TW'?'請重新選取與原始需求完全相同的參考圖。':'Select the exact original reference images.');return;
      }
      if(originalReferencesMissing && !brief.referenceManifest && !matchesResumedReferenceSelection({count:brief.referenceImageCount??0,names:brief.referenceImageNames??[]},nextFiles)){
        setReferenceUploadMessage(locale==='zh-TW'?'請重新選取原本的參考圖片。':'Select the original reference images.');return;
      }
      const newId=crypto.randomUUID();
      await saveReferenceDraft(newId,nextFiles);
      const summary=brief.summaryItems?.filter(item=>item.label!==copy.db031&&item.label!==copy.db033);
      const nextBrief={...brief,referenceDraftId:newId,referenceManifest:nextManifest,referenceImageCount:nextFiles.length,referenceImageNames:nextFiles.map(file=>file.name),...(summary?{summaryItems:[...summary,{label:copy.db031,value:String(nextFiles.length)},{label:copy.db033,value:nextFiles.map(f=>f.name).join(', ')}]}:{})};
      window.sessionStorage.setItem(STORAGE_KEY,JSON.stringify(nextBrief));
      if(brief.referenceDraftId)void clearReferenceDraft(brief.referenceDraftId).catch(()=>{});
      setBrief(nextBrief);setOriginalReferencesMissing(false);setReferenceFiles(nextFiles);
    }catch{setReferenceUploadMessage(locale==='zh-TW'?'無法保存參考圖，請重試。':'Could not retain reference files. Please retry.');return;}
    finally{setRestoringReferences(false);}
    setReferenceUploadMessage(
      nextFiles.length
        ? formatMessage(copy.db040, { value0: nextFiles.length, value1: nextFiles.length === 1 ? '' : 's' })
        : '',
    );
  }

  async function continuePaidDesign(){
    if(!resumeOrder||sandboxCreditState!=='settled'||paidResumeBusy||mustReselectReferences)return;
    setPaidResumeBusy(true);setPaidResumeMessage('');
    try{
      const response=await fetch('/api/design-credit/consume',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:resumeOrder}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
      const receipt=await response.json();
      if(!response.ok||receipt.ok!==true||typeof receipt.publicReference!=='string'||!/^NOVORA-CB-\d{8}-[A-Z0-9]{4}$/.test(receipt.publicReference)){
        setPaidResumeMessage(locale==='zh-TW'?'目前無法開始出稿，已核驗的付款不會重複扣款。請稍後用原訂單重試，勿再次付款。':'Could not start the sketch. Your verified payment will not be charged again. Retry this same order later without making another payment.');return;
      }
      router.push(localizePath(`/design/preview/${receipt.publicReference}`,locale));
    }catch{setPaidResumeMessage(locale==='zh-TW'?'連線暫時中斷，請用同一筆訂單重試，勿再次付款。':'Connection interrupted. Retry the same order without paying again.');}
    finally{setPaidResumeBusy(false);}
  }

  async function submitConceptBrief(paymentTrial = false) {
    if (!brief) {
      return;
    }

    if (isSubmitting || mustReselectReferences || sandboxCreditState !== null) {
      return;
    }

    if (!validateContactFields()) {
      return;
    }

    setIsSubmitting(true);
    setSubmissionError('');
    setDesignAdmission('');
    setCheckoutSnapshot(null);

    const customerName = contactFields.customerName.trim();
    const customerEmail = contactFields.customerEmail.trim();
    const customerPhone = contactFields.customerPhone.trim();
    const customerCountry = contactFields.customerCountry.trim();
    const contactNote = contactFields.contactNote.trim();
    let manifest:ReferenceManifestEntry[];
    try{manifest=await referenceManifest(referenceFiles);}catch{
      setSubmissionError(locale==='zh-TW'?'無法讀取參考圖，請重新選取。':'Could not read reference images. Select them again.');
      setIsSubmitting(false);return;
    }
    const {referenceDraftId:localDraftId,...briefFields}=brief;
    const submittedConcept={...briefFields,referenceImageCount:referenceFiles.length,referenceImageNames:referenceFiles.map(file=>file.name),referenceManifest:manifest};
    const apiPayload = {
      customerName,
      customerEmail,
      customerPhone,
      customerCountry,
      contactNote,
      phoneOrWhatsApp: customerPhone,
      countryOrRegion: customerCountry,
      contact: {
        customerName,
        customerEmail,
        customerPhone,
        customerCountry,
        contactNote,
      },
      brief:submittedConcept,
      conceptBrief: submittedConcept,
      startSelection: brief.startSelection,
      summaryItems: displayItems,
      recipient: brief.startSelection?.recipient || '',
      stylePreference: brief.startSelection?.style || '',
      budgetPlanningRange: brief.startSelection?.budget || '',
      pieceType: brief.pieceType || '',
      branch: brief.branch || '',
      structure: brief.structure || '',
      subStructure: brief.subStructure || '',
      aiSketchInstruction: brief.aiSketchInstruction || '',
    };
    if(paymentTrial) {
      if(referenceFiles.length){
        setSubmissionError(locale==='zh-TW'?'附圖需求暫不進入受控付款測試，請先確認人工審稿。':'Requests with images are not eligible for this controlled payment test.');
      }else setCheckoutSnapshot(apiPayload);
      setIsSubmitting(false);
      return;
    }
    const apiSubmission = await postConceptBriefSkeleton(apiPayload,referenceFiles);

    if(apiSubmission.admissionCode==='reference_files_invalid'){
      setSubmissionError(locale==='zh-TW'?'參考圖缺失或檔案不符，請重新選取原圖。':'Reference files are missing or invalid. Select the originals again.');setIsSubmitting(false);return;
    }
    if (apiSubmission.rateLimited) {
      setSubmissionError(apiSubmission.message);
      setIsSubmitting(false);
      return;
    }

    if (apiSubmission.admissionCode === 'daily_design_limit' ||
        apiSubmission.admissionCode === 'membership_required' ||
        apiSubmission.admissionCode === 'member_email_mismatch' ||
        apiSubmission.admissionCode === 'quota_unavailable') {
      setDesignAdmission(apiSubmission.admissionCode);
      if(apiSubmission.admissionCode==='daily_design_limit') {
        void fetch('/api/membership',{cache:'no-store',credentials:'same-origin'}).then(async r=>{if(r.ok){const x=await r.json();setAllowance(parseDesignAllowance(x.allowance));}}).catch(()=>{});
      }
      if (apiSubmission.admissionCode === 'daily_design_limit' && !resumeReferences && !referenceFiles.length) {
        setCheckoutSnapshot(apiPayload);
      }
      setIsSubmitting(false);
      return;
    }
    if (!hasConfirmedServerReceipt(apiSubmission)) {
      setSubmissionError(errorCopy.serverReceiptWarning);
      setIsSubmitting(false);
      return;
    }

    const referenceUpload:ReferenceAssetUploadMetadata=referenceFiles.length?{
      ok:apiSubmission.referenceReview==='received',uploaded:apiSubmission.referenceReview==='received',
      message:apiSubmission.referenceReview==='received'?'Reference images received for manual review.':'Reference upload failed; manual follow-up required.',
      uploadedCount:apiSubmission.referenceUploadedCount??0,fileNames:submittedConcept.referenceImageNames,
    }:{ok:true,uploaded:false,message:copy.db041,uploadedCount:0,fileNames:[]};
    await notifyAdminConceptBrief(apiSubmission);
    const finalReferenceImageNames = referenceFiles.length
      ? referenceUpload.fileNames
      : brief.referenceImageNames || [];
    const finalReferenceImageCount = referenceFiles.length
      ? finalReferenceImageNames.length
      : brief.referenceImageCount || 0;

    const submittedBrief = {
      conceptBriefId: apiSubmission.publicReference,
      publicReference: apiSubmission.publicReference,
      submittedAt: new Date().toISOString(),
      customerName,
      customerEmail,
      customerPhone,
      customerCountry,
      contactNote,
      apiSubmission,
      startSelection: brief.startSelection,
      summaryItems: displayItems,
      pieceType: brief.pieceType || '',
      branch: brief.branch || '',
      structure: brief.structure || '',
      subStructure: brief.subStructure || '',
      stoneLogic: brief.stoneLogic || '',
      referenceImageCount: finalReferenceImageCount,
      referenceImageNames: finalReferenceImageNames,
      referenceNotes: brief.referenceNotes || '',
      referenceUpload,
      referenceReview:apiSubmission.referenceReview,
      ...(brief.aiSketchInstruction ? { aiSketchInstruction: brief.aiSketchInstruction } : {}),
    };

    window.localStorage.setItem(SUBMITTED_BRIEF_STORAGE_KEY, JSON.stringify(submittedBrief));
    if(localDraftId && apiSubmission.referenceReview==='received')void clearReferenceDraft(localDraftId).catch(()=>{});
    router.push(localizePath(referenceFiles.length?'/design/submitted':`/design/preview/${apiSubmission.publicReference}`, locale));
  }

  const aiBrief = useMemo(() => {
    if (!brief) {
      return [];
    }

    const items: SummaryItem[] = [];
    addBriefItem(items, copy.db045, copy.db046);
    addBriefItem(items, copy.db001, brief.startSelection?.recipientLabel);
    addBriefItem(items, copy.db002, brief.startSelection?.styleLabel);
    addBriefItem(items, copy.db003, brief.startSelection?.budget);
    addBriefItem(items, copy.db004, label('pieceType', brief.pieceType));
    addBriefItem(items, copy.db005, label('branch', brief.branch));
    addBriefItem(items, copy.db006, label('structure', brief.structure));
    addBriefItem(items, copy.db007, label('subStructure', brief.subStructure));
    if (brief.structure === 'bracelet_chain') {
      addBriefItem(items, copy.db008, brief.braceletStructureNote?.trim() || copy.db009);
    }
    if (brief.structure === 'necklace_station') {
      addBriefItem(items, copy.db010, labelRequired('stationType', brief.stationType));
      addBriefItem(items, copy.db011, labelRequired('stationSpacing', brief.stationSpacing));
      addBriefItem(items, copy.db012, labelRequired('stationDetailSize', brief.stationDetailSize));
      addBriefItem(
        items,
        copy.db013,
        labelRequired('stationSetting', brief.stationSetting),
      );
      addBriefItem(items, copy.db014, brief.stationNote?.trim() || copy.db009);
    }
    addBriefItem(items, copy.db015, label('stoneLogic', brief.stoneLogic));

    if (brief.stoneLogic === 'center_stone') {
      addBriefItem(
        items,
        copy.db047,
        [
          labelRequired('focalStoneType', brief.focalStoneType),
          labelRequired('focalStoneColor', brief.focalStoneColor),
          labelRequired('focalStoneShape', brief.focalStoneShape),
          brief.focalStoneSize?.trim() || copy.db048,
        ]
          .filter(Boolean)
          .join(', '),
      );
    }

    if (brief.stoneLogic === 'multi_stone') {
      addBriefItem(items, copy.db016, labelRequired('multiStoneTypeMix', brief.multiStoneTypeMix));
      addBriefItem(items, copy.db017, labelRequired('focalStoneColor', brief.focalStoneColor));
      addBriefItem(items, copy.db018, labelRequired('multiStoneShapeMix', brief.multiStoneShapeMix));
      addBriefItem(
        items,
        copy.db019,
        labelRequired('multiStoneSizeRelationship', brief.multiStoneSizeRelationship),
      );
      addBriefItem(items, copy.db020, brief.multiStoneLayout?.trim() || copy.db009);
    }

    if (brief.stoneLogic === 'repeated_stone' || (brief.stoneLogic==='multi_stone'&&brief.pieceType==='ring')) {
      addBriefItem(
        items,
        copy.db049,
        [
          labelRequired('repeatedStoneCoverage', brief.repeatedStoneCoverage),
          labelRequired('repeatedStoneFeeling', brief.repeatedStoneFeeling),
          labelRequired('repeatedStoneSize', brief.repeatedStoneSize),
          labelRequired('repeatedSettingStyle', brief.repeatedSettingStyle),
          brief.stoneDirection?.trim() || copy.db050,
        ]
          .filter(Boolean)
          .join(', '),
      );
    }

    if (brief.stoneLogic === 'optional_stone') {
      addBriefItem(items, copy.db051, brief.optionalStoneDirection);
    }

    if (brief.chainIncluded) {
      addChainBriefItems(items, brief);
    }

    if (brief.pieceType === 'ring' && brief.structure === 'ring_simple_band') {
      addBriefItem(
        items,
        copy.db052,
        [
          labelRequired('bandWidthDirection', brief.bandWidthDirection),
          labelRequired('bandProfileDirection', brief.bandProfileDirection),
          labelRequired('engravingDirection', brief.engravingDirection),
        ]
          .filter(Boolean)
          .join(', '),
      );
    }

    addBriefItem(items, copy.db053, [brief.visualFocus, label('styleDirection', brief.styleDirection), brief.silhouette].filter(Boolean).join(', '));
    addBriefItem(items, copy.db054, [label('metalDirection', brief.metalDirection), label('finishDirection', brief.finishDirection)].filter(Boolean).join(', '));
    addBriefItem(items, copy.db028, brief.wearability);
    addBriefItem(items, copy.db029, brief.personalization);
    addBriefItem(items, copy.db055, brief.emotionalStory);
    addBriefItem(items, copy.db030, brief.referenceDetails);
    addBriefItem(items, copy.db031, formatMessage(copy.db032, { value0: brief.referenceImageCount || 0 }));
    if (brief.referenceImageNames?.length) {
      addBriefItem(items, copy.db033, brief.referenceImageNames.join(', '));
    }
    addBriefItem(items, copy.db034, brief.referenceNotes?.trim() || copy.db009);
    addBriefItem(items, copy.db035, brief.mustInclude);
    addBriefItem(items, copy.db036, brief.mustAvoid);

    if (brief.manualConfirmation || brief.manualChainConfirmationRequired || brief.stoneLogic === 'manual_review') {
      addBriefItem(items, copy.db056, brief.manualConfirmation || copy.db057);
    }

    addBriefItem(
      items,
      copy.db058,
      brief.aiSketchInstruction ||
        copy.db059,
    );

    return items;
  }, [brief, copy]);

  if (!isLoaded) {
    return <main className={styles.pageBackground} />;
  }

  if (resumeError) {
    return (
      <main className={styles.pageBackground}>
        <section className={`${styles.shell} ${styles.emptyShell}`}>
          <div className={styles.emptyPanel}>
            <p role="alert">{resumeError === 'sign_in'
              ? (locale === 'zh-TW' ? '請以原會員帳號登入，再回到本分頁重新整理。' : 'Sign in with the original member account, then refresh this tab.')
              : (locale === 'zh-TW' ? '無法開啟這份草稿。請返回原付款流程或稍後重新整理。' : 'This draft could not be opened. Return to the original checkout or refresh later.')}</p>
            {resumeError === 'sign_in' ? <Link href={localizePath('/membership', locale)} target="_blank" rel="noopener noreferrer">
              {locale === 'zh-TW' ? '另開分頁登入' : 'Sign in in a new tab'}
            </Link> : null}
          </div>
        </section>
      </main>
    );
  }

  if (!brief) {
    return (
      <main className={styles.pageBackground}>
        <section className={`${styles.shell} ${styles.emptyShell}`}>
          <div className={styles.emptyPanel}>
            <p className={styles.eyebrow}>{copy.db060}</p>
            <h1>{copy.db061}</h1>
            <p>
              {copy.db062}</p>
            <Link className={styles.primaryButton} href={localizePath('/design/concept', locale)}>
              {copy.db063}</Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.pageBackground}>
      <div className={styles.shell}>
        <section className={styles.hero}>
          <p className={styles.eyebrow}>{copy.db064}</p>
          <h1>{copy.db065}</h1>
          <p>{copy.db066}</p>
          <p className={styles.completionNote}>
            {copy.db067}</p>
        </section>

        <section className={styles.grid}>
          <article className={styles.panel}>
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>{copy.db068}</p>
              <h2>{copy.db069}</h2>
            </div>
            <div className={styles.directionList}>
              {displayItems.map((item) => (
                <section key={item.label}>
                  <h3>{item.label}</h3>
                  <p>{item.value}</p>
                </section>
              ))}
            </div>
          </article>

          <aside className={`${styles.panel} ${styles.nextPanel}`}>
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>{copy.db070}</p>
              <h2>{copy.db071}</h2>
            </div>
            <p>
              {copy.db072}</p>
            <section className={styles.contactSection} aria-label={copy.db073}>
              <div className={styles.contactHeading}>
                <h3>{copy.db073}</h3>
                <p>
                  {copy.db074}</p>
              </div>
              {verifiedMemberEmail && <p className={styles.readyMessage}>{locale === 'zh-TW' ? '已登入，會自動帶入您的會員聯絡資料，缺少的項目才需補充。' : 'Signed in. Your saved contact details are filled in; only missing information is needed.'}</p>}
              <label className={styles.fieldLabel}>
                {copy.db075}<input
                  aria-invalid={Boolean(contactErrors.customerName)}
                  aria-describedby={contactErrors.customerName ? 'customer-name-error' : undefined}
                  className={styles.input}
                  onChange={(event) => updateContactField('customerName', event.target.value)}
                  type="text"
                  value={contactFields.customerName}
                />
                {contactErrors.customerName ? (
                  <span className={styles.errorText} id="customer-name-error">
                    {contactErrors.customerName}
                  </span>
                ) : null}
              </label>
              <label className={styles.fieldLabel}>
                {verifiedMemberEmail ? (locale === 'zh-TW' ? '已驗證會員信箱' : 'Verified member email') : copy.db076}<input
                  aria-invalid={Boolean(contactErrors.customerEmail)}
                  aria-describedby={contactErrors.customerEmail ? 'customer-email-error' : undefined}
                  className={styles.input}
                  onChange={(event) => updateContactField('customerEmail', event.target.value)}
                  type="email"
                  readOnly={Boolean(verifiedMemberEmail)}
                  value={contactFields.customerEmail}
                />
                {contactErrors.customerEmail ? (
                  <span className={styles.errorText} id="customer-email-error">
                    {contactErrors.customerEmail}
                  </span>
                ) : null}
              </label>
              <label className={styles.fieldLabel}>
                {copy.db077}<input
                  className={styles.input}
                  onChange={(event) => updateContactField('customerPhone', event.target.value)}
                  type="text"
                  value={contactFields.customerPhone}
                />
              </label>
              <label className={styles.fieldLabel}>
                {copy.db078}<input
                  className={styles.input}
                  onChange={(event) => updateContactField('customerCountry', event.target.value)}
                  type="text"
                  value={contactFields.customerCountry}
                />
              </label>
              <label className={styles.fieldLabel}>
                {copy.db079}<textarea
                  className={styles.textarea}
                  onChange={(event) => updateContactField('contactNote', event.target.value)}
                  value={contactFields.contactNote}
                />
              </label>
              <section className={styles.referenceUploadPanel} aria-label={copy.db080}>
                <div className={styles.contactHeading}>
                  <h3>{copy.db081}</h3>
                  <p>
                    {copy.db082}</p>
                </div>
                <label className={styles.fieldLabel}>
                  {copy.db083}<input
                    accept="image/jpeg,image/png,image/webp"
                    className={styles.input}
                    multiple
                    disabled={restoringReferences || isSubmitting}
                    onChange={(event) => void updateReferenceFiles(event.target.files)}
                    type="file"
                  />
                </label>
                {referenceFiles.length ? (
                  <ul className={styles.uploadFileList}>
                    {referenceFiles.map((file) => (
                      <li key={`${file.name}-${file.size}`}>
                        {file.name} {copy.db084}{file.type || 'image'} {copy.db084}{Math.max(1, Math.round(file.size / 1024))} {copy.db085}</li>
                    ))}
                  </ul>
                ) : null}
                <p className={styles.placeholderMessage}>
                  {locale==='zh-TW'?'最多 3 張圖片，合計 4 MB。附圖需求由設計師審閱，暫不自動扣除出稿次數。':'Up to 3 images, 4 MB total. Image-reference requests go to designer review and do not automatically consume a sketch credit.'}</p>
                {restoringReferences ? <p role="status">{locale==='zh-TW'?'正在讀取參考圖原檔…':'Restoring original reference images…'}</p> : mustReselectReferences ? <p role="alert">{locale === 'zh-TW'
                  ? '參考圖原檔未隨草稿恢復。請重新選取原本的參考圖，再提交。'
                  : 'The original files were not restored. Select the original reference images again before submitting.'}</p> : null}
                {referenceUploadMessage ? <p className={styles.readyMessage}>{referenceUploadMessage}</p> : null}
              </section>
            </section>
            <p className={styles.readyMessage}>
              {locale === 'zh-TW'
                ? '付費客製設計將依個別需求製作；符合客製化例外且經事先告知時，不適用七日無理由解除權。'
                : 'For paid work made to your specifications, the seven-day cancellation right may be excluded when the custom-service exception applies and advance notice is given.'}
              {' '}<Link href="/terms" target="_blank" rel="noopener noreferrer">
                {locale === 'zh-TW' ? '服務條款與退款政策（另開視窗）' : 'Terms & refund policy (opens in a new tab)'}
              </Link>
            </p>
            {sandboxCreditState !== null && <div role="status" className={styles.readyMessage}>
              <p>{sandboxCreditState === 'settled'
                ? (locale === 'zh-TW' ? '付款已核驗，已入帳 1 次設計額度。原需求已恢復。' : 'Payment verified: one design credit recorded. Your original draft has been restored.')
                : (locale === 'zh-TW' ? '目前尚無已核驗的付款通知，未入帳。' : 'No verified payment notification has arrived. No credit has been recorded.')}</p>
              {sandboxCreditState === 'pending' && <button type="button" onClick={() => window.location.reload()}>
                {locale === 'zh-TW' ? '重新確認付款狀態' : 'Check payment status again'}
              </button>}
              {sandboxCreditState==='settled' && process.env.NEXT_PUBLIC_NOVORA_FORMAL_PAID_CONSUME_BUTTON==='true' && !mustReselectReferences
                ? <button type="button" disabled={paidResumeBusy} onClick={()=>void continuePaidDesign()}>{paidResumeBusy?(locale==='zh-TW'?'處理中…':'Processing…'):(locale==='zh-TW'?'使用已付款的次數，繼續原設計':'Continue original design with paid credit')}</button>
                : <p>{locale === 'zh-TW' ? '這是受控付款驗收，不會自動啟動出稿。' : 'This is the controlled payment acceptance. No automatic image will be generated.'}</p>}
              {paidResumeMessage&&<p role="alert">{paidResumeMessage}</p>}
            </div>}
            {process.env.NEXT_PUBLIC_NOVORA_MPG_CONTROLLED_BUTTON === 'true' && allowance?.purchaseAvailable === true && sandboxCreditState === null &&
              contactFields.customerEmail.trim().toLowerCase() === 'youdiangete@gmail.com' && (
              <div>
                {!checkoutSnapshot ? <button type="button" onClick={() => void submitConceptBrief(true)}>
                  {locale === 'zh-TW' ? '準備 NT$130 受控付款（不出稿）' : 'Prepare NT$130 controlled payment (no image)'}</button>
                : <DesignCreditSandboxButton payload={checkoutSnapshot} traditional={locale === 'zh-TW'} />}
              </div>
            )}
            {verifiedMemberEmail && sandboxCreditState===null && <DesignAllowanceCard allowance={allowance} traditional={locale==='zh-TW'} href={localizePath('/membership#design-uses',locale)} briefPage={true}/>}
            <div className={styles.actions}>
              <button
                className={styles.primaryButton}
                disabled={isSubmitting || mustReselectReferences || sandboxCreditState !== null || Boolean(verifiedMemberEmail && allowance?.freeRemaining===0 && !allowance?.unlimitedTest && !referenceFiles.length)}
                onClick={() => void submitConceptBrief()}
                type="button"
              >
                {isSubmitting ? copy.db087 : copy.db088}
              </button>
              {designAdmission === 'membership_required' || designAdmission === 'member_email_mismatch' ? (
                <div role="alert">
                  <p>{locale === 'zh-TW' ? '請先登入，並使用已驗證的會員信箱提交。' : 'Sign in and submit with your verified member email.'}</p>
                  <Link href={localizePath('/membership', locale)}>{locale === 'zh-TW' ? '登入／註冊' : 'Sign in / register'}</Link>
                </div>
              ) : null}
              {designAdmission === 'daily_design_limit' ? (
                <div role="alert">
                  <p>{locale === 'zh-TW' ? '今日免費出稿已使用或正在處理；下次免費次數於台北時間午夜更新。' : 'Today’s free sketch is used or in progress. Your next free sketch resets at midnight Taipei time.'}</p>
                  <Link href={localizePath('/membership#design-uses', locale)}>{locale === 'zh-TW' ? '查看升級選項' : 'See upgrade options'}</Link>
                </div>
              ) : null}
              {designAdmission === 'quota_unavailable' ? (
                <p role="alert">{locale === 'zh-TW' ? '暫時無法確認免費次數，未啟動出稿。請稍後再試。' : 'Could not verify the free allowance. No new sketch was started. Try again later.'}</p>
              ) : null}
              {submissionError ? (
                <p className={styles.errorText} role="alert">
                  {submissionError}
                </p>
              ) : null}
              <Link className={styles.tertiaryButton} href={localizePath('/design/concept', locale)}>
                {copy.db089}</Link>
            </div>
            <p className={styles.readyMessage}>
              {copy.db090}</p>
          </aside>
        </section>

        <section className={`${styles.panel} ${styles.aiPanel}`}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>{copy.db091}</p>
            <h2>{copy.db092}</h2>
          </div>
          <dl className={styles.briefList}>
            {aiBrief.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={styles.boundaryNote}>
          <h2>{copy.db093}</h2>
          <p>
            {copy.db094}</p>
        </section>
      </div>
    </main>
  );
}

