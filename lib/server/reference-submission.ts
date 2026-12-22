import "server-only";
import {createHash} from "node:crypto";
import {MAX_REFERENCE_BATCH_BYTES,MAX_REFERENCE_FILES,REFERENCE_MIME_TYPES,sameReferenceManifest,type ReferenceManifestEntry} from "../reference-draft-files";
function record(v:unknown):Record<string,unknown>|null{return typeof v==='object'&&v!==null&&!Array.isArray(v)?v as Record<string,unknown>:null;}
function manifest(v:unknown):ReferenceManifestEntry[]|null{
 if(!Array.isArray(v)||v.length>MAX_REFERENCE_FILES)return null;
 const result:ReferenceManifestEntry[]=[];
 for(const x of v){const a=record(x);if(!a||Object.keys(a).sort().join(',')!=='name,sha256,size,type'||typeof a.name!=='string'||!a.name||a.name.length>255||typeof a.size!=='number'||!Number.isSafeInteger(a.size)||a.size<=0||typeof a.type!=='string'||!REFERENCE_MIME_TYPES.some(t=>t===a.type)||typeof a.sha256!=='string'||!/^[a-f0-9]{64}$/.test(a.sha256))return null;
 result.push({name:a.name,size:a.size,type:a.type,sha256:a.sha256});}
 return result.reduce((sum,v)=>sum+v.size,0)<=MAX_REFERENCE_BATCH_BYTES?result:null;
}
function declared(v:Record<string,unknown>){
 const a=v.referenceManifest;
 if(a!==undefined){const m=manifest(a);if(!m||v.referenceImageCount!==m.length||!Array.isArray(v.referenceImageNames)||v.referenceImageNames.length!==m.length||v.referenceImageNames.some((n,i)=>n!==m[i].name))return null;return m;}
 // Legacy zero/no references remain compatible; names without bytes never pass.
 return (v.referenceImageCount===undefined||v.referenceImageCount===0) && (v.referenceImageNames===undefined||Array.isArray(v.referenceImageNames)&&v.referenceImageNames.length===0)?[]:null;
}
function magic(type:string,bytes:Buffer){
 if(type==='image/png')return bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(type==='image/jpeg')return bytes.length>4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 return type==='image/webp'&&bytes.length>12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
}
export async function validateReferenceSubmission(payload:unknown,files:readonly File[]):Promise<{ok:true;count:number}|{ok:false}>{
 try{
 const data=record(payload);if(!data)return {ok:false};
 const a=record(data.brief),b=record(data.conceptBrief);
 const ma=declared(a??b??{}),mb=declared(b??a??{});
 if(!ma||!mb||!sameReferenceManifest(ma,mb)||files.length!==ma.length||files.length>MAX_REFERENCE_FILES||files.reduce((s,f)=>s+f.size,0)>MAX_REFERENCE_BATCH_BYTES)return {ok:false};
 for(let i=0;i<files.length;i++){const f=files[i],m=ma[i];if(f.name!==m.name||f.size!==m.size||f.type!==m.type)return {ok:false};
 const bytes=Buffer.from(await f.arrayBuffer());if(!magic(f.type,bytes)||createHash('sha256').update(bytes).digest('hex')!==m.sha256)return {ok:false};}
 return {ok:true,count:ma.length};
 }catch{return {ok:false};}
}
