import { database, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";

export async function PATCH(request: Request) {
  const denied=await guardAdmin(request);if(denied)return denied;
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;
  if(!body)return error("Configuração inválida.");
  const current=await database().prepare("SELECT * FROM restaurant_settings WHERE id = 1").first<Record<string,unknown>>();
  if(!current)return error("Restaurante não encontrado.",404);
  const payments=Array.isArray(body.paymentMethods)?body.paymentMethods.filter(value=>["pix","credit","debit","cash"].includes(String(value))):JSON.parse(String(current.payment_methods));
  if(!payments.length)return error("Mantenha ao menos uma forma de pagamento.");
  await database().prepare("UPDATE restaurant_settings SET is_open = ?, estimated_min_minutes = ?, estimated_max_minutes = ?, pickup_min_minutes = ?, pickup_max_minutes = ?, payment_methods = ?, loyalty_enabled = ?, loyalty_points_per_real = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1").bind(body.isOpen===undefined?current.is_open:body.isOpen?1:0,Number(body.estimatedMinMinutes??current.estimated_min_minutes),Number(body.estimatedMaxMinutes??current.estimated_max_minutes),Number(body.pickupMinMinutes??current.pickup_min_minutes),Number(body.pickupMaxMinutes??current.pickup_max_minutes),JSON.stringify(payments),body.loyaltyEnabled===undefined?current.loyalty_enabled:body.loyaltyEnabled?1:0,Math.max(1,Number(body.loyaltyPointsPerReal??current.loyalty_points_per_real))).run();
  return json({ok:true});
}
