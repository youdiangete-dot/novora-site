import {test,expect} from "@playwright/test";
import {buildFirstPreviewStructuredGenerationInput} from "../../lib/server/ai-sketch/first-preview-structured-input";
const ref="NOVORA-CB-20261222-TEST";
const base={pieceType:"ring",structure:"ring_multi_stone",stoneLogic:"multi_stone",multiStoneTypeMix:"lab_diamond",focalStoneColor:"white_colorless",multiStoneShapeMix:"benzene_hexagon",multiStoneSizeRelationship:"same_size_stones",repeatedStoneCoverage:"full_coverage",individualStoneSizeMode:"ct",individualStoneSize:"0.30",pieceFit:"HK 14",styleDirection:"gothic_dark"};
test("hexagonal full eternity ring retains multi-stone topology",()=>{
 const r=buildFirstPreviewStructuredGenerationInput({payload:{brief:base},publicReference:ref});
 expect(r.ok).toBe(true);
 if(!r.ok)return;
 expect(r.value.structuredBrief.stones.items[0].role).toBe("multiple repeated stones");
 expect(r.value.designSpec.stones.center_stone).toBe("none specified");
 expect(r.value.designSpec.stones.repeated_stones).toContain("hexagonal");
 expect(JSON.stringify(r.value.handSketchInstruction)).toContain("360-degree");
 expect(JSON.stringify(r.value.handSketchInstruction)).toContain("0.30 ct");
});
test("missing coverage or generic other fancy without description cannot dispatch",()=>{
 for(const patch of [{repeatedStoneCoverage:"not_sure"},{multiStoneShapeMix:"other_fancy_cut",multiStoneLayout:""}])
   expect(buildFirstPreviewStructuredGenerationInput({payload:{brief:{...base,...patch}},publicReference:ref}).ok).toBe(false);
});
