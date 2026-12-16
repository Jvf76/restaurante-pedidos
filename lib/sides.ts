export type SideKind = "rice" | "bean";
export type SideOption = { id: number; kind: SideKind; name: string; fixed: boolean; active: boolean; sortOrder: number };
export type DailySides = { rice: SideOption[]; bean: SideOption[] };

export const sideKinds: SideKind[] = ["rice", "bean"];
export const sideLabels: Record<SideKind, string> = { rice: "arroz", bean: "feijão" };

type SideRow = { id: number; kind: SideKind; name: string; fixed: number; active: number; sortOrder: number };

export async function listSideOptions(db: D1Database) {
  const rows = await db.prepare("SELECT id, kind, name, fixed, active, sort_order AS sortOrder FROM side_options ORDER BY kind, fixed DESC, sort_order, name").all<SideRow>();
  return rows.results.map(row => ({ ...row, fixed: Boolean(row.fixed), active: Boolean(row.active) }));
}

export async function dailySelection(db: D1Database) {
  const row = await db.prepare("SELECT daily_rice_option_id AS rice, daily_bean_option_id AS bean FROM restaurant_settings WHERE id = 1").first<{ rice: number | null; bean: number | null }>();
  return { rice: row?.rice ?? null, bean: row?.bean ?? null };
}

/** Choices a customer may pick today: the fixed option(s) plus the active daily alternative of each group. */
export async function loadDailySides(db: D1Database): Promise<DailySides> {
  const [options, selection] = await Promise.all([listSideOptions(db), dailySelection(db)]);
  const pick = (kind: SideKind) => options.filter(option => option.kind === kind && option.active && (option.fixed || option.id === selection[kind]));
  return { rice: pick("rice"), bean: pick("bean") };
}

export function sideKind(value: unknown): SideKind | null {
  return value === "rice" || value === "bean" ? value : null;
}
