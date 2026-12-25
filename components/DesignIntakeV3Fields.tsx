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
const SUGGESTIONS:Record<string,readonly [string,string,string][]>={
 links:[
 ["uniform connected stones; no center decoration","整圈一致，不加中央裝飾","Continuous row, no central decoration"],
 ["center accent stone, balanced articulated links","中央放一顆較大的寶石","One larger center accent"],
 ["center geometric decoration, design and scale pending","中央有幾何裝飾","Geometric centerpiece"],
 ["center personalized symbol, exact symbol to confirm","中央個人化符號（圖案待確認）","Personal symbol in the center"],
 ],
 style_element:[["clean minimal silhouette","簡潔俐落，沒有多餘裝飾","Clean and minimal"],["soft flowing curves","柔和流線感","Soft flowing curves"],["architectural angular geometry","幾何線條，有建築感","Architectural geometry"],["fine vintage engraving","精緻復古雕紋","Fine vintage engraving"],["subtle hidden detail","側面或內側藏小細節","A subtle hidden detail"]],
 style_boundary:[["none specified by customer","沒有特別禁忌","No particular restriction"],["avoid animal motifs","不要動物圖案","No animal motifs"],["avoid bulky silhouette","不要太厚重","Avoid bulky shapes"],["avoid added accent stones","不要額外配鑽","No extra accent stones"]],
 accent_stones:[["no accent stones","只有主石，不加配鑽","Main stone only"],["small accent stones on both shoulders","兩側有小鑽","Small stones on both shoulders"],["halo around center stone","主石周圍一圈小鑽","Halo around main stone"]],
 center_orientation:[["low setting, comfortable for daily wear","低一點，日常好戴","Low profile for everyday wear"],["raised setting to emphasize center stone","高一點，突出主石","Raised to emphasize main stone"],["vertical stone orientation","直向","Vertical orientation"],["horizontal stone orientation","橫向","Horizontal orientation"]],
 band_surface:[["plain polished gold","光面金屬","Plain polished metal"],["fine engraved texture","細緻刻紋","Fine engraved texture"],["inner engraving, wording pending","內圈刻字（內容待確認）","Inside engraving"]],
 bangle_opening:[["open cuff","開口式","Open cuff"],["hinged opening","有鉸鏈，可打開","Hinged opening"],["closed bangle","固定整圈","Closed bangle"]],
 stone_count:[["stone count based on fit and confirmed per-stone size","依尺寸及單石大小排列","Fit-based stone count"],["few visually prominent stones","較少顆但突出","Fewer, prominent stones"],["continuous closely spaced stones","連續密集排列","Continuous close-set stones"]],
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
 function renderField(f:DesignField){const a=answerFor(answers,f.id);const simple=SIMPLE[f.id];const suggestions=SUGGESTIONS[f.id]??[];return <fieldset className={styles.field} id={"design-question-"+f.id} key={f.id}>
 <legend>{simple?simple[zh?0:1]:zh?f.zh:f.en}</legend>
 {f.choices?<div className={styles.choices}>{f.choices.map(([id,z,e])=><button key={id} type="button" className={a.status==="confirmed"&&a.value===id?styles.selected:styles.option} aria-pressed={a.status==="confirmed"&&a.value===id} onClick={()=>change(f.id,{status:"confirmed",value:id})}>{zh?z:e}</button>)}</div>:<>{suggestions.length>0&&<div className={styles.choices}>{suggestions.map(([value,z,e])=><button key={value} type="button" className={a.status==="confirmed"&&a.value===value?styles.selected:styles.option} aria-pressed={a.status==="confirmed"&&a.value===value} onClick={()=>change(f.id,{status:"confirmed",value})}>{zh?z:e}</button>)}</div>}<textarea aria-label={zh?f.zh:f.en} value={a.status==="confirmed"?a.value:""} maxLength={240} placeholder={f.examples?.[zh?0:1]} onChange={e=>change(f.id,{status:e.target.value.trim()?"confirmed":"unknown",value:e.target.value})} className={styles.input}/></>}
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
