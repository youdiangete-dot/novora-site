import {createMpgSandbox} from '../../../../../lib/server/mpg.mjs';
import {createNoticeHandler} from '../../../../../lib/server/settle.mjs';
import {createSandboxIngress} from '../../../../../lib/server/ingress.mjs';
import {readDesignCreditMpgSettings} from '../../../../../lib/server/design-credit-mpg-config';
import {findSandboxOrderForVerifiedNotice} from '../../../../../lib/server/design-credit-provider-reference';
import {creditCheckoutRepository} from '../../../../../lib/server/design-credit-repository';
export const runtime='nodejs';
export async function POST(request:Request) {
  const cfg=readDesignCreditMpgSettings();
  if(!cfg) return new Response(null,{status:404});
  const adapter=createMpgSandbox(cfg);
  const processVerifiedProviderNotice=createNoticeHandler({adapter,findOrder:findSandboxOrderForVerifiedNotice,settle:creditCheckoutRepository.settleAndPostGrant});
  return createSandboxIngress({enabled:true,origin:cfg.callbackOrigin,processVerifiedProviderNotice})(request);
}
