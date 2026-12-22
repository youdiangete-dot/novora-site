import {test,expect} from "@playwright/test";
import {buildFirstPreviewStructuredGenerationInput as build} from "../../lib/server/ai-sketch/first-preview-structured-input";
test("tennis bracelet closed worn view and opposite clasp ends",()=>{
 const r=build({publicReference:"NOVORA-CB-20261222-TEST",payload:{brief:{pieceType:"bracelet_bangle",structure:"bracelet_tennis",stoneLogic:"repeated_stone",multiStoneTypeMix:"lab_diamond",multiStoneShapeMix:"cushion",multiStoneSizeRelationship:"same_size_stones",individualStoneSizeMode:"ct",individualStoneSize:"0.30",pieceFit:"16.5 cm"}}});
 expect(r.ok).toBe(true);if(!r.ok)return;const ink=JSON.stringify(r.value.handSketchInstruction);
 expect(ink).toContain("one continuous flexible linked loop");
 expect(ink).toContain("complementary clasp components at opposite ends");expect(ink).toContain("No open gap anywhere");
});
