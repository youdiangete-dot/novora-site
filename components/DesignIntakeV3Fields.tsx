"use client";
import {useState} from "react";
import {answerFor,delegateUnansweredDesignFields,type DesignAnswer,type DesignAnswers,type DesignField} from "../lib/design-intake-v3";
import styles from "./DesignIntakeV3Fields.module.css";
const SIMPLE:Record<string,[string,string]>={
 links:["想在手鏈中央加一個特別的圖案嗎？","Would you like a special detail in the middle?"],
 style_element:["有沒有特別喜歡的造型或細節？","Any shape or detail you especially love?"],
 style_boundary:["有什麼一定不要的？","Anything you definitely want to avoid?"],
 attachment:["喜歡哪種扣法？","Which clasp do you like?"],
 clasp_stones:["扣頭也要有鑽石嗎？","Should the clasp also have stones?"],
 center_orientation:["希望寶石怎樣呈現？","How would you like the main stone to look?"],
 accent_stones:["主石旁邊還想要小寶石嗎？","Would you like smaller stones around the main stone?"],
 rows:["想要一排還是多排寶石？","One row of stones or several?"],
};
export default function DesignIntakeV3Fields({fields,answers,onChange,onDelegate,zh,focusField}:{fields:DesignField[];answers:DesignAnswers;onChange:(id:string,a:DesignAnswer)=>void;onDelegate:(answers:DesignAnswers)=>void;zh:boolean;focusField?:string}){
 const [advanced,setAdvanced]=useState(false);
 const [selectedId,setSelectedId]=useState<string|undefined>(undefined);
 const t=(a:string,b:string)=>zh?a:b;
 const required=fields.filter(f=>f.required);
 const pending=required.filter(f=>!Object.prototype.hasOwnProperty.call(answers,f.id));
 const active=fields.find(f=>f.id===focusField)??fields.find(f=>f.id===selectedId)??pending[0]??required[0];
 const change=(id:string,a:DesignAnswer)=>{setSelectedId(id);onChange(id,a);};
 const hasActive=!!active;
 function renderField(f:DesignField){const a=answerFor(answers,f.id);const simple=SIMPLE[f.id];return <fieldset className={styles.field} id={"design-question-"+f.id} key={f.id}>
 <legend>{simple?simple[zh?0:1]:zh?f.zh:f.en}</legend>
 {f.choices?<div className={styles.choices}>{f.choices.map(([id,z,e])=><button key={id} type="button" className={a.status==="confirmed"&&a.value===id?styles.selected:styles.option} aria-pressed={a.status==="confirmed"&&a.value===id} onClick={()=>change(f.id,{status:"confirmed",value:id})}>{zh?z:e}</button>)}</div>:<textarea aria-label={zh?f.zh:f.en} value={a.status==="confirmed"?a.value:""} maxLength={240} placeholder={f.examples?.[zh?0:1]} onChange={e=>change(f.id,{status:e.target.value.trim()?"confirmed":"unknown",value:e.target.value})} className={styles.input}/>}
 <div className={styles.choices}><button type="button" className={a.status==="designer_recommend"?styles.selected:styles.option} aria-pressed={a.status==="designer_recommend"} onClick={()=>change(f.id,{status:"designer_recommend",value:""})}>{t("交給設計師","Let the designer decide")}</button><button type="button" className={a.status==="unknown"&&Object.hasOwn(answers,f.id)?styles.selected:styles.option} aria-pressed={a.status==="unknown"&&Object.hasOwn(answers,f.id)} onClick={()=>change(f.id,{status:"unknown",value:""})}>{t("暫未決定","Not decided yet")}</button></div>
 <p className={styles.status}>{a.status==="confirmed"?t("已選擇","Selected"):a.status==="designer_recommend"?t("設計師建議（待您確認）","Designer recommendation (pending your confirmation)"):t("尚未決定","Not decided")}</p>
 </fieldset>}
 if(!fields.length)return null;
 return <section aria-label={t("簡單選擇","Simple choices")} className={styles.card}>
 <h3>{t("讓設計師幫您處理細節","Let your designer handle the details")}</h3>
 <p>{t("不需要懂珠寶工藝。您可以選擇喜歡的效果，也可以把沒有想法的專業細節一次交給設計師；已選條件不會改變。","No jewelry expertise needed. Choose what matters to you, or let the designer propose the remaining details. Your existing choices stay unchanged.")}</p>
 <button type="button" className={styles.delegate} onClick={()=>onDelegate(delegateUnansweredDesignFields(fields,answers))}>{t("其餘細節交給設計師","Let the designer handle the rest")}</button>
 <p className={styles.status}>{t("本步待確認","Remaining questions")}: {pending.length}</p>
 {!advanced&&pending.length>0&&hasActive&&renderField(active)}
 <button type="button" className={styles.more} aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}>{advanced?t("收起專業選項","Hide detailed options"):t("查看／修改所有專業選項","View or edit all detailed options")}</button>
 {advanced&&fields.map(renderField)}
 {!advanced&&pending.length>0&&required.length>1&&<button type="button" className={styles.more} onClick={()=>{const next=pending.find(f=>f.id!==active?.id)??required[(required.findIndex(f=>f.id===active?.id)+1)%required.length];setSelectedId(next.id)}}>{t("下一個細節","Next detail")}</button>}
 </section>
}
