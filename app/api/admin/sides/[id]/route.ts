import { asPositiveInt, database, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";

type Side = { id: number; kind: string; name: string; fixed: number; active: number };
const SELECTED = "EXISTS (SELECT 1 FROM restaurant_settings WHERE id = 1 AND (daily_rice_option_id = ?1 OR daily_bean_option_id = ?1))";
const inUse = () => error("Esta é a alternativa do dia. Escolha outra alternativa antes de pausar ou excluir.", 409);

async function findEditable(rawId: string) {
  const id = asPositiveInt(rawId);
  if (!id) return { failure: error("Variedade inválida.") };
  const side = await database().prepare("SELECT id, kind, name, fixed, active FROM side_options WHERE id = ?").bind(id).first<Side>();
  if (!side) return { failure: error("Variedade não encontrada.", 404) };
  if (side.fixed) return { failure: error("Arroz branco e feijão de caldo são fixos e não podem ser alterados.", 409) };
  return { side };
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(request); if (denied) return denied;
  // Read the body before any early return so the connection stays reusable.
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const { side, failure } = await findEditable((await context.params).id);
  if (!side) return failure;
  if (!body) return error("Variedade inválida.");
  const name = body.name === undefined ? side.name : String(body.name).trim().replace(/\s+/g, " ");
  if (!name || name.length > 60) return error("Informe um nome de até 60 caracteres.");
  const active = body.active === undefined ? Boolean(side.active) : Boolean(body.active);
  const db = database();
  const duplicate = await db.prepare("SELECT id FROM side_options WHERE kind = ? AND lower(name) = lower(?) AND id <> ?").bind(side.kind, name, side.id).first();
  if (duplicate) return error("Essa variedade já está cadastrada.", 409);
  // Pausing is refused atomically while the option is today's alternative.
  const result = await db.prepare(`UPDATE side_options SET name = ?2, active = ?3 WHERE id = ?1 AND fixed = 0${active ? "" : ` AND NOT ${SELECTED}`}`).bind(side.id, name, active ? 1 : 0).run();
  if (!result.meta.changes) return active ? error("Variedade não encontrada.", 404) : inUse();
  return json({ ok: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await guardAdmin(request); if (denied) return denied;
  const { side, failure } = await findEditable((await context.params).id);
  if (!side) return failure;
  const result = await database().prepare(`DELETE FROM side_options WHERE id = ?1 AND fixed = 0 AND NOT ${SELECTED}`).bind(side.id).run();
  if (!result.meta.changes) return inUse();
  return json({ ok: true });
}
