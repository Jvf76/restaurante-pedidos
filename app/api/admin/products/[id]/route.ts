import { asPositiveInt, database, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied=await guardAdmin(request);if(denied)return denied;
  const { id: rawId } = await context.params;
  const id = asPositiveInt(rawId);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!id || !body) return error("Produto inválido.");
  const current = await database().prepare("SELECT * FROM products WHERE id = ?").bind(id).first<Record<string, unknown>>();
  if (!current) return error("Produto não encontrado.", 404);
  const categoryId = asPositiveInt(body.categoryId ?? current.category_id);
  const priceCents = asPositiveInt(body.priceCents ?? current.price_cents);
  const name = String(body.name ?? current.name).trim();
  if (!categoryId || !priceCents || !name) return error("Nome, categoria e preço precisam ser válidos.");
  const compareAt = Number(body.compareAtPriceCents ?? current.compare_at_price_cents ?? 0);
  await database().prepare("UPDATE products SET category_id = ?, name = ?, description = ?, price_cents = ?, compare_at_price_cents = ?, image_url = ?, visual = ?, available = ?, sort_order = ?, daily_sides_enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(categoryId, name, String(body.description ?? current.description ?? "").trim(), priceCents, compareAt > priceCents ? compareAt : null, body.imageUrl ?? current.image_url ?? null, String(body.visual ?? current.visual), body.available === undefined ? current.available : body.available ? 1 : 0, Number(body.sortOrder ?? current.sort_order ?? 0), body.dailySidesEnabled === undefined ? current.daily_sides_enabled : body.dailySidesEnabled ? 1 : 0, id).run();
  return json({ ok: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied=await guardAdmin(request);if(denied)return denied;
  const { id: rawId } = await context.params;
  const id = asPositiveInt(rawId);
  if (!id) return error("Produto inválido.");
  const result = await database().prepare("DELETE FROM products WHERE id = ?").bind(id).run();
  if (!result.meta.changes) return error("Produto não encontrado.", 404);
  return json({ ok: true });
}
