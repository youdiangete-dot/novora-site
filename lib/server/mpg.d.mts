export type HostedPost = { action: string; method: 'POST'; fields: Record<string, string> };
export function createMpgSandbox(settings: {
 enabled: boolean; environment: string; merchantId: string; key: string; iv: string;
 shopOrigin: string; callbackOrigin: string;
}): {readNotice(bytes:Uint8Array):unknown;createHostedPost(input: {orderId: string; providerRef: string}): HostedPost};
