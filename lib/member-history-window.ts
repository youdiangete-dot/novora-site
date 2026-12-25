// A member may reopen a previously submitted preview, but never extend its original window.
export const MEMBER_PREVIEW_WINDOW_SECONDS=36000;
export function remainingMemberPreviewSeconds(createdAt: unknown, nowSeconds: number): number {
  if(typeof createdAt!=="string" || !Number.isSafeInteger(nowSeconds) || nowSeconds<0) return 0;
  const stamp=Date.parse(createdAt);
  if(!Number.isFinite(stamp)) return 0;
  const submitted=Math.floor(stamp/1000);
  if(submitted>nowSeconds) return 0;
  return Math.max(0, Math.min(MEMBER_PREVIEW_WINDOW_SECONDS, submitted+MEMBER_PREVIEW_WINDOW_SECONDS-nowSeconds));
}
