import "server-only";
import { randomUUID } from "node:crypto";
import { membershipEnvironmentBound } from "./membership-session";
import { createSupabaseAdminClientOrNull } from "./supabase";

const TABLE = "novora_member_daily_sketch";
type State = "delivered" | "returned";
function admin() {
  if (!membershipEnvironmentBound()) throw Error("Member preview database binding not verified");
  const client = createSupabaseAdminClientOrNull();
  if (!client) throw Error("Member ledger unavailable");
  return client;
}
export async function reserveMemberSketch(memberId: string, ownerTest = false) {
  const attemptId = randomUUID();
  const { data, error } = await admin().rpc(ownerTest ? "novora_reserve_owner_test_sketch" : "novora_reserve_member_daily_sketch", {
    p_member_id: memberId, p_attempt_id: attemptId,
  });
  if (error || typeof data !== "boolean") throw Error("Member reservation unavailable");
  return data ? attemptId : null;
}
export async function bindMemberSketch(attemptId: string, briefId: string) {
  const { data, error } = await admin().from(TABLE).update({ brief_id: briefId })
    .eq("attempt_id", attemptId).eq("state", "reserved").is("brief_id", null)
    .select("attempt_id").maybeSingle();
  if (error || data?.attempt_id !== attemptId) throw Error("Member reservation not bound");
}
export async function hasMemberSketchReservation(briefId: string) {
  const { data, error } = await admin().from(TABLE).select("state").eq("brief_id", briefId).maybeSingle();
  if (error) throw Error("Member reservation lookup unavailable");
  return data?.state === "reserved" || data?.state === "delivered";
}
export async function settleMemberSketch(key: { attemptId: string } | { briefId: string }, state: State) {
  const identity = "attemptId" in key ? ["attempt_id", key.attemptId] : ["brief_id", key.briefId];
  const { error } = await admin().from(TABLE).update({ state }).eq(identity[0], identity[1]).eq("state", "reserved");
  if (error) throw Error("Member settlement unavailable");
}
