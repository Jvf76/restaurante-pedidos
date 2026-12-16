// ORD-003 browser checks: editing the daily rice and bean of a cart line.
// Needs Chrome with --remote-debugging-port=9225 and the local server on BASE_URL (default http://127.0.0.1:18789)
// backed by disposable D1 after the README fresh sequence. Usage: node scripts/cart-edit-browser-test.mjs <screenshot-dir>
import { writeFile } from "node:fs/promises";
const out = process.argv[2] || ".", BASE = process.env.BASE_URL || "http://127.0.0.1:18789";
const admin = await (async () => { const r = await fetch(`${BASE}/api/admin/session`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: "local-demo" }) }); const cookie = r.headers.get("set-cookie").split(";")[0]; return (path, method, body) => fetch(BASE + path, { method, headers: { "content-type": "application/json", cookie }, body: body && JSON.stringify(body) }).then(x => x.json()) })();
const target = await fetch("http://127.0.0.1:9225/json/new?about:blank", { method: "PUT" }).then(r => r.json());
const socket = new WebSocket(target.webSocketDebuggerUrl); let id = 0; const pending = new Map();
socket.addEventListener("message", e => { const m = JSON.parse(e.data); if (!m.id || !pending.has(m.id)) return; const t = pending.get(m.id); pending.delete(m.id); m.error ? t.reject(new Error(m.error.message)) : t.resolve(m.result) });
await new Promise((res, rej) => { socket.addEventListener("open", res, { once: true }); socket.addEventListener("error", rej, { once: true }) });
const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); socket.send(JSON.stringify({ id: i, method, params })) });
const ev = async x => { const r = await send("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value };
const wait = ms => new Promise(r => setTimeout(r, ms));
const shot = async name => { const r = await send("Page.captureScreenshot", { format: "png" }); await writeFile(`${out}/${name}`, Buffer.from(r.data, "base64")) };
let failures = 0; const check = (label, ok, detail) => { console.log(`${ok ? "PASS" : "FAIL"} ${label}${ok ? "" : " → " + JSON.stringify(detail)}`); if (!ok) failures++ };
const js = JSON.stringify;
const clickText = (sel, text) => ev(`(()=>{const el=[...document.querySelectorAll(${js(sel)})].find(n=>n.textContent.includes(${js(text)}));if(!el)throw new Error("missing "+${js(text)});el.click()})()`);
const cart = () => ev(`JSON.parse(localStorage.getItem('sabor-cart')||'[]').map(i=>({lineId:i.lineId,name:i.name,q:i.quantity,note:i.note,opts:i.selectedOptions.map(o=>o.name),rice:i.riceChoice?.name??null,bean:i.beanChoice?.name??null,unit:i.unitPriceCents,key:i.cartKey}))`);
const lines = () => ev(`[...document.querySelectorAll('.cart-list article')].map(a=>({name:a.querySelector('b').textContent,detail:a.querySelector('small').textContent,q:a.querySelector('.quantity b').textContent,edit:Boolean([...a.querySelectorAll('button')].find(b=>b.textContent==='Editar')),stale:Boolean(a.querySelector('.field-error'))}))`);
const subtotal = () => ev(`document.querySelector('.cart-total p b')?.textContent`);
const openCart = async () => { if (!(await ev("Boolean(document.querySelector('.cart-panel'))"))) { await ev("document.querySelector('.bag-button').click()"); await wait(300) } };
const closeCart = async () => { if (await ev("Boolean(document.querySelector('.cart-panel'))")) { await ev("document.querySelector('.cart-panel .round').click()"); await wait(200) } };
// Adds Executivo da Casa: riceIndex/beanIndex 0 = fixed, 1 = today's alternative.
const addExecutivo = async ({ rice = 0, bean = 0, extras = [], note = "", quantity = 1 }) => {
  await closeCart(); await clickText(".food-card", "Executivo da Casa"); await wait(250);
  await ev(`document.querySelectorAll('input[name=side-rice]')[${rice}].click();document.querySelectorAll('input[name=side-bean]')[${bean}].click()`);
  for (const extra of extras) await clickText(".product-modal .option-group label", extra);
  if (note) await ev(`(()=>{const t=document.querySelector('.product-modal textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,${js(note)});t.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  for (let i = 1; i < quantity; i++) await ev("[...document.querySelectorAll('.product-modal .quantity button')].at(-1).click()");
  await wait(100); await ev("document.querySelector('.product-modal .modal-actions .primary').click()"); await wait(300);
};
const editLine = async index => { await openCart(); await ev(`[...document.querySelectorAll('.cart-list article')][${index}].querySelector('.edit-line').click()`); await wait(900) };
const editState = () => ev(`(()=>{const m=document.querySelector('.edit-modal');if(!m)return null;const pick=k=>[...m.querySelectorAll('input[name=edit-side-'+k+']')].map(i=>({label:i.parentElement.querySelector('span').textContent,checked:i.checked}));return{rice:pick('rice'),bean:pick('bean'),stale:[...m.querySelectorAll('.stale-choice')].map(s=>s.textContent),kept:Object.fromEntries([...m.querySelectorAll('.edit-kept>div')].map(d=>[d.querySelector('dt').textContent,d.querySelector('dd').textContent])),saveDisabled:m.querySelector('.modal-actions .primary').disabled}})()`);
const pickEdit = (kind, label) => ev(`[...document.querySelectorAll('.edit-modal input[name=edit-side-${kind}]')].find(i=>i.parentElement.textContent.includes(${js(label)})).click()`);

await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
const initial = await admin("/api/admin/sides");
const riceAlt = initial.options.find(o => o.id === initial.daily.rice), beanAlt = initial.options.find(o => o.id === initial.daily.bean);
await send("Page.navigate", { url: `${BASE}/` }); await wait(1800); await ev("localStorage.removeItem('sabor-cart')");
await send("Page.navigate", { url: `${BASE}/` }); await wait(1800); await ev("window.__noReload = true");

// 1. Line A: alternative rice and bean, extra, note, quantity 2. Plus an ineligible drink.
await addExecutivo({ rice: 1, bean: 1, extras: ["Ovo extra"], note: "sem cebola", quantity: 2 });
await closeCart(); await clickText(".food-card", "Limonada"); await wait(200); await ev("document.querySelector('.product-modal .modal-actions .primary').click()"); await wait(300);
await openCart();
const startLines = await lines(), startCart = await cart(), startSubtotal = await subtotal();
check("Editar shown only on eligible lines", startLines.length === 2 && startLines[0].edit && !startLines[1].edit, startLines);

// 2. Opens with the line's original choices and keeps quantity, extras and note visible.
await editLine(0);
let state = await editState();
check("edit opens with original rice and bean", state?.rice.find(r => r.checked)?.label === riceAlt.name && state?.bean.find(r => r.checked)?.label === beanAlt.name, state);
check("edit shows kept quantity, options and note", state?.kept.Quantidade === "2" && state.kept["Opções"].includes("Ovo extra") && state.kept["Observação"] === "sem cebola", state?.kept);
await shot("ord003-01-edit-open.png");

// 3. Cancel without mutation (after changing the selection in the dialog).
await pickEdit("rice", "Arroz branco"); await ev("[...document.querySelectorAll('.edit-modal .modal-actions button')].find(b=>b.textContent==='Cancelar').click()"); await wait(300);
check("cancel leaves cart and storage unchanged", JSON.stringify(await cart()) === JSON.stringify(startCart) && !(await ev("Boolean(document.querySelector('.edit-modal'))")), await cart());
await editLine(0); await ev("document.querySelector('.edit-modal .modal-x').click()"); await wait(200);
check("closing with × also leaves the cart unchanged", JSON.stringify(await cart()) === JSON.stringify(startCart));

// 4. Save changes only that line: rice and key change; quantity, note, extras, price, id and other lines stay.
await editLine(0); await pickEdit("rice", "Arroz branco"); await ev("document.querySelector('.edit-modal .modal-actions .primary').click()"); await wait(400);
const afterSave = await cart();
check("save updates rice on that line only", afterSave[0].rice === "Arroz branco" && afterSave[0].bean === beanAlt.name && afterSave[0].lineId === startCart[0].lineId && afterSave[0].key !== startCart[0].key, afterSave[0]);
check("save keeps quantity, extras, note and price", afterSave[0].q === 2 && afterSave[0].note === "sem cebola" && JSON.stringify(afterSave[0].opts) === JSON.stringify(startCart[0].opts) && afterSave[0].unit === startCart[0].unit, afterSave[0]);
check("other line untouched and totals consistent", JSON.stringify(afterSave[1]) === JSON.stringify(startCart[1]) && (await subtotal()) === startSubtotal && (await ev("document.querySelector('.bag-button b').textContent")) === "3", { subtotal: await subtotal(), startSubtotal });
check("cart line text shows the new choice", (await lines())[0].detail.startsWith(`Arroz branco · ${beanAlt.name}`), await lines());
await shot("ord003-02-saved.png");

// 5. Editing into an existing combination keeps separate lines and every quantity.
await openCart(); while (await ev("document.querySelectorAll('.cart-list article').length")) { await ev("[...document.querySelectorAll('.cart-list .remove')].find(b=>b.textContent==='Remover').click()"); await wait(150) }
await addExecutivo({ rice: 0, bean: 0, quantity: 1 });                 // B: fixed + fixed, qty 1
await addExecutivo({ rice: 1, bean: 0, quantity: 3 });                 // C: alternative rice, qty 3
await editLine(1); await pickEdit("rice", "Arroz branco"); await ev("document.querySelector('.edit-modal .modal-actions .primary').click()"); await wait(400);
let same = await cart();
check("same combination stays as two lines with quantities 1 and 3", same.length === 2 && same[0].key === same[1].key && same[0].q === 1 && same[1].q === 3 && same[0].lineId !== same[1].lineId, same);
check("bag count keeps the total of 4", (await ev("document.querySelector('.bag-button b').textContent")) === "4");
await addExecutivo({ rice: 0, bean: 0, quantity: 1 });
same = await cart();
check("adding the same item again increments only the first matching line", same.length === 2 && same[0].q === 2 && same[1].q === 3, same);
await openCart(); await ev("[...document.querySelectorAll('.cart-list article')][1].querySelectorAll('.quantity button')[1].click()"); await wait(200);
check("quantity buttons act on their own line", (await cart())[0].q === 2 && (await cart())[1].q === 4, await cart());

// 6. Stale daily choice: menu changes while the page is open; Editar asks for an explicit replacement, no reload.
await addExecutivo({ rice: 1, bean: 1, note: "D", quantity: 1 });      // D: today's alternatives
const other = initial.options.find(o => o.kind === "rice" && !o.fixed && o.active && o.id !== initial.daily.rice);
await admin("/api/admin/sides", "PUT", { rice: other.id });
const dIndex = (await cart()).findIndex(l => l.note === "D");
await editLine(dIndex);
state = await editState();
check("stale rice starts unselected with a replacement notice", state && !state.rice.some(r => r.checked) && state.stale.some(s => s.includes(riceAlt.name)) && state.saveDisabled && state.bean.find(r => r.checked)?.label === beanAlt.name, state);
check("dialog offers the new alternative", state?.rice.some(r => r.label === other.name), state?.rice);
await shot("ord003-03-stale.png");
await pickEdit("rice", other.name);
check("save enabled after explicit replacement", (await editState()).saveDisabled === false);
await ev("document.querySelector('.edit-modal .modal-actions .primary').click()"); await wait(400);
const fixed = await cart(), d = fixed.find(l => l.note === "D");
check("stale line replaced in place, no reload", d.rice === other.name && d.q === 1 && (await ev("window.__noReload === true")), d);
check("checkout unblocked after replacement", (await lines()).every(l => !l.stale) && !(await ev("document.querySelector('.cart-total .primary').disabled")), await lines());

// 7. The edited cart is accepted by the server and the kitchen sees the edited names.
await ev("document.querySelector('.cart-total .primary').click()"); await wait(400);
if (await ev("Boolean(document.querySelector('.upsell-modal'))")) { await ev("document.querySelector('.upsell-modal .primary').click()"); await wait(300) }
await clickText(".mode-tabs button", "Retirada"); await wait(100);
for (const [name, value] of [["name", "Cliente Edição"], ["phone", "(11) 97777-6666"]]) await ev(`(()=>{const el=document.querySelector('.checkout-modal input[name=${name}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${js(value)});el.dispatchEvent(new Event('input',{bubbles:true}))})()`);
await ev("document.querySelector('.checkout-modal form').requestSubmit()"); await wait(1500);
const code = String(await ev("document.querySelector('.success-modal b')?.textContent")).slice(1);
const order = (await admin("/api/admin/orders")).orders.find(o => o.publicCode === code);
check("checkout succeeds with edited lines and stored names match", order && order.items.length === 3 && order.items.filter(i => i.riceChoice === "Arroz branco").length === 2 && order.items.some(i => i.riceChoice === other.name && i.note === "D"), order?.items);
check("order total matches the cart (no surcharge from edits)", order && order.subtotalCents === (2 + 4) * same[0].unit + d.unit, { subtotal: order?.subtotalCents });

await admin("/api/admin/sides", "PUT", { rice: initial.daily.rice, bean: initial.daily.bean });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await ev("localStorage.setItem('sabor-cart', JSON.stringify([]))");
socket.close(); console.log(failures ? `${failures} browser check(s) failed` : "All ORD-003 browser checks passed"); process.exit(failures ? 1 : 0);
