import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import sharp from "sharp";
import { addApprovedNovoraLogo } from "../../lib/server/ai-sketch/approved-novora-logo";
import { createOpenAiFirstPreviewTrustedOutputEvaluator, readVisualReviewVerdict } from "../../lib/server/ai-sketch/openai-first-preview-trusted-output";
import { buildPrivacyMinimizedVisualReviewSpec } from "../../lib/server/ai-sketch/openai-first-preview-provider";
import { buildFirstPreviewStructuredGenerationInput } from "../../lib/server/ai-sketch/first-preview-structured-input";
function chunk(name:string,data:Buffer){
 const type=Buffer.from(name), payload=Buffer.concat([type,data]);let crc=0xffffffff;
 for(const byte of payload){crc^=byte;for(let n=0;n<8;n++)crc=(crc>>>1)^(0xedb88320&-(crc&1));}
 const len=Buffer.alloc(4), checksum=Buffer.alloc(4);len.writeUInt32BE(data.length);checksum.writeUInt32BE((crc^0xffffffff)>>>0);
 return Buffer.concat([len,payload,checksum]);
}
const header=Buffer.alloc(13);header.writeUInt32BE(1024);header.writeUInt32BE(1024,4);header[8]=8;header[9]=0;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",deflateSync(Buffer.alloc(1025*1024))),chunk("IEND",Buffer.alloc(0))]);
const subject={conceptBriefId:"b",jobId:"j",outputId:"o",contentSha256:createHash("sha256").update(png).digest("hex")};
const pass={verdict:"pass",observation:"Connected metal visibly surrounds stones in the main view."};
const good={identity_and_stone_layout:pass,closed_or_open_topology_and_support:pass,clasp_terminal_integrity:pass,same_object_across_views:pass,motif_and_concept_fidelity:pass,observed_unfolded_whole_strip:"no",observed_detached_terminal:"no"};
const makeResult=(data:unknown)=>({status:"completed",usage:{input_tokens:2300,output_tokens:80},output:[{type:"message",status:"completed",content:[{type:"output_text",text:JSON.stringify(data)}]}]});
test("visual review spec retains closed loop and excludes public reference",()=>{
 const built=buildFirstPreviewStructuredGenerationInput({publicReference:"NOVORA-CB-20261222-TEST",payload:{brief:{pieceType:"bracelet_bangle",structure:"bracelet_tennis",stoneLogic:"repeated_stone",multiStoneTypeMix:"lab_diamond",multiStoneShapeMix:"cushion",multiStoneSizeRelationship:"same_size_stones",individualStoneSizeMode:"ct",individualStoneSize:"0.30",pieceFit:"16.5 cm"}}});
 expect(built.ok).toBe(true);if(!built.ok)return;
 const spec=buildPrivacyMinimizedVisualReviewSpec({contractVersion:"novora_first_preview_provider_v1",purpose:"first_preview",imageCount:1,designSpec:built.value.designSpec,handSketchInstruction:built.value.handSketchInstruction});
 expect(spec).toContain("one continuous flexible linked loop");expect(spec).not.toContain("NOVORA-CB-20261222-TEST");
});
test("all checks must pass; invalid, uncertain, missing or extra checks reject",()=>{
 expect(readVisualReviewVerdict(makeResult(good))).toBe(true);
 for(const key of Object.keys(good).filter(k=>!k.startsWith("observed_"))){expect(readVisualReviewVerdict(makeResult({...good,[key]:{...pass,verdict:"fail"}}))).toBe(false);expect(readVisualReviewVerdict(makeResult({...good,[key]:{...pass,verdict:"uncertain"}}))).toBe(false);expect(readVisualReviewVerdict(makeResult({...good,[key]:{...pass,observation:""}}))).toBe(false);}
 expect(readVisualReviewVerdict(makeResult({...good,extra:"pass"}))).toBe(false);
 expect(readVisualReviewVerdict({status:"completed",output:[]})).toBe(false);
});
for(const scenario of [{name:"pass",data:good,allowed:true,expected:true},{name:"broken link",data:{...good,closed_or_open_topology_and_support:{...pass,verdict:"fail"}},allowed:true,expected:false},{name:"budget unavailable",data:good,allowed:false,expected:false}]) {
 test("production visual gate: "+scenario.name,async()=>{
  let calls=0,charged=0;
  const evaluator=createOpenAiFirstPreviewTrustedOutputEvaluator({requireVisualReview:true,environment:{OPENAI_API_KEY:"sk-fake-testing-key-123456"},fetchImplementation:async(url,opts)=>{
   calls++;if(String(url).endsWith("moderations"))return Response.json({results:[{flagged:false}]});
   expect(String(url)).toContain("/v1/responses");const request=JSON.parse(String(opts?.body));expect(request.store).toBe(false);expect(request.input[0].content.filter((c:{type:string})=>c.type==="input_image")).toHaveLength(3);expect(request.reasoning.effort).toBe("low");
   expect(request.input[0].content[0].text).toBe('{"jewelry":"closed bracelet"}');
   return Response.json(makeResult(scenario.data));
  }});
  const promise=evaluator({subject,imageBytes:png,mimeType:"image/png",widthPx:1024,heightPx:1024,visualReviewSpec:'{"jewelry":"closed bracelet"}',onVisualReviewDispatched:()=>scenario.allowed,onVisualReviewUsage:c=>{charged=c;}},{signal:new AbortController().signal});
  if(!scenario.allowed){await expect(promise).rejects.toThrow();expect(calls).toBe(1);return;}
  const value=await promise as {results:{outputValidityPassed:boolean}};
  expect(value.results.outputValidityPassed).toBe(scenario.expected);expect(calls).toBe(2);expect(charged).toBe(4170);
 });
}

test("fixed logo added in separate footer without losing artwork", async()=>{ const result=await addApprovedNovoraLogo(png); const m=await sharp(result).metadata();expect([m.width,m.height]).toEqual([1024,1024]);const {data,info}=await sharp(result).raw().toBuffer({resolveWithObject:true}); const first=data.subarray((10*1024+512)*info.channels,(10*1024+512)*info.channels+3); expect([...first]).toEqual([0,0,0]);expect(await sharp(result).extract({left:716,top:945,width:290,height:64}).stats()).toBeTruthy();});

test("physical contradiction overrides favorable review summary",()=>{expect(readVisualReviewVerdict(makeResult({...good,observed_unfolded_whole_strip:"yes"}),true)).toBe(false);expect(readVisualReviewVerdict(makeResult({...good,observed_detached_terminal:"yes"}),true)).toBe(false);expect(readVisualReviewVerdict(makeResult({...good,observed_detached_terminal:"uncertain"}),true)).toBe(false);expect(readVisualReviewVerdict(makeResult(good),true)).toBe(true);});
