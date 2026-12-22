// NOVORA V3: one conditional field contract from intake to generation.
export type DesignField = {id:string;zh:string;en:string;choices?:readonly [string,string,string][];required?:boolean;step:1|2|3;examples?:[string,string]};
export type DesignAnswer={status:"confirmed"|"designer_recommend"|"unknown";value:string};
export type DesignAnswers=Record<string,DesignAnswer>;
type Brief=Record<string,unknown>;
const str=(b:Brief,k:string)=>typeof b[k]==="string"?(b[k] as string).trim():"";
const field=(id:string,zh:string,en:string,step:1|2|3,examples:[string,string],required=true):DesignField=>({id,zh,en,step,examples,required});
const choice=(id:string,zh:string,en:string,step:1|2|3,choices:readonly [string,string,string][],required=true):DesignField=>({id,zh,en,step,choices,required});
const attachment=choice("attachment","連接／扣件方式","Attachment / closure",1,[["lobster","龍蝦扣","Lobster clasp"],["hidden_box","隱藏式盒扣","Hidden box clasp"],["spring_ring","彈簧扣","Spring ring"],["toggle","T字扣","Toggle"],["none","無扣件","No clasp"],["custom","其他（見備註）","Other (describe in notes)"]]);
const stoneCount=field("stone_count","寶石數量或排列規則","Stone count or arrangement rule",1,["例如 12 顆，單排；或依戒圍估算","e.g. 12 stones, single row; or size to fit ring"]);
const accents=field("accent_stones","配石種類、數量、尺寸、位置（沒有請填無）","Accent stone type, count, sizes, positions (or none)",1,["例如 戒肩每側 3 顆 × 1.2 mm 圓鑽","e.g. three 1.2 mm round stones per shoulder"]);
export function getV3Fields(b:Brief):DesignField[]{
 const p=str(b,"pieceType"),s=str(b,"structure"),l=str(b,"stoneLogic"); const out:DesignField[]=[];
 if(l==="center_stone")out.push(accents,field("center_orientation","主石朝向及高度偏好","Center stone orientation and height",1,["直向、低托、底尖與底座盡量齊平","Vertical, low setting, culet near base"]));
 if(l==="multi_stone"||l==="repeated_stone")out.push(stoneCount,choice("rows","排列層數","Stone row arrangement",1,[["single","單排","Single row"],["double","雙排","Double row"],["multi","多排","Multiple rows"],["cluster","群鑲","Cluster"],["custom","其他（見備註）","Other (describe in notes)"]]));
 if(p==="ring"){
   if(!str(b,"pieceFit"))out.push(field("ring_size","戒圍制式及數值","Ring size system and value",2,["港圍 14／美圍 6","HK 14 / US 6"]));
   if(s==="ring_simple_band"||s==="ring_signet_nameplate")out.push(field("band_surface","戒面輪廓、寬度、刻字位置","Face shape, band width, engraving position",1,["光金、5 mm、內圈刻字","Plain gold, 5 mm, inside engraving"]));
   if(s==="ring_custom"||/stack/i.test(s))out.push(field("ring_components","戒指組件及避讓／疊戴關係","Ring components and stacking clearance",1,["主戒加開口副戒，側面不碰撞","Main ring with open companion, no side collision"]));
 }
 if(p==="pendant_necklace"){
   if(s.startsWith("pendant")||str(b,"branch").startsWith("pendant"))out.push(field("pendant_dimensions","吊墜長×寬和方向","Pendant dimensions and orientation",2,["20 × 12 mm，直向","20 × 12 mm, vertical"]),choice("bail","吊墜穿鏈方式","Pendant bail / attachment",1,[["visible","外露吊環","Visible bail"],["hidden","隱藏吊環","Hidden bail"],["fixed","固定式連接","Fixed connection"],["slide","滑動穿鏈","Sliding chain"]]));
   if(b.chainIncluded===true||s.startsWith("necklace"))out.push(attachment,field("chain_adjustment","鏈長及調節段","Chain length and adjustment points",2,["39.5／37／35 cm","39.5 / 37 / 35 cm"]));
   if(s==="necklace_station")out.push(field("station_layout","站鑲顆數、單顆大小及間距","Station count, individual stone size and spacings",1,["5 顆 0.10ct；間隔 20mm","5 × 0.10ct; 20 mm apart"]));
 }
 if(p==="bracelet_bangle"){
   if(!str(b,"pieceFit"))out.push(field("bracelet_fit","手圍、完成總長或手鐲內徑","Wrist size, finished length or inner bangle diameter",2,["完成長度 16.5 cm 或內徑 58 mm","Finished 16.5 cm or 58 mm inner diameter"]));
   if(s!=="bracelet_cuff"&&s!=="bracelet_bangle")out.push(attachment,choice("clasp_stones","扣頭是否鑲鑽","Stones on clasp",1,[["set","扣面鑲鑽","Stone-set clasp face"],["plain","光金扣面","Plain metal clasp"],["none","不適用","Not applicable"]]),field("links","節與節的連接、中心裝飾（如有）","Link connection and central decoration",1,["活動連接，中心六石橫向十字","Articulated links, six-stone horizontal cross"]));
   else out.push(field("bangle_opening","開口、鉸鏈或固定圈及佩戴方法","Opening, hinge or closed bangle and wear method",1,["開口式／彈簧鉸鏈／固定圈","Open cuff / hinged / closed bangle"]));
 }
 if(p==="earrings"){
   out.push(choice("ear_symmetry","左右耳關係","Left/right relationship",1,[["matching","對稱一對","Matching pair"],["asymmetric","有意不對稱","Intentionally asymmetric"],["single","僅單隻","Single earring"]]),choice("ear_fastening","耳針、耳迫或扣件","Post, back or fastener",1,[["post_clutch","耳針＋耳迫","Post and clutch"],["screw_back","螺絲耳迫","Screw back"],["hinged","鉸鏈扣","Hinged closure"],["hook","耳鉤","Hook"],["clip","耳夾","Clip"],["custom","其他（見備註）","Other (describe in notes)"]]),field("ear_size","耳飾總長、直徑或大小","Earring length / diameter / scale",2,["8.12 mm；耳迫外採","8.12 mm; separately sourced backs"]));
   if(str(b,"earringPairDirection")==="single_earring")out.splice(out.findIndex(f=>f.id==="ear_symmetry"),1);
   if(str(b,"pieceFit"))out.splice(out.findIndex(f=>f.id==="ear_size"),1);
 }
 if(p==="other_custom"||l==="manual_review")out.push(field("custom_back","正背結構、固定方式與用途","Front/back structure, fixing and use",1,["胸針背面別針、垂直佩戴","Rear pin, worn vertically"]));
 if(p)out.push(field("style_source","喜歡的設計靈感或故事（非必填）","Design inspiration or story (optional)",2,["機甲、老電影、古典建築","Mecha, old movies, classical architecture"],false),field("style_element","具體喜歡的元素與位置","Specific design element and placement",2,["側面機械骨架，正面乾淨","Mechanical side gallery, clean front"]),field("style_boundary","最希望避免的設計元素","Design elements to avoid",2,["不要動物圖案、正面不要配鑽","No animal motifs, no accent stones on front"]),field("metal_detail","其他材質或特殊表面要求","Other material or finish requirements",3,["雙色金、局部拉絲","Two-tone gold, local brushed finish"],false));
 return out;
}
export function answerFor(answers:unknown,id:string):DesignAnswer{
 if(!answers||typeof answers!=="object"||Array.isArray(answers))return {status:"unknown",value:""};
 const v=(answers as Record<string,unknown>)[id];if(!v||typeof v!=="object"||Array.isArray(v))return {status:"unknown",value:""};
 const a=v as Record<string,unknown>;
 return {status:a.status==="confirmed"||a.status==="designer_recommend"?a.status:"unknown",value:typeof a.value==="string"?a.value.slice(0,240):""};
}
export function v3MissingFields(b:Brief):DesignField[]{
 return getV3Fields(b).filter(f=>{if(!f.required)return false;const a=answerFor(b.designAnswersV3,f.id);const source=b.designAnswersV3;const explicitlyAnswered=source&&typeof source==="object"&&!Array.isArray(source)&&Object.prototype.hasOwnProperty.call(source,f.id);const raw=explicitlyAnswered?(source as Record<string,unknown>)[f.id]:null;const valid=raw&&typeof raw==="object"&&!Array.isArray(raw)&&["confirmed","designer_recommend","unknown"].includes(String((raw as Record<string,unknown>).status));return !valid||(a.status==="confirmed"&&(!a.value.trim()||(f.choices&&!f.choices.some(c=>c[0]===a.value))))});
}
export function v3Conflicts(b:Brief):string[]{
 const conflicts:string[]=[];
 const a=answerFor(b.designAnswersV3,"ear_symmetry");
 const p=str(b,"pieceType"),s=str(b,"structure"),l=str(b,"stoneLogic");
 const confirmed=(id:string)=>{const x=answerFor(b.designAnswersV3,id);return x.status==="confirmed"?x.value:"";};
 if(p==="earrings"&&str(b,"earringPairDirection")==="pair"&&a.status==="confirmed"&&a.value==="single")conflicts.push("ear_symmetry");
 const clasp=confirmed("attachment");
 if((s==="bracelet_tennis"||s==="necklace_tennis")&&clasp==="none")conflicts.push("attachment");
 if(clasp==="none"&&confirmed("clasp_stones")==="set")conflicts.push("clasp_stones");
 if(clasp&&clasp!=="none"&&confirmed("clasp_stones")==="none"&&p==="bracelet_bangle")conflicts.push("clasp_stones");
 if(s==="bracelet_cuff"&&["closed bangle","hinged opening"].includes(confirmed("bangle_opening")))conflicts.push("bangle_opening");
 if(s==="bracelet_bangle"&&confirmed("bangle_opening")==="open cuff")conflicts.push("bangle_opening");
 if(l==="repeated_stone"&&s==="ring_eternity_band"&&confirmed("rows")==="cluster")conflicts.push("rows");
 if(confirmed("links")==="center accent stone, balanced articulated links"&&str(b,"multiStoneSizeRelationship")==="same_size_stones")conflicts.push("links");
 const boundary=confirmed("style_boundary");
 if(boundary==="avoid added accent stones"&&["small accent stones on both shoulders","halo around center stone"].includes(confirmed("accent_stones")))conflicts.push("style_boundary");
 return [...new Set(conflicts)];
}
export function v3GenerationNotes(b:Brief):{confirmed:string[];unknown:string[];avoid:string[]}{
 const confirmed:string[]=[],unknown:string[]=[],avoid:string[]=[];
 for(const f of getV3Fields(b)){
   const a=answerFor(b.designAnswersV3,f.id);
   if(a.status==="confirmed"&&a.value.trim()){
     const val=f.choices?.find(c=>c[0]===a.value)?.[2]??a.value.trim();
     if(f.id==="style_boundary")avoid.push(val);else confirmed.push(f.en.replaceAll("/","or")+": "+val);
   } else if(a.status==="designer_recommend")unknown.push(f.en.replaceAll("/","or")+": propose a direction; customer confirmation pending");else if(f.required)unknown.push(f.en.replaceAll("/","or")+": unknown");
 }
 return {confirmed,unknown,avoid};
}

/** Explicit customer delegation only; preserves every answer already supplied. */
export function delegateUnansweredDesignFields(fields:DesignField[],answers:DesignAnswers):DesignAnswers{
 const next={...answers};
 for(const f of fields)if(f.required&&(!Object.prototype.hasOwnProperty.call(next,f.id)))next[f.id]={status:"designer_recommend",value:""};
 return next;
}

