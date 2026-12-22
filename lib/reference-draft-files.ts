// Browser-only, short-lived original files. Never serialize images into sessionStorage.
export const MAX_REFERENCE_FILES = 3;
export const MAX_REFERENCE_BATCH_BYTES = 4 * 1024 * 1024;
export const REFERENCE_MIME_TYPES = ["image/jpeg","image/png","image/webp"] as const;
const DB = "novora-reference-drafts-v1", STORE = "files";
const TTL = 60 * 60 * 1000;
export type ReferenceManifestEntry = {name:string; size:number; type:string; sha256:string};
export function validReferenceSelection(files: readonly File[]): boolean {
 return files.length <= MAX_REFERENCE_FILES && files.every(f=>f.size>0 && f.name.length>0 && f.name.length<=255 && REFERENCE_MIME_TYPES.some(t=>t===f.type)) &&
 files.reduce((sum,f)=>sum+f.size,0)<=MAX_REFERENCE_BATCH_BYTES;
}
export async function referenceManifest(files:readonly File[]):Promise<ReferenceManifestEntry[]> {
 if(!validReferenceSelection(files)) throw Error("invalid_reference_files");
 return Promise.all(files.map(async file=>({name:file.name,size:file.size,type:file.type,
 sha256:Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join("")})));
}
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error("reference_storage_blocked"));req.onsuccess=()=>resolve(req.result);
 });
}
function transaction<T>(db:IDBDatabase,mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);const req=run(tx.objectStore(STORE));
 tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error??Error("reference_storage_aborted"));tx.onerror=()=>reject(tx.error??req.error);});
}
export async function saveReferenceDraft(id:string,files:readonly File[]) {
 if(!validReferenceSelection(files)) throw Error("invalid_reference_files");
 const db=await open();try{
 // Discard expired originals without touching other tabs' live files.
 const tx=db.transaction(STORE,"readwrite");const cursor=tx.objectStore(STORE).openCursor();
 cursor.onsuccess=()=>{const c=cursor.result;if(c){if(typeof c.value?.expires!=="number"||c.value.expires<Date.now())c.delete();c.continue();}};
 await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);});
 await transaction(db,"readwrite",s=>s.put({expires:Date.now()+TTL,files:[...files]},id));
 }finally{db.close();}
}
export async function loadReferenceDraft(id:string):Promise<File[]>{
 const db=await open();try{
 const value=await transaction(db,"readonly",s=>s.get(id));
 if(!value||value.expires<=Date.now()||!Array.isArray(value.files)||!value.files.every((f:unknown)=>f instanceof File)||!validReferenceSelection(value.files))return [];
 return value.files;
 }finally{db.close();}
}
export async function clearReferenceDraft(id:string){const db=await open();try{await transaction(db,"readwrite",s=>s.delete(id));}finally{db.close();}}
export function sameReferenceManifest(a:readonly ReferenceManifestEntry[],b:readonly ReferenceManifestEntry[]){
 return a.length===b.length&&a.every((v,i)=>v.name===b[i].name&&v.type===b[i].type&&v.size===b[i].size&&v.sha256===b[i].sha256);
}
