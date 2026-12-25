import { browserReturn } from '../../../../lib/server/prepare.mjs';
import { readDesignCreditMpgSettings } from '../../../../lib/server/design-credit-mpg-config';
export const runtime='nodejs';
export function POST(request:Request) {
 const settings=readDesignCreditMpgSettings();
 return settings ? browserReturn(request,settings.shopOrigin) : new Response(null,{status:404});
}
