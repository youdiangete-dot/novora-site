"use client";
import {answerFor,type DesignAnswer,type DesignAnswers,type DesignField} from "../lib/design-intake-v3";
export default function DesignIntakeV3Fields({fields,answers,onChange,zh}:{fields:DesignField[];answers:DesignAnswers;onChange:(id:string,a:DesignAnswer)=>void;zh:boolean}){
 return <section aria-label={zh?"專業設計條件":"Professional design details"} style={{display:"grid",gap:"1rem",padding:"1rem 0"}}>
 {fields.map(f=>{const a=answerFor(answers,f.id);return <fieldset key={f.id} style={{border:"1px solid #d8cfc0",borderRadius:8,padding:".8rem"}}>
 <legend>{zh?f.zh:f.en}</legend>
 {f.choices?<div style={{display:"flex",gap:".4rem",flexWrap:"wrap"}}>{f.choices.map(([id,z,e])=><button key={id} type="button" aria-pressed={a.status==="confirmed"&&a.value===id} onClick={()=>onChange(f.id,{status:"confirmed",value:id})} style={{border:a.status==="confirmed"&&a.value===id?"2px solid #85673a":"1px solid #ccc",borderRadius:5,padding:".5rem",background:a.value===id?"#f0e7d3":"white"}}>{zh?z:e}</button>)}</div>:<textarea aria-label={zh?f.zh:f.en} value={a.status==="confirmed"?a.value:""} maxLength={240} placeholder={f.examples?.[zh?0:1]} onChange={e=>onChange(f.id,{status:e.target.value.trim()?"confirmed":"unknown",value:e.target.value})} style={{width:"100%",minHeight:60}}/>}
 <div style={{display:"flex",gap:".5rem",marginTop:".4rem",flexWrap:"wrap"}}><button type="button" aria-pressed={a.status==="designer_recommend"} onClick={()=>onChange(f.id,{status:"designer_recommend",value:""})}>{zh?"由設計師建議":"Designer recommends"}</button><button type="button" aria-pressed={a.status==="unknown"} onClick={()=>onChange(f.id,{status:"unknown",value:""})}>{zh?"待確認":"Not decided"}</button></div>
 </fieldset>})}</section>
}
