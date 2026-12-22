import { test, expect } from "@playwright/test";
import { remainingMemberPreviewSeconds } from "../../lib/member-history-window";
test("history cannot extend or reset the original 10 hour window",()=>{
 const at="2026-12-22T00:00:00.500Z";
 const start=Math.floor(Date.parse(at)/1000);
 expect(remainingMemberPreviewSeconds(at,start)).toBe(36000);
 expect(remainingMemberPreviewSeconds(at,start+35999)).toBe(1);
 expect(remainingMemberPreviewSeconds(at,start+36000)).toBe(0);
 expect(remainingMemberPreviewSeconds(at,start+37000)).toBe(0);
 expect(remainingMemberPreviewSeconds(at,start-1)).toBe(0);
 expect(remainingMemberPreviewSeconds("invalid",start)).toBe(0);
 expect(remainingMemberPreviewSeconds(null,start)).toBe(0);
});
