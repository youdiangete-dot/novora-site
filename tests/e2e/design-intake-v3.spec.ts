import {test,expect} from "@playwright/test";
import {getV3Fields,v3MissingFields,v3GenerationNotes} from "../../lib/design-intake-v3";
import {buildFirstPreviewStructuredGenerationInput as build} from "../../lib/server/ai-sketch/first-preview-structured-input";
test("V3 verifies actual product-specific fields and preserves values without unrelated motif",()=>{
 const brief={pieceType:"bracelet_bangle",structure:"bracelet_tennis",stoneLogic:"repeated_stone",multiStoneTypeMix:"lab_diamond",multiStoneShapeMix:"round",multiStoneSizeRelationship:"same_size_stones",individualStoneSizeMode:"ct",individualStoneSize:"0.30",repeatedStoneCoverage:"full_coverage",pieceFit:"16.5 cm",metalDirection:"18k_gold",goldColor:"yellow gold"};
 const explicit:Record<string,string>={attachment:"hidden_box",clasp_stones:"set",links:"articulated links, six-stone horizontal cross",style_element:"minimal form"};
 const designAnswersV3=Object.fromEntries(getV3Fields(brief).filter(f=>f.required).map(f=>[f.id,explicit[f.id]?{status:"confirmed",value:explicit[f.id]}:{status:"designer_recommend",value:""}]));
 const b={...brief,designAnswersV3};
 expect(v3MissingFields(b)).toHaveLength(0);
 expect(v3GenerationNotes(b).confirmed.join(" ")).toContain("Hidden box clasp");
 const r=build({payload:{brief:b},publicReference:"NOVORA-CB-20261222-TEST"}); expect(r.ok).toBe(true);if(!r.ok)return;
 const json=JSON.stringify(r.value.handSketchInstruction);
 expect(json).toContain("Stone-set clasp face");
 expect(json).toContain("six-stone horizontal cross");
 expect(json).toContain("0.30 ct");
 expect(json).not.toContain("mouse eyes");
});
