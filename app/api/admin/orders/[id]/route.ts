import { asPositiveInt, database, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";
import { notifyOrder } from "@/lib/whatsapp";

const allowed = new Set(["received", "preparing", "ready", "out_for_delivery", "completed", "cancelled"]);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied=await guardAdmin(request);if(denied)return denied;
  const { id: rawId } = await context.params;
  const id = asPositiveInt(rawId);
  const body = await request.json().catch(() => null) as { status?: string } | null;
  if (!id || !body?.status || !allowed.has(body.status)) return error("Situação do pedido inválida.");
  const db = database();
  const result = await db.prepare("UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(body.status, id).run();
  if (!result.meta.changes) return error("Pedido não encontrado.", 404);
  await db.prepare("INSERT INTO order_status_history (order_id, status) VALUES (?, ?)").bind(id, body.status).run();
  const whatsapp=body.status==="out_for_delivery"?await notifyOrder(id,"out_for_delivery"):null;
  return json({ ok: true, status: body.status, whatsapp });
}
