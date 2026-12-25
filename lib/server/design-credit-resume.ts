interface ResumeDependencies {
 enabled(): boolean;
 member(req: Request): Promise<{id:string}|null>;
 read(member:string,order:string): Promise<{state:"pending"|"settled";draft:Record<string,unknown>}|null>;
}
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function send(status:number,data:object) {
 return Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","Referrer-Policy":"no-referrer"}});
}
export function designCreditResume(d:ResumeDependencies) {
 return async (req:Request) => {
  if(!d.enabled()) return send(404,{code:"not_available"});
  if(req.method!=="GET") return send(405,{code:"method_not_allowed"});
  try {
   const member=await d.member(req);
   if(!member) return send(401,{code:"membership_required"});
   const order=new URL(req.url).searchParams.get("order");
   if(!order||!uuid.test(order)) return send(400,{code:"invalid_order"});
   const result=await d.read(member.id,order);
   return result ? send(200,{state:result.state,draft:result.draft}) : send(404,{code:"order_not_found"});
  } catch { return send(503,{code:"unavailable"}); }
 };
}
