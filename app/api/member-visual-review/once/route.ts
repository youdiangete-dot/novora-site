import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {MEMBER_SESSION,verifyMemberToken,membershipEnvironmentBound} from "../../../../lib/server/membership-session";
import {createSupabaseAdminClientOrNull} from "../../../../lib/server/supabase";
import {buildFirstPreviewStructuredGenerationInput} from "../../../../lib/server/ai-sketch/first-preview-structured-input";
import {buildPrivacyMinimizedVisualReviewSpec} from "../../../../lib/server/ai-sketch/openai-first-preview-provider";
import {createOpenAiFirstPreviewTrustedOutputEvaluator} from "../../../../lib/server/ai-sketch/openai-first-preview-trusted-output";
export const runtime="nodejs";
export const maxDuration=120;
const OWNER="64e3cf16-7cf6-4701-bf35-44ce1942399d";
const BRIEF="b80e4597-6152-4285-9712-adbfd364d3a0",JOB="ad05fb96-dcb4-48e6-8922-76e06e2da228",OUTPUT="fd622204-d568-4742-ad17-09c469f56b74",HASH="e4aba6759c9cd7bf08636c60f19781dd7babc699f044e6ad38f9ed5d5fc40cb9";
const noStore={"Cache-Control":"private, no-store"};
function send(body:object,status=200){return NextResponse.json(body,{status,headers:noStore});}
async function context(req:NextRequest){
 if(process.env.VERCEL_ENV!=="production"||process.env.NOVORA_OWNER_VISUAL_REVIEW_ONCE!=="true"||!membershipEnvironmentBound())return null;
 const member=await verifyMemberToken(req.cookies.get(MEMBER_SESSION)?.value);
 if(!member||member.id!==OWNER||member.email!=="youdiangete@gmail.com")return null;
 return createSupabaseAdminClientOrNull();
}
export async function GET(req:NextRequest){
 const db=await context(req);if(!db)return send({ok:false},404);
 const {data,error}=await db.from("novora_owner_visual_review_once").select("state,cost_micros,passed,observed_detached,observed_unfolded").eq("output_id",OUTPUT).eq("owner_id",OWNER).maybeSingle();
 return error?send({ok:false},503):send({ok:true,result:data});
}
export async function POST(req:NextRequest){
 if(req.headers.get("origin")!==req.nextUrl.origin)return send({ok:false},403);
 const db=await context(req);if(!db)return send({ok:false},404);
 // Only the known owner test and exact historical bytes can ever be reviewed.
 const b=await db.from("concept_briefs").select("brief_payload,public_reference").eq("id",BRIEF).maybeSingle();
 const a=await db.from("ai_sketch_outputs").select("id,job_id,concept_brief_id,bucket_name,object_path,content_sha256,mime_type,width_px,height_px").eq("id",OUTPUT).eq("job_id",JOB).eq("concept_brief_id",BRIEF).eq("content_sha256",HASH).maybeSingle();
 const m=await db.from("novora_member_daily_sketch").select("attempt_id").eq("brief_id",BRIEF).eq("member_id",OWNER).eq("is_test",true).maybeSingle();
 if(b.error||a.error||m.error||!b.data||!a.data||!m.data||b.data.public_reference!=="NOVORA-CB-20261222-61AG"||a.data.bucket_name!=="novora-ai-sketches"||a.data.mime_type!=="image/png"||a.data.width_px!==1024||a.data.height_px!==1024)return send({ok:false},409);
 const file=await db.storage.from(a.data.bucket_name).download(a.data.object_path);
 if(file.error||!file.data)return send({ok:false},503);
 const bytes=Buffer.from(await file.data.arrayBuffer());
 if(createHash("sha256").update(bytes).digest("hex")!==HASH)return send({ok:false},409);
 const built=buildFirstPreviewStructuredGenerationInput({payload:b.data.brief_payload,publicReference:b.data.public_reference});
 if(!built.ok)return send({ok:false},409);
 const spec=buildPrivacyMinimizedVisualReviewSpec({contractVersion:"novora_first_preview_provider_v1",purpose:"first_preview",imageCount:1,designSpec:built.value.designSpec,handSketchInstruction:built.value.handSketchInstruction});
 if(!spec||!spec.includes("Tennis jewelry is one continuous flexible linked loop in the worn closed state."))return send({ok:false},409);
 const reserved=await db.from("novora_owner_visual_review_once").insert({output_id:OUTPUT,owner_id:OWNER,state:"reserved",cost_micros:0}).select("output_id").maybeSingle();
 if(reserved.error||reserved.data?.output_id!==OUTPUT)return send({ok:false,code:"already_reserved"},409);
 let charged=0,observedDetached:string|null=null,observedUnfolded:string|null=null,dispatched=false;
 const allowed=(v:unknown):string|null=>typeof v==="string"&&["yes","no","uncertain"].includes(v)?v:null;
 try{
  const evaluate=createOpenAiFirstPreviewTrustedOutputEvaluator({requireVisualReview:true,fetchImplementation:async(url,init)=>{
   const resp=await fetch(url,init);
   if(String(url)==="https://api.openai.com/v1/responses"&&resp.ok){
    try{const data=await resp.clone().json();
      const msg=data?.output?.find((o:{type?:string})=>o.type==="message");
      const v=JSON.parse(msg?.content?.find((x:{type?:string})=>x.type==="output_text")?.text??"null");
      observedDetached=allowed(v?.observed_detached_terminal);
      observedUnfolded=allowed(v?.observed_unfolded_whole_strip);
    }catch{}
   }
   return resp;
  }});
  const result=await evaluate({subject:{conceptBriefId:BRIEF,jobId:JOB,outputId:OUTPUT,contentSha256:HASH},imageBytes:bytes,mimeType:"image/png",widthPx:1024,heightPx:1024,visualReviewSpec:spec,onVisualReviewDispatched:()=>{if(dispatched)return false;dispatched=true;charged=25000;return true;},onVisualReviewUsage:c=>{charged=c;}},{signal:AbortSignal.timeout(100000)});
  const evidence=result as {results?:{outputValidityPassed?:unknown}};
  if(typeof evidence.results?.outputValidityPassed!=="boolean")throw Error("invalid evidence");
  const values={state:"completed",completed_at:new Date().toISOString(),cost_micros:Math.min(charged,50000),passed:evidence.results.outputValidityPassed,observed_detached:observedDetached,observed_unfolded:observedUnfolded};
  const saved=await db.from("novora_owner_visual_review_once").update(values).eq("output_id",OUTPUT).eq("state","reserved");
  if(saved.error)return send({ok:false,code:"result_write_uncertain"},503);
  return send({ok:true,result:values});
 }catch{
  await db.from("novora_owner_visual_review_once").update({state:"failed",completed_at:new Date().toISOString(),cost_micros:Math.min(charged,50000)}).eq("output_id",OUTPUT).eq("state","reserved");
  return send({ok:false,code:"review_failed"},503);
 }
}