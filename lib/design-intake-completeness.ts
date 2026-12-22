import {v3MissingFields,v3Conflicts} from "./design-intake-v3";
// Shared client/server minimum for a coherent concept; unknown production details may be delegated explicitly.
export type IntakeIssue = {field:string;step:0|1|2|3;zh:string;en:string};
type Brief=Record<string,unknown>;
const field=(b:Brief,k:string)=>typeof b[k]==="string"?(b[k] as string).trim():"";
const chosen=(b:Brief,k:string)=>!!field(b,k)&&field(b,k)!=="not_sure";
const stoneSize=(b:Brief)=>field(b,"individualStoneSizeMode")==="designer_recommend"||
 (field(b,"individualStoneSizeMode")==="ct"&&/^\d+(?:\.\d+)?$/.test(field(b,"individualStoneSize"))&&Number(field(b,"individualStoneSize"))>0)||
 (field(b,"individualStoneSizeMode")==="mm"&&/^\d+(?:\.\d+)?(?:\s*[x×*]\s*\d+(?:\.\d+)?){0,2}$/i.test(field(b,"individualStoneSize"))&&field(b,"individualStoneSize").split(/[x×*]/i).every(s=>Number(s)>0));
export function getIntakeIssues(b:Brief):IntakeIssue[]{
 const result:IntakeIssue[]=[];
 const need=(ok:boolean,field:string,step:0|1|2|3,zh:string,en:string)=>{if(!ok)result.push({field,step,zh,en})};
 const piece=field(b,"pieceType"),logic=field(b,"stoneLogic"),structure=field(b,"structure");
 const repeated=logic==="multi_stone"||logic==="repeated_stone";
 need(!!piece,"pieceType",0,"請選擇珠寶類型","Choose jewelry type");
 need(chosen(b,"structure")||logic==="manual_review","structure",0,"請確認珠寶結構","Confirm the jewelry structure");
 if(piece==="earrings")need(chosen(b,"earringPairDirection"),"earringPairDirection",0,"請確認單隻或一對","Choose single earring or pair");
 if(!logic&&structure!=="necklace_station")need(false,"stoneLogic",0,"請確認寶石配置或選擇無寶石","Confirm stone arrangement or choose no gemstones");
 if(repeated){
  need(chosen(b,"multiStoneTypeMix"),"multiStoneTypeMix",1,"請確認寶石種類","Confirm stone type");
  const cut=field(b,"multiStoneShapeMix");
  need(chosen(b,"multiStoneShapeMix"),"multiStoneShapeMix",1,"請確認切割形狀","Confirm the stone cut");
  if(["other_fancy_cut","custom","same_shape","mixed_shapes"].includes(cut))need(!!field(b,"multiStoneLayout"),"multiStoneLayout",1,"請描述具體切割及排列","Describe the precise cut and arrangement");
  if(field(b,"multiStoneSizeRelationship")==="mixed_sizes"||field(b,"multiStoneSizeRelationship")==="graduated_sizes"||field(b,"multiStoneSizeRelationship")==="center_larger_side_stones")need(!!field(b,"multiStoneLayout"),"multiStoneLayout",1,"請描述不同寶石的大小與位置，未知可交由設計師建議","Describe varying sizes and positions, or request designer recommendation");
  need(stoneSize(b),"individualStoneSize",1,"請填寫單顆重量或尺寸，或選擇設計師建議","Specify per-stone carat weight or dimensions, or request a designer recommendation");
  need(chosen(b,"multiStoneSizeRelationship"),"multiStoneSizeRelationship",1,"請確認各石大小關係","Confirm the relative stone sizes");
  if(piece==="ring"){
   need(chosen(b,"repeatedStoneCoverage"),"repeatedStoneCoverage",1,"請確認全圈／半圈／正面覆蓋","Confirm full, half or front coverage");
   if(field(b,"repeatedStoneCoverage")==="full_coverage"&&field(b,"multiStoneSizeRelationship")==="center_larger_side_stones")
    need(false,"multiStoneSizeRelationship",1,"全圈排戒與單一主石放大相衝突，請確認排列","Full eternity coverage conflicts with a single larger center; confirm the layout");
  }
 }
 if(logic==="center_stone"){
  need(chosen(b,"focalStoneType"),"focalStoneType",1,"請確認主石種類","Confirm center stone type");
  need(chosen(b,"focalStoneShape"),"focalStoneShape",1,"請確認主石切割","Confirm center stone cut");
  if(["other_fancy_cut","custom"].includes(field(b,"focalStoneShape")))need(!!field(b,"stoneDirection"),"stoneDirection",1,"請描述主石的具體切割","Describe the actual fancy cut");
 }
 for(const key of v3Conflicts(b))need(false,key,1,"請確認單隻或一對：左右耳設定有衝突","Confirm earring count: conflicting left/right arrangement");
 if(b.designAnswersV3!==undefined)for(const f of v3MissingFields(b))need(false,f.id,f.step,"請確認："+f.zh,"Confirm: "+f.en);
 return result;
}
export function formatIndividualStoneSize(b:Brief):string{
 const mode=field(b,"individualStoneSizeMode"),value=field(b,"individualStoneSize");
 return mode==="designer_recommend"?"Per-stone size delegated to designer; exact measurement pending":mode==="ct"&&value?"Per stone: "+value+" ct":mode==="mm"&&value?"Per stone dimensions: "+value+" mm":"Per-stone size to confirm";
}
