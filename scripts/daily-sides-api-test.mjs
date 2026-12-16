// ORD-002 regression checks for daily rice and bean choices.
// Requires the local server (`npm run start`) with migration 0003 and db/seed.sql applied.
// Creates test orders and a temporary variety; restores the daily selection and product flags it changes.
const base = process.env.BASE_URL || "http://127.0.0.1:8787";
let cookie = "", failures = 0;
const call = async (path, method = "GET", body) => {
  const response = await fetch(base + path, { method, headers: { "content-type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json().catch(() => null), headers: response.headers };
};
const check = (label, condition, detail) => { console.log(`${condition ? "PASS" : "FAIL"} ${label}${condition ? "" : ` → ${JSON.stringify(detail)}`}`); if (!condition) failures++; };
const order = (items) => call("/api/orders", "POST", { customerName: "Teste ORD-002", customerPhone: "11999990000", fulfillmentType: "pickup", paymentMethod: "pix", items });

check("admin sides route requires activation", (await call("/api/admin/sides")).status === 401);
const session = await call("/api/admin/session", "POST", { code: "local-demo" });
cookie = (session.headers.get("set-cookie") || "").split(";")[0];
check("admin activation", session.status === 200, session.status);

const initial = (await call("/api/admin/sides")).data;
const store = (await call("/api/store")).data;
const executive = store.products.find(p => p.id === 1), drink = store.products.find(p => p.id === 10);
check("store lists fixed rice and bean", store.dailySides.rice.some(s => s.fixed && s.name === "Arroz branco") && store.dailySides.bean.some(s => s.fixed && s.name === "Feijão de caldo"), store.dailySides);
const exactlyTwo = sides => ["rice", "bean"].every(kind => sides[kind].length === 2 && sides[kind].filter(s => s.fixed).length === 1);
check("store offers exactly one fixed option and one alternative per group", exactlyTwo(store.dailySides), store.dailySides);
check("demo meal is eligible, drink is not", executive?.dailySidesEnabled === true && drink?.dailySidesEnabled === false);

const riceAlt = store.dailySides.rice.find(s => !s.fixed), beanAlt = store.dailySides.bean.find(s => !s.fixed);
const optionIds = executive.optionGroups.filter(g => g.required).map(g => g.options[0].id);
const valid = await order([{ productId: 1, quantity: 2, optionIds, riceOptionId: riceAlt.id, beanOptionId: beanAlt.id }, { productId: 10, quantity: 1 }]);
check("order with daily choices is accepted", valid.status === 201, valid);
check("choices add no surcharge", valid.data?.order?.subtotalCents === executive.priceCents * 2 + drink.priceCents, valid.data);

check("missing bean choice is rejected", (await order([{ productId: 1, quantity: 1, optionIds, riceOptionId: 1 }])).status === 400);
const inactiveRice = initial.options.find(o => o.kind === "rice" && !o.fixed && o.id !== initial.daily.rice);
if (inactiveRice) check("alternative not offered today is rejected", (await order([{ productId: 1, quantity: 1, optionIds, riceOptionId: inactiveRice.id, beanOptionId: 2 }])).status === 409);
check("bean id in rice slot is rejected", (await order([{ productId: 1, quantity: 1, optionIds, riceOptionId: 2, beanOptionId: 2 }])).status === 409);
const plain = await order([{ productId: 10, quantity: 3, riceOptionId: 1, beanOptionId: 2 }]);
check("ineligible product ignores side ids", plain.status === 201, plain);

const queue = (await call("/api/admin/orders")).data.orders;
const saved = queue.find(o => o.publicCode === valid.data.order.publicCode);
const line = saved?.items.find(i => i.productName === executive.name), drinkLine = saved?.items.find(i => i.productName === drink.name);
check("kitchen queue shows chosen names", line?.riceChoice === riceAlt.name && line?.beanChoice === beanAlt.name, line);
check("ineligible line keeps empty choices", drinkLine?.riceChoice === null && drinkLine?.beanChoice === null, drinkLine);

const name = `Arroz teste ${Date.now()}`;
const created = await call("/api/admin/sides", "POST", { kind: "rice", name });
check("manager adds a variety", created.status === 201, created);
check("duplicate name is rejected", (await call("/api/admin/sides", "POST", { kind: "rice", name: name.toUpperCase() })).status === 409);
check("fixed option cannot be daily alternative", (await call("/api/admin/sides", "PUT", { rice: 1 })).status === 409);
check("bean cannot be rice alternative", (await call("/api/admin/sides", "PUT", { rice: beanAlt.id })).status === 409);
check("fixed option cannot be renamed", (await call("/api/admin/sides/1", "PATCH", { name: "Outro" })).status === 409);
check("fixed option cannot be paused", (await call("/api/admin/sides/2", "PATCH", { active: false })).status === 409);
check("fixed option cannot be deleted", (await call("/api/admin/sides/1", "DELETE")).status === 409);
check("manager changes the daily alternative", (await call("/api/admin/sides", "PUT", { rice: created.data.id })).status === 200);
const changed = (await call("/api/store")).data.dailySides.rice;
check("store shows the new alternative", changed.length === 2 && changed.some(s => s.id === created.data.id), changed);
check("previous alternative is now rejected", (await order([{ productId: 1, quantity: 1, optionIds, riceOptionId: riceAlt.id, beanOptionId: 2 }])).status === 409);
const renamed = await call(`/api/admin/sides/${created.data.id}`, "PATCH", { name: `${name} renomeado` });
check("manager renames a variety", renamed.status === 200, renamed);
check("clearing an alternative is rejected", (await call("/api/admin/sides", "PUT", { rice: null })).status === 400 && (await call("/api/admin/sides", "PUT", { bean: "" })).status === 400);
check("pausing today's alternative is rejected", (await call(`/api/admin/sides/${created.data.id}`, "PATCH", { active: false })).status === 409);
check("deleting today's alternative is rejected", (await call(`/api/admin/sides/${created.data.id}`, "DELETE")).status === 409);
check("selection kept after rejected removals", (await call("/api/admin/sides")).data.daily.rice === created.data.id && exactlyTwo((await call("/api/store")).data.dailySides));
check("replacing the alternative is accepted", (await call("/api/admin/sides", "PUT", { rice: initial.daily.rice })).status === 200);
check("paused option cannot be selected", (await call(`/api/admin/sides/${created.data.id}`, "PATCH", { active: false })).status === 200 && (await call("/api/admin/sides", "PUT", { rice: created.data.id })).status === 409);
await call(`/api/admin/sides/${created.data.id}`, "PATCH", { active: true });
// Concurrent writes: selecting an option while pausing/deleting it must never leave a group without an active alternative.
for (let round = 0; round < 6; round++) {
  const racer = (await call("/api/admin/sides", "POST", { kind: "bean", name: `Feijão corrida ${Date.now()}-${round}` })).data.id;
  const original = (await call("/api/admin/sides")).data.daily.bean;
  const ops = [call("/api/admin/sides", "PUT", { bean: racer }), round % 2 ? call(`/api/admin/sides/${racer}`, "DELETE") : call(`/api/admin/sides/${racer}`, "PATCH", { active: false }), call("/api/admin/sides", "PUT", { bean: original })];
  if (round % 3 === 2) ops.reverse();
  await Promise.all(ops);
  const state = await call("/api/admin/sides"), selected = state.data.options.find(o => o.id === state.data.daily.bean);
  check(`concurrent select/remove round ${round + 1} keeps a valid alternative`, selected && selected.active && !selected.fixed && exactlyTwo((await call("/api/store")).data.dailySides), { daily: state.data.daily, selected });
  if (state.data.daily.bean !== original) await call("/api/admin/sides", "PUT", { bean: original });
  await call(`/api/admin/sides/${racer}`, "DELETE");
}
check("manager pauses a non-selected variety", (await call(`/api/admin/sides/${created.data.id}`, "PATCH", { active: false })).status === 200);
check("manager deletes a non-selected variety", (await call(`/api/admin/sides/${created.data.id}`, "DELETE")).status === 200);

const toggled = await call("/api/admin/products/10", "PATCH", { dailySidesEnabled: true });
const afterToggle = (await call("/api/admin/products")).data.products.find(p => p.id === 10);
check("manager designates an eligible meal without changing other fields", toggled.status === 200 && afterToggle.dailySidesEnabled === 1 && afterToggle.priceCents === drink.priceCents && afterToggle.name === drink.name, afterToggle);
await call("/api/admin/products/10", "PATCH", { dailySidesEnabled: false });

await call("/api/admin/sides", "PUT", { rice: initial.daily.rice, bean: initial.daily.bean });
const history = (await call("/api/admin/orders")).data.orders.find(o => o.publicCode === valid.data.order.publicCode);
check("historical order keeps names after changes", history.items[0].riceChoice === riceAlt.name, history.items[0]);
console.log(failures ? `${failures} check(s) failed` : "All ORD-002 API checks passed");
process.exit(failures ? 1 : 0);
