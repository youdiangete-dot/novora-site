const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const limit = 60000;
const object = (v: unknown): Record<string, unknown> | null =>
  !!v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
interface Member { id: string; email: string }
type Draft = { id: string; revision: string };
import type { HostedPost } from "./mpg.mjs";
interface Order { orderId: string; state: "pending" | "settled"; draft?: Draft; amountTwd?: number; checkoutAvailable?: boolean; hostedPost?: HostedPost }
interface Dependencies {
  enabled(): boolean;
  member(req: Request): Promise<Member | null>;
  id(): string;
  validate(payload: unknown): { valid: boolean };
  save(member: string, id: string, revision: string, payload: Record<string, unknown>): Promise<boolean>;
  begin(member: Member, draft: Draft, sku: string, origin: string): Promise<Order | null>;
  status(member: Member, orderId: string): Promise<Order | null>;
}
const out = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
async function body(req: Request) {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get("content-type") ?? "") || !req.body) return null;
  const reader = req.body.getReader(), decoder = new TextDecoder();
  let bytes = 0, str = "";
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) { await reader.cancel(); return null; }
    str += decoder.decode(value, {stream:true});
  }
  try { return object(JSON.parse(str + decoder.decode())); } catch { return null; }
}
export function designCreditHttp(d: Dependencies) {
  const wrap = (run: (r: Request, m: Member) => Promise<Response>) => async (r: Request) => {
    if (!d.enabled()) return out(404, {code:"not_available"});
    if (r.method === "POST" && r.headers.get("origin") !== new URL(r.url).origin)
      return out(403, {code:"invalid_origin"});
    try {
      const member = await d.member(r);
      if (!member) return out(401, {code:"membership_required"});
      return await run(r, member);
    } catch { return out(503, {code:"unavailable"}); }
  };
  return {
    POST: wrap(async (r,m) => {
      const b = await body(r);
      if (!b) return out(400,{code:"invalid_request"});
      if (b.action === "snapshot") {
        const p = object(b.payload);
        if (!p || !d.validate(p).valid) return out(400,{code:"invalid_draft"});
        const email = p.customerEmail ?? object(p.contact)?.customerEmail;
        if (typeof email !== "string" || email.trim().toLowerCase() !== m.email)
          return out(403,{code:"member_email_mismatch"});
        const id = d.id(), revision = d.id();
        if (!await d.save(m.id,id,revision,p)) return out(409,{code:"snapshot_conflict"});
        return out(201,{draftId:id,revision});
      }
      if (b.action === "prepare" && typeof b.draftId === "string" && uuid.test(b.draftId) &&
        typeof b.revision === "string" && uuid.test(b.revision) && b.sku === "design-one-v1") {
        const o = await d.begin(m,{id:b.draftId,revision:b.revision},b.sku,new URL(r.url).origin);
        if (!o) return out(404,{code:"draft_not_found"});
        // Never permit an enabled response without its hosted POST payload.
        return out(200,{orderId:o.orderId,amountTwd:o.amountTwd,state:o.state,checkoutAvailable:o.checkoutAvailable === true && Boolean(o.hostedPost),
          ...(o.checkoutAvailable === true && o.hostedPost ? {hostedPost:o.hostedPost} : {})});
      }
      return out(400,{code:"invalid_request"});
    }),
    GET: wrap(async (r,m) => {
      const key = new URL(r.url).searchParams.get("order");
      if (!key || !uuid.test(key)) return out(400,{code:"invalid_order"});
      const o = await d.status(m,key);
      if (!o) return out(404,{code:"order_not_found"});
      return out(200,{orderId:o.orderId,state:o.state,draft:o.draft
        ? {id:o.draft.id,revision:o.draft.revision} : undefined});
    }),
  };
}
