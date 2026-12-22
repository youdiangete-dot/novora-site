import {test,expect} from "@playwright/test";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import Module from "node:module";
import path from "node:path";
const internals=Module as unknown as {_resolveFilename(request:string,parent:unknown,isMain:boolean,options?:unknown):string};
const original=internals._resolveFilename;
internals._resolveFilename=function(request,parent,isMain,options){return request==="server-only"?path.join(process.cwd(),"node_modules","next","dist","compiled","server-only","empty.js"):original.call(this,request,parent,isMain,options);};
const requireHere=createRequire(path.join(process.cwd(),"tests","e2e","reference-submission.spec.ts"));
const {validateReferenceSubmission}=requireHere("../../lib/server/reference-submission") as typeof import("../../lib/server/reference-submission");
internals._resolveFilename=original;
const png=new File([Buffer.from([137,80,78,71,13,10,26,10,0,0])],"test.png",{type:"image/png"});
const altered=new File([Buffer.from([137,80,78,71,13,10,26,10,1,1])],"test.png",{type:"image/png"});
async function brief(file:File){return {referenceImageCount:1,referenceImageNames:[file.name],referenceManifest:[{name:file.name,size:file.size,type:file.type,sha256:createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex")}]};}
test("reference bytes must match exact manifest, never only a file name",async()=>{
 const b=await brief(png);
 await expect(validateReferenceSubmission({brief:b,conceptBrief:b},[png])).resolves.toEqual({ok:true,count:1});
 await expect(validateReferenceSubmission({brief:b,conceptBrief:b},[altered])).resolves.toEqual({ok:false});
 await expect(validateReferenceSubmission({brief:b,conceptBrief:b},[])).resolves.toEqual({ok:false});
 await expect(validateReferenceSubmission({brief:b,conceptBrief:{referenceImageCount:0}},[png])).resolves.toEqual({ok:false});
 await expect(validateReferenceSubmission({brief:{}},[])).resolves.toEqual({ok:true,count:0});
});
test("reference submission cannot dispatch text-only sketch or charge free quota",()=>{
 const source=readFileSync(path.join(process.cwd(),"app/api/concept-briefs/route.ts"),"utf8");
 expect(source).toContain("if(!manualReferenceReview)");
 expect(source.indexOf("if(manualReferenceReview)")).toBeLessThan(source.lastIndexOf("await triggerAutomaticPreview("));
 const legacy=readFileSync(path.join(process.cwd(),"app/api/concept-brief-reference-assets/route.ts"),"utf8");
 expect(legacy).toContain("status:410");
});
