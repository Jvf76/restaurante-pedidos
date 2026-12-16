import { database, error, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";
import { dailySelection, listSideOptions, sideKind, sideKinds, sideLabels, type SideKind } from "@/lib/sides";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await guardAdmin(request); if (denied) return denied;
  const db = database();
  const [options, daily] = await Promise.all([listSideOptions(db), dailySelection(db)]);
  return json({ options, daily });
}

/** Adds a new rice or bean variety. */
export async function POST(request: Request) {
  const denied = await guardAdmin(request); if (denied) return denied;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const kind = sideKind(body?.kind), name = String(body?.name ?? "").trim().replace(/\s+/g, " ");
  if (!kind || !name || name.length > 60) return error("Informe o tipo e um nome de até 60 caracteres.");
  const db = database();
  const duplicate = await db.prepare("SELECT id FROM side_options WHERE kind = ? AND lower(name) = lower(?)").bind(kind, name).first();
  if (duplicate) return error("Essa variedade já está cadastrada.", 409);
  const result = await db.prepare("INSERT INTO side_options (kind, name, fixed, active, sort_order) VALUES (?, ?, 0, 1, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM side_options WHERE kind = ?))").bind(kind, name, kind).run();
  return json({ id: result.meta.last_row_id }, { status: 201 });
}

/**
 * Replaces today's alternative of one or both groups. A group can never be left without an alternative:
 * clearing is rejected, and the replacement is validated inside the same UPDATE so a concurrent pause or
 * delete of that option cannot slip in between the check and the write.
 */
export async function PUT(request: Request) {
  const denied = await guardAdmin(request); if (denied) return denied;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return error("Seleção inválida.");
  const ids: Record<SideKind, number | null> = { rice: null, bean: null };
  for (const kind of sideKinds) {
    if (body[kind] === undefined) continue;
    const id = Number(body[kind]);
    if (body[kind] === null || body[kind] === "" || !Number.isInteger(id) || id < 1) return error(`Escolha uma alternativa de ${sideLabels[kind]} ativa. O grupo não pode ficar sem alternativa.`);
    ids[kind] = id;
  }
  if (ids.rice === null && ids.bean === null) return error("Informe a alternativa do dia.");
  const db = database();
  const valid = (param: string, kind: SideKind) => `(${param} IS NULL OR EXISTS (SELECT 1 FROM side_options WHERE id = ${param} AND kind = '${kind}' AND fixed = 0 AND active = 1))`;
  const result = await db.prepare(`UPDATE restaurant_settings SET daily_rice_option_id = COALESCE(?1, daily_rice_option_id), daily_bean_option_id = COALESCE(?2, daily_bean_option_id), updated_at = CURRENT_TIMESTAMP WHERE id = 1 AND ${valid("?1", "rice")} AND ${valid("?2", "bean")}`).bind(ids.rice, ids.bean).run();
  if (!result.meta.changes) return error("Escolha uma alternativa ativa do mesmo grupo.", 409);
  return json({ daily: await dailySelection(db) });
}
