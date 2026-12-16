import { asPositiveInt, database, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request:Request) {
  const denied=await guardAdmin(request);if(denied)return denied;
  const result = await database().prepare("SELECT p.id, p.category_id AS categoryId, c.name AS category, p.name, p.description, p.price_cents AS priceCents, p.compare_at_price_cents AS compareAtPriceCents, p.image_url AS imageUrl, p.visual, p.available, p.sort_order AS sortOrder, p.daily_sides_enabled AS dailySidesEnabled FROM products p JOIN categories c ON c.id = p.category_id ORDER BY c.sort_order, p.sort_order, p.name").all();
  return json({ products: result.results });
}

export async function POST(request: Request) {
  const denied=await guardAdmin(request);if(denied)return denied;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body.name !== "string" || !body.name.trim()) return error("Informe o nome do produto.");
  const categoryId = asPositiveInt(body.categoryId);
  const priceCents = asPositiveInt(body.priceCents);
  if (!categoryId || !priceCents) return error("Categoria e preço precisam ser válidos.");
  const result = await database().prepare("INSERT INTO products (category_id, name, description, price_cents, compare_at_price_cents, image_url, visual, available, sort_order, daily_sides_enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(categoryId, body.name.trim(), String(body.description ?? "").trim(), priceCents, Number(body.compareAtPriceCents) > priceCents ? Number(body.compareAtPriceCents) : null, body.imageUrl || null, String(body.visual || "linear-gradient(145deg,#ddad62,#85512d)"), body.available === false ? 0 : 1, Number(body.sortOrder || 0), body.dailySidesEnabled === true ? 1 : 0).run();
  return json({ id: result.meta.last_row_id }, { status: 201 });
}
