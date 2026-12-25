import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
// Former public two-step upload allowed attachments by guessed brief identifiers.
// New submission validates original bytes and persists them server-side in one flow.
export async function POST(){
 return NextResponse.json({ok:false,message:"Submit reference images with the concept brief. Refresh the form before submitting."},{status:410,headers:{"Cache-Control":"no-store"}});
}
