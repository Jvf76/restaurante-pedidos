// ORD-002 database scenarios on disposable D1 directories (OS temp dir). Run from the repository root after `npm run build`: node scripts/daily-sides-db-scenarios.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let failures = 0;
const check = (label, ok, detail) => { console.log(`${ok ? "PASS" : "FAIL"} ${label}${ok ? "" : " → " + JSON.stringify(detail)}`); if (!ok) failures++ };
const migrations = ["0000_great_absorbing_man", "0001_complete_ordering", "0002_whatsapp_notifications", "0003_daily_sides", "0004_daily_sides_defaults"].map(n => `drizzle/${n}.sql`);
const db = () => {
  const dir = mkdtempSync(join(tmpdir(), "ord002-d1-"));
  const run = args => execFileSync(process.execPath, ["--import", "./scripts/sites-env.mjs", "./node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", "--local", "--config", "dist/server/wrangler.json", "--persist-to", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return {
    file: f => run(["--file", f]),
    sql: c => run(["--command", c]),
    q: c => JSON.parse(run(["--json", "--command", c])).at(-1).results,
    qa: c => JSON.parse(run(["--json", "--command", c])).map(r => r.results),
    drop: () => rmSync(dir, { recursive: true, force: true }),
  };
};
const invariant = d => {
  const sides = d.q("SELECT id, kind, fixed, active FROM side_options");
  const s = d.q("SELECT daily_rice_option_id r, daily_bean_option_id b FROM restaurant_settings WHERE id = 1")[0];
  const ok = kind => sides.filter(o => o.kind === kind && o.fixed && o.active).length === 1 && sides.some(o => o.kind === kind && !o.fixed && o.active && o.id === s?.[kind === "rice" ? "r" : "b"]);
  return { ok: Boolean(s) && ok("rice") && ok("bean"), s };
};
// One Wrangler call for the whole snapshot (each call starts a process). Settings include every column.
const snapshotQueries = {
  settings: "SELECT * FROM restaurant_settings",
  categories: "SELECT * FROM categories ORDER BY id",
  products: "SELECT id, category_id, name, price_cents, compare_at_price_cents, available, daily_sides_enabled FROM products ORDER BY id",
  groups: "SELECT * FROM product_option_groups ORDER BY id", options: "SELECT * FROM product_options ORDER BY id",
  relations: "SELECT * FROM product_relations ORDER BY product_id, related_product_id", coupons: "SELECT * FROM coupons ORDER BY id",
  zones: "SELECT * FROM delivery_zones ORDER BY id", hours: "SELECT * FROM opening_hours ORDER BY id",
  sides: "SELECT id, kind, name, fixed, active FROM side_options ORDER BY id",
  orders: "SELECT * FROM orders ORDER BY id", items: "SELECT * FROM order_items ORDER BY id",
  seed: "SELECT state FROM demo_seed_state",
};
const snapshot = d => { const rows = d.qa(Object.values(snapshotQueries).join("; ")); return JSON.stringify(Object.fromEntries(Object.keys(snapshotQueries).map((k, i) => [k, rows[i]]))) };

// A. Fresh demo bootstrap, then manager edits survive reseed and re-running 0004.
{
  const d = db();
  for (const f of migrations) d.file(f); d.file("db/seed.sql");
  const p = d.q("SELECT COUNT(*) n, SUM(daily_sides_enabled) e, (SELECT compare_at_price_cents FROM products WHERE id = 1) promo FROM products")[0];
  check("A fresh: 12 demo products, 2 eligible, promo 3690", p.n === 12 && p.e === 2 && p.promo === 3690, p);
  check("A fresh: exactly one fixed + one valid alternative per group", invariant(d).ok, invariant(d));
  check("A fresh: demo store details applied", d.q("SELECT phone, minimum_order_cents m FROM restaurant_settings")[0].m === 2000);
  check("A fresh: 6 side options", d.q("SELECT COUNT(*) n FROM side_options")[0].n === 6);
  d.sql("UPDATE products SET compare_at_price_cents = 5490, daily_sides_enabled = 0 WHERE id = 1; DELETE FROM products WHERE id = 12; DELETE FROM side_options WHERE name = 'Arroz integral'; UPDATE restaurant_settings SET daily_bean_option_id = (SELECT id FROM side_options WHERE name = 'Feijão preto'); DELETE FROM coupons WHERE id = 2;");
  const before = snapshot(d);
  d.file("db/seed.sql"); d.file("drizzle/0004_daily_sides_defaults.sql"); d.file("db/seed.sql");
  check("A reseed + 0004 rerun preserve manager edits and deletions", snapshot(d) === before, { before: JSON.parse(before).products.length, after: JSON.parse(snapshot(d)).products.length });
  d.drop();
}

// B. Customized 0000–0002 database (with and without a settings row), upgrade without seed, then an accidental seed.
for (const withSettings of [true, false]) {
  const d = db(), tag = withSettings ? "B1 custom with settings" : "B2 custom without settings";
  for (const f of migrations.slice(0, 3)) d.file(f);
  d.sql(`${withSettings ? "INSERT INTO restaurant_settings (id, name, phone, minimum_order_cents) VALUES (1, 'Casa Real', '(21) 3333-0000', 1500);" : ""}
INSERT INTO categories (id, name, sort_order) VALUES (1, 'Pratos do chef', 1), (9, 'Bebidas reais', 2);
INSERT INTO products (id, category_id, name, description, price_cents, compare_at_price_cents, sort_order) VALUES (1, 1, 'Prato Real Um', 'Personalizado', 4990, 5890, 1), (2, 1, 'Prato Real Dois', 'Personalizado', 3500, NULL, 2), (40, 9, 'Suco Real', 'Controle', 800, 950, 3);
INSERT INTO product_option_groups (id, product_id, name, required, min_selections, max_selections, sort_order) VALUES (1, 40, 'Tamanho', 1, 1, 1, 1);
INSERT INTO product_options (id, group_id, name, price_delta_cents) VALUES (1, 1, '300 ml', 0), (2, 1, '500 ml', 300);
INSERT INTO orders (id, public_code, customer_name, customer_phone, fulfillment_type, payment_method, subtotal_cents, total_cents, status) VALUES (7, 'REAL7', 'Cliente Real', '21999990000', 'pickup', 'Pix', 4990, 4990, 'completed');
INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity, selected_options) VALUES (7, 1, 'Prato Real Um', 4990, 1, '[]');`);
  const legacy = () => ({ categories: d.q("SELECT * FROM categories ORDER BY id"), products: d.q("SELECT id, category_id, name, price_cents, compare_at_price_cents, available FROM products ORDER BY id"), groups: d.q("SELECT * FROM product_option_groups ORDER BY id"), options: d.q("SELECT * FROM product_options ORDER BY id"), relations: d.q("SELECT * FROM product_relations ORDER BY product_id, related_product_id"), coupons: d.q("SELECT * FROM coupons ORDER BY id"), orders: d.q("SELECT * FROM orders ORDER BY id"), items: d.q("SELECT id, order_id, product_id, product_name, unit_price_cents, quantity, note, selected_options FROM order_items ORDER BY id") });
  const before = legacy();
  d.file("drizzle/0003_daily_sides.sql"); d.file("drizzle/0004_daily_sides_defaults.sql");
  const after = JSON.parse(snapshot(d)), now = legacy();
  const keys = Object.keys(before);
  check(`${tag}: upgrade preserves products 1/2/40, promos, option groups and history`, before.products.length === 3 && keys.every(k => JSON.stringify(now[k]) === JSON.stringify(before[k])), keys.filter(k => JSON.stringify(now[k]) !== JSON.stringify(before[k])));
  check(`${tag}: no product enabled automatically`, after.products.every(p => p.daily_sides_enabled === 0));
  check(`${tag}: invariant initialized without demo seed`, invariant(d).ok, invariant(d));
  if (withSettings) check(`${tag}: store settings untouched`, after.settings[0].name === "Casa Real" && after.settings[0].minimum_order_cents === 1500, after.settings);
  const upgraded = snapshot(d);
  d.file("db/seed.sql");
  check(`${tag}: accidental seed is a no-op`, snapshot(d) === upgraded);
  d.drop();
}

// C. Database already on 0003 (old seed state) with missing/invalid selections recovers via 0004 without touching valid ones.
{
  const d = db();
  for (const f of migrations.slice(0, 4)) d.file(f);
  d.sql(`INSERT INTO restaurant_settings (id, name) VALUES (1, 'Antigo 0003');
INSERT INTO side_options (id, kind, name, fixed, active, sort_order) VALUES (3, 'rice', 'Arroz à grega', 0, 0, 1), (4, 'rice', 'Arroz integral', 0, 0, 2), (5, 'bean', 'Feijão tropeiro', 0, 1, 1), (6, 'bean', 'Feijão preto', 0, 1, 2);
UPDATE restaurant_settings SET daily_rice_option_id = NULL, daily_bean_option_id = 6;`);
  d.file("drizzle/0004_daily_sides_defaults.sql");
  const s = d.q("SELECT daily_rice_option_id r, daily_bean_option_id b FROM restaurant_settings")[0];
  check("C recovery: missing rice reactivates an existing alternative (no new row)", s.r === 3 && d.q("SELECT COUNT(*) n FROM side_options WHERE kind = 'rice'")[0].n === 3, s);
  check("C recovery: valid bean selection kept", s.b === 6, s);
  check("C recovery: invariant holds", invariant(d).ok, invariant(d));
  d.sql("UPDATE restaurant_settings SET daily_bean_option_id = 999;");
  d.file("drizzle/0004_daily_sides_defaults.sql");
  check("C recovery: dangling bean id replaced by a valid alternative", invariant(d).ok, invariant(d));
  const before = snapshot(d); d.file("drizzle/0004_daily_sides_defaults.sql"); d.file("db/seed.sql");
  check("C recovery: re-running 0004 and seed changes nothing", snapshot(d) === before);
  d.drop();
}
// D. Empty but configured stores: any manager change to settings, menu-adjacent tables or side options blocks the demo seed.
const configured = {
  "D1 closed store with minimum 7777 (QA repro)": "UPDATE restaurant_settings SET is_open = 0, minimum_order_cents = 7777;",
  "D2 only payment methods changed": "UPDATE restaurant_settings SET payment_methods = '[\"pix\"]';",
  "D3 only loyalty disabled": "UPDATE restaurant_settings SET loyalty_enabled = 0;",
  "D4 only a delivery zone": "INSERT INTO delivery_zones (name, fee_cents) VALUES ('Bairro Real', 650);",
  "D5 only opening hours": "INSERT INTO opening_hours (weekday, start_minute, end_minute) VALUES (1, 600, 900);",
  "D6 only a coupon": "INSERT INTO coupons (code, type, value) VALUES ('REAL5', 'fixed', 500);",
  "D7 only a custom side variety": "INSERT INTO side_options (kind, name, fixed, active, sort_order) VALUES ('rice', 'Arroz carreteiro', 0, 1, 5);",
  "D8 only a default variety paused": "UPDATE side_options SET active = 0 WHERE fixed = 0 AND kind = 'bean';",
};
for (const [label, change] of Object.entries(configured)) {
  const d = db();
  for (const f of migrations) d.file(f);
  d.sql(change);
  const before = snapshot(d);
  d.file("db/seed.sql"); d.file("db/seed.sql");
  const after = snapshot(d);
  check(`${label}: seed is a no-op (settings and data preserved, no demo products)`, after === before && JSON.parse(after).products.length === 0, { before: JSON.parse(before).settings, after: JSON.parse(after).settings, products: JSON.parse(after).products.length });
  d.drop();
}
// E. Untouched store after 0000–0004 (the README fresh path) still bootstraps, and only once.
{
  const d = db();
  for (const f of migrations) d.file(f);
  d.file("db/seed.sql");
  const s = JSON.parse(snapshot(d));
  check("E fresh untouched store: demo bootstrap runs and marks done", s.products.length === 12 && s.seed[0]?.state === "done" && s.settings[0].minimum_order_cents === 2000 && s.settings[0].is_open === 1 && invariant(d).ok, { products: s.products.length, seed: s.seed, settings: s.settings });
  d.drop();
}
console.log(failures ? `${failures} scenario check(s) failed` : "All ORD-002 database scenarios passed");
process.exit(failures ? 1 : 0);
