import { test, expect } from "@playwright/test";
import { getIntakeIssues } from "../../lib/design-intake-completeness";
import { getV3Fields,delegateUnansweredDesignFields } from "../../lib/design-intake-v3";
const answer=(value:string)=>({status:"confirmed" as const,value});
function fixture(b:Record<string,unknown>){return {...b,designAnswersV3:delegateUnansweredDesignFields(getV3Fields(b), (b.designAnswersV3??{}) as Parameters<typeof delegateUnansweredDesignFields>[1])}}
const repeated={multiStoneTypeMix:"lab_diamond",multiStoneShapeMix:"round",multiStoneSizeRelationship:"same_size_stones",individualStoneSizeMode:"ct",individualStoneSize:"0.30"};
test("tennis clasp and stone count choices remain coherent",()=>{
 const b=fixture({pieceType:"bracelet_bangle",structure:"bracelet_tennis",stoneLogic:"repeated_stone",...repeated,pieceFit:"16.5 cm",designAnswersV3:{attachment:answer("hidden_box"),clasp_stones:answer("set")}});
 expect(getIntakeIssues(b)).toEqual([]);
 for(const [field,value] of [["attachment","none"],["clasp_stones","none"],["links","center accent stone, balanced articulated links"]]) {
  expect(getIntakeIssues({...b,designAnswersV3:{...b.designAnswersV3,[field]:answer(value)}}).map(x=>x.field)).toContain(field);
 }
});
test("eternity full coverage, central gemstone dimensions and cuff opening are hard constraints",()=>{
 const r=fixture({pieceType:"ring",structure:"ring_eternity_band",stoneLogic:"repeated_stone",...repeated,repeatedStoneCoverage:"full_coverage"});
 expect(getIntakeIssues(r)).toEqual([]);
 expect(getIntakeIssues({...r,repeatedStoneCoverage:"half_coverage"}).map(i=>i.field)).toContain("repeatedStoneCoverage");
 const c=fixture({pieceType:"ring",structure:"ring_center_stone",stoneLogic:"center_stone",focalStoneType:"lab_diamond",focalStoneShape:"oval",focalStoneSize:"designer_recommend"});
 expect(getIntakeIssues(c)).toEqual([]);
 expect(getIntakeIssues({...c,focalStoneSize:""}).map(i=>i.field)).toContain("focalStoneSize");
 const cuff=fixture({pieceType:"bracelet_bangle",structure:"bracelet_cuff",subStructure:"cuff_metal_only",stoneLogic:"none",designAnswersV3:{bangle_opening:answer("closed bangle")}});
 expect(getIntakeIssues(cuff).map(i=>i.field)).toContain("bangle_opening");
});
