'use client';

import {useRef,useState} from 'react';
import {validatedHostedFields} from '../lib/design-credit-hosted-post';

type Snapshot={draftId:string;revision:string};
export default function DesignCreditSandboxButton({payload,traditional}:{payload:Record<string,unknown>;traditional:boolean}) {
 const snapshot=useRef<Snapshot|null>(null);
 const busy=useRef(false);
 const [working,setWorking]=useState(false);
 const [error,setError]=useState(false);
 async function checkout() {
   if(busy.current) return;
   busy.current=true;
   setWorking(true);
   setError(false);
   try {
     const post=async(body:object)=>{
       const res=await fetch('/api/design-credit',{method:'POST',credentials:'same-origin',
         cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
       if(!res.ok) throw Error('checkout unavailable');
       return res.json();
     };
     if(!snapshot.current) {
       const ids=await post({action:'snapshot',payload});
       if(typeof ids.draftId!=='string'||typeof ids.revision!=='string') throw Error('missing snapshot');
       snapshot.current={draftId:ids.draftId,revision:ids.revision};
     }
     const order=await post({action:'prepare',...snapshot.current,sku:'design-one-v1'});
     const hosted=order.checkoutAvailable===true&&order.amountTwd===130?validatedHostedFields(order.hostedPost):null;
     if(!hosted) throw Error('sandbox not available');
     const form=document.createElement('form');
     form.method='POST';
     form.action=hosted.action;
     for(const [name,value] of hosted.fields) {
       const input=document.createElement('input');
       input.type='hidden'; input.name=name; input.value=value; form.append(input);
     }
     document.body.append(form);
     try { form.submit(); } finally { form.remove(); }
   } catch {
     busy.current=false;
     setWorking(false);
     setError(true);
   }
 }
 return <>
   <button type="button" disabled={working} onClick={checkout}>
     {traditional?'藍新信用卡付款 NT$130（實際扣款）':'NewebPay checkout NT$130 (real charge)'}
   </button>
   {error && <p role="alert">{traditional?'暫時無法開啟付款，請稍後再試。':'Checkout is unavailable. Try again later.'}</p>}
 </>;
}
