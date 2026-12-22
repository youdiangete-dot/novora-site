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
 const v3=b.designAnswersV3!==undefined;
 need(!!piece,"pieceType",0,"請選擇珠寶類型","Choose jewelry type");
 need(chosen(b,"structure")||logic==="manual_review","structure",0,"請確認珠寶結構","Confirm the jewelry structure");
 if(piece==="earrings")need(chosen(b,"earringPairDirection"),"earringPairDirection",0,"請確認單隻或一對","Choose single earring or pair");
 if(!logic&&structure!=="necklace_station")need(false,"stoneLogic",0,"請確認寶石配置或選擇無寶石","Confirm stone arrangement or choose no gemstones");
 if(v3){
  const expected:Record<string,string>={
   ring_center_stone:"center_stone",ring_multi_stone:"multi_stone",ring_eternity_band:"repeated_stone",ring_pave_full:"repeated_stone",ring_simple_band:"none",ring_signet_nameplate:"optional_stone",ring_custom:"manual_review",
   pendant_center_stone:"center_stone",pendant_multi_stone:"multi_stone",pendant_pave_full:"repeated_stone",pendant_metal_only:"none",pendant_charm_tag:"optional_stone",pendant_locket_medallion:"optional_stone",pendant_custom:"manual_review",
   necklace_machine_woven_chain:"none",necklace_tennis:"repeated_stone",necklace_stone_set:"repeated_stone",necklace_full_pave:"repeated_stone",necklace_custom_chain_only:"manual_review",
   bracelet_chain:"none",bracelet_tennis:"repeated_stone",bracelet_custom:"manual_review",earrings_custom:"manual_review",
   bangle_metal_only:"none",bangle_local_stone:"center_stone",bangle_multi_stone:"multi_stone",bangle_pave_full:"repeated_stone",bangle_custom:"manual_review",
   cuff_metal_only:"none",cuff_local_stone:"center_stone",cuff_multi_stone:"multi_stone",cuff_pave_full:"repeated_stone",bracelet_cuff_custom:"manual_review",
   charm_metal_only:"none",charm_local_stone:"center_stone",charm_multi_stone:"multi_stone",charm_pave_stone_set:"repeated_stone",charm_custom:"manual_review",
   nameplate_metal_only:"none",nameplate_small_stone_accents:"optional_stone",nameplate_pave_stone_set:"repeated_stone",nameplate_engraved_text:"none",nameplate_custom:"manual_review",
   stud_center_stone:"center_stone",stud_cluster:"multi_stone",stud_pave:"repeated_stone",stud_metal_only:"none",stud_pearl_bead:"center_stone",stud_custom:"manual_review",
   drop_single_stone:"center_stone",drop_multi_stone:"multi_stone",drop_chain:"none",drop_pearl_bead:"center_stone",drop_metal_only:"none",drop_custom:"manual_review",
   hoop_plain:"none",hoop_pave:"repeated_stone",hoop_stone_charm:"optional_stone",hoop_full_stone:"repeated_stone",hoop_custom:"manual_review",
   huggie_plain:"none",huggie_pave:"repeated_stone",huggie_stone_charm:"optional_stone",huggie_custom:"manual_review",cuff_plain:"none",cuff_pave:"repeated_stone",climber_with_stones:"repeated_stone",cuff_custom:"manual_review",
  };
  const derived=expected[field(b,"subStructure")]??expected[structure];
  if(derived)need(derived===logic,"structure",0,"所選款式與寶石配置不一致，請重新確認","Jewelry structure conflicts with stone arrangement");
  if(structure==="ring_eternity_band")need(field(b,"repeatedStoneCoverage")==="full_coverage","repeatedStoneCoverage",1,"滿圈排戒必須選擇全圈覆蓋；半圈請返回選擇多石戒","An eternity ring requires full coverage; choose a multi-stone ring for half coverage");
  if(structure==="necklace_station"){
   need(chosen(b,"stationType"),"stationType",1,"請確認站鑲種類","Confirm the station type");
   need(chosen(b,"stationSpacing"),"stationSpacing",1,"請確認站鑲間距","Confirm the station spacing");
  }
  if(logic==="optional_stone")need(!!field(b,"optionalStoneDirection"),"optionalStoneDirection",1,"請說明是否鑲石，或選擇由設計師建議","Say whether stones are wanted, or delegate to designer");
  if(logic==="center_stone")need(!!field(b,"focalStoneSize"),"focalStoneSize",1,"請填寫主石重量／尺寸，或選擇由設計師建議","Enter main stone weight/dimensions or request a designer recommendation");
 }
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
 for(const key of v3Conflicts(b)){
  const reason:Record<string,[string,string]>={ear_symmetry:["單隻或一對設定有衝突","Conflicting earring count"],attachment:["網球首飾需要可閉合的扣件","A tennis design needs a closable clasp"],clasp_stones:["扣件與扣面鑲石設定有衝突","Clasp and clasp-stone choices conflict"],bangle_opening:["手鐲類型與開口方式有衝突","Bangle type conflicts with the opening"],rows:["滿圈排戒與群鑲排列有衝突","Eternity ring conflicts with a clustered arrangement"],links:["同尺寸寶石與中央較大主石有衝突","Equal stones conflict with a larger centerpiece"],style_boundary:["配石要求與禁忌元素有衝突","Accent stones conflict with the stated restriction"]};
  const [zh,en]=reason[key]??["請確認互相衝突的選擇","Confirm the conflicting choices"];
  need(false,key,key==="style_boundary"?2:1,zh,en);
 }
 if(b.designAnswersV3!==undefined)for(const f of v3MissingFields(b))need(false,f.id,f.step,"請確認："+f.zh,"Confirm: "+f.en);
 return result;
}
export function formatIndividualStoneSize(b:Brief):string{
 const mode=field(b,"individualStoneSizeMode"),value=field(b,"individualStoneSize");
 return mode==="designer_recommend"?"Per-stone size delegated to designer; exact measurement pending":mode==="ct"&&value?"Per stone: "+value+" ct":mode==="mm"&&value?"Per stone dimensions: "+value+" mm":"Per-stone size to confirm";
}

