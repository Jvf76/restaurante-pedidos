import { activateAdmin, guardAdmin } from "@/lib/admin-auth";
import { json } from "@/lib/database";

export async function GET(request:Request){const denied=await guardAdmin(request);return denied||json({active:true})}
export async function POST(request:Request){const body=await request.json().catch(()=>null) as {code?:string}|null;return activateAdmin(request,String(body?.code||""))}
