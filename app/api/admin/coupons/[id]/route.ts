import { asPositiveInt, database, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";

export async function PATCH(request:Request,context:{params:Promise<{id:string}>}){const denied=await guardAdmin(request);if(denied)return denied;const {id:raw}=await context.params,id=asPositiveInt(raw),body=await request.json().catch(()=>null) as Record<string,unknown>|null;if(!id||!body)return error("Cupom inválido.");const result=await database().prepare("UPDATE coupons SET active = ? WHERE id = ?").bind(body.active?1:0,id).run();if(!result.meta.changes)return error("Cupom não encontrado.",404);return json({ok:true})}
