import { asPositiveInt, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";
import { notifyOrder, type WhatsAppKind } from "@/lib/whatsapp";

export async function POST(request:Request,context:{params:Promise<{id:string}>}){
  const denied=await guardAdmin(request);if(denied)return denied;
  const{id:raw}=await context.params,id=asPositiveInt(raw),body=await request.json().catch(()=>null) as {kind?:WhatsAppKind}|null;
  if(!id||!body?.kind||!["confirmation","out_for_delivery"].includes(body.kind))return error("Notificação inválida.");
  const result=await notifyOrder(id,body.kind);
  return json({whatsapp:result},{status:result.status==="failed"?502:200});
}
