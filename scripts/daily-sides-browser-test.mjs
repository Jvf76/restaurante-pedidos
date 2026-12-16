// ORD-002 browser checks via Chrome DevTools Protocol. Needs Chrome with --remote-debugging-port=9225 and a server
// on BASE_URL (default http://127.0.0.1:18789) backed by disposable D1. Usage: node scripts/daily-sides-browser-test.mjs <screenshot-dir>
import { writeFile } from "node:fs/promises";
const out = process.argv[2], BASE = process.env.BASE_URL || "http://127.0.0.1:18789";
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
const go = async url => { await send("Page.navigate", { url }); await wait(1800) };
const clickText = (sel, text) => ev(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(sel)})].find(n=>n.textContent.includes(${JSON.stringify(text)}));if(!el)throw new Error("missing "+${JSON.stringify(text)});el.click()})()`);
const setInput = (sel, value) => ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});const proto=el.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,"value").set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))})()`);

async function checkoutFlow(name) {
  await ev("document.querySelector('.cart-total .primary').click()"); await wait(400);
  if (await ev("Boolean(document.querySelector('.upsell-modal'))")) { await ev("document.querySelector('.upsell-modal .primary').click()"); await wait(300) }
  await clickText(".mode-tabs button", "Retirada"); await wait(100);
  await setInput(".checkout-modal input[name=name]", name); await setInput(".checkout-modal input[name=phone]", "(11) 98888-7777");
  await ev("document.querySelector('.checkout-modal form').requestSubmit()"); await wait(1500);
}
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await go(`${BASE}/`); await ev("localStorage.removeItem('sabor-cart')"); await go(`${BASE}/`);

await clickText(".food-card", "Executivo da Casa"); await wait(200);
const modal = await ev(`({legends:[...document.querySelectorAll('.product-modal legend')].map(n=>n.textContent),rice:[...document.querySelectorAll('input[name=side-rice]')].map(i=>({label:i.parentElement.textContent,checked:i.checked})),bean:[...document.querySelectorAll('input[name=side-bean]')].map(i=>({label:i.parentElement.textContent,checked:i.checked})),button:document.querySelector('.modal-actions .primary').textContent})`);
check("eligible meal shows rice and bean groups", modal.legends.some(l => l.startsWith("Arroz")) && modal.legends.some(l => l.startsWith("Feijão")), modal.legends);
check("fixed options are preselected", modal.rice[0]?.checked && modal.rice[0].label.includes("Arroz branco") && modal.bean[0]?.checked && modal.bean[0].label.includes("Feijão de caldo"), modal);
check("one daily alternative per group", modal.rice.length === 2 && modal.bean.length === 2 && modal.rice[1].label.includes("Do dia"), modal);
await ev("document.querySelectorAll('input[name=side-rice]')[1].click();document.querySelectorAll('input[name=side-bean]')[1].click()"); await wait(100);
const price = await ev("document.querySelector('.modal-actions .primary').textContent");
check("alternative adds no surcharge", price === modal.button, { before: modal.button, after: price });
await shot("01-product-sides.png");
await ev("document.querySelector('.modal-actions .primary').click()"); await wait(300);
await clickText(".food-card", "Executivo da Casa"); await wait(200); await ev("document.querySelector('.modal-actions .primary').click()"); await wait(300);
await clickText(".food-card", "Limonada"); await wait(200);
check("ineligible product has no side groups", await ev("document.querySelectorAll('input[name^=side-]').length") === 0);
await ev("document.querySelector('.modal-actions .primary').click()"); await wait(300);
await ev("document.querySelector('.bag-button').click()"); await wait(300);
const cart = await ev(`[...document.querySelectorAll('.cart-list article')].map(a=>a.querySelector('small').textContent)`);
check("cart keeps separate lines per side choice", cart.length === 3 && cart[0].includes("Arroz à grega · Feijão tropeiro") && cart[1].includes("Arroz branco · Feijão de caldo"), cart);
await shot("02-cart.png");
await ev("document.querySelector('.cart-total .primary').click()"); await wait(400);
if (await ev("Boolean(document.querySelector('.upsell-modal'))")) { await ev("document.querySelector('.upsell-modal .primary').click()"); await wait(300) }
await clickText(".mode-tabs button", "Retirada"); await wait(100);
await setInput(".checkout-modal input[name=name]", "Cliente Navegador"); await setInput(".checkout-modal input[name=phone]", "(11) 98888-7777");
await ev("document.querySelector('.checkout-modal form').requestSubmit()"); await wait(1500);
const success = await ev("document.querySelector('.success-modal b')?.textContent||document.querySelector('.toast')?.textContent");
check("checkout succeeds from browser", String(success).startsWith("#"), success);
const code = String(success).slice(1);

// Live stale choice: the menu changes while the page stays open. The rejection must refresh choices without reload.
{
  await ev("window.__noReload = true; localStorage.removeItem('sabor-cart')"); await go(`${BASE}/`); await ev("window.__noReload = true");
  await clickText(".food-card", "Executivo da Casa"); await wait(200);
  await ev("document.querySelectorAll('input[name=side-rice]')[1].click()"); await ev("document.querySelector('.modal-actions .primary').click()"); await wait(300);
  await clickText(".food-card", "Limonada"); await wait(200); await ev("document.querySelector('.modal-actions .primary').click()"); await wait(300);
  const sides = await admin("/api/admin/sides"), original = sides.daily.rice;
  const other = sides.options.find(o => o.kind === "rice" && !o.fixed && o.active && o.id !== original);
  await admin("/api/admin/sides", "PUT", { rice: other.id });
  await ev("document.querySelector('.bag-button').click()"); await wait(300);
  await checkoutFlow("Cliente Sem Recarga");
  const after = await ev(`({noReload:window.__noReload===true,cartOpen:Boolean(document.querySelector('.cart-panel')),checkoutOpen:Boolean(document.querySelector('.checkout-modal')),warning:document.querySelector('.cart-list .field-error')?.textContent,disabled:document.querySelector('.cart-total .primary')?.disabled,toast:document.querySelector('.toast')?.textContent})`);
  check("rejected checkout refreshes choices and flags the line without reload", after.noReload && after.cartOpen && !after.checkoutOpen && after.warning && after.disabled, after);
  await shot("03a-live-stale.png");
  await ev("[...document.querySelectorAll('.cart-list article')].find(a=>a.querySelector('.field-error')).querySelector('.remove').click()"); await wait(200);
  await ev("document.querySelector('.cart-panel .round').click()"); await wait(200);
  await clickText(".food-card", "Executivo da Casa"); await wait(200);
  const offered = await ev("[...document.querySelectorAll('input[name=side-rice]')].map(i=>i.parentElement.textContent)");
  check("re-opened meal offers the new alternative without reload", offered.some(t => t.includes(other.name)), offered);
  await ev("document.querySelectorAll('input[name=side-rice]')[1].click()"); await ev("document.querySelector('.modal-actions .primary').click()"); await wait(300);
  await ev("document.querySelector('.bag-button').click()"); await wait(300);
  await checkoutFlow("Cliente Sem Recarga");
  const done = await ev("({noReload:window.__noReload===true,code:document.querySelector('.success-modal b')?.textContent})");
  check("remove/re-add recovery completes checkout without reload", done.noReload && String(done.code).startsWith("#"), done);
  await ev("document.querySelector('.success-modal .primary')?.click()");
  await admin("/api/admin/sides", "PUT", { rice: original });
}

// Stale cart: an alternative that is not offered today.
await ev(`localStorage.setItem('sabor-cart',JSON.stringify([{id:1,name:"Executivo da Casa",cartKey:"stale",quantity:1,note:"",selectedOptions:[],unitPriceCents:3290,relatedProductIds:[],riceChoice:{id:4,name:"Arroz integral",fixed:false},beanChoice:{id:2,name:"Feijão de caldo",fixed:true}}]))`);
await go(`${BASE}/`); await ev("document.querySelector('.bag-button').click()"); await wait(300);
const stale = await ev(`({warning:document.querySelector('.cart-list .field-error')?.textContent,disabled:document.querySelector('.cart-total .primary').disabled,label:document.querySelector('.cart-total .primary').textContent})`);
check("stale side choice blocks checkout with a warning", stale.warning && stale.disabled, stale);
await shot("03-stale-cart.png"); await ev("localStorage.removeItem('sabor-cart')");

await go(`${BASE}/gestor`);
if (await ev("Boolean(document.querySelector('.activation-screen'))")) { await setInput(".activation-screen input", "local-demo"); await ev("document.querySelector('.activation-screen form').requestSubmit()"); await wait(1500) }
const panel = await ev(`({title:document.querySelector('.sides-panel h2')?.textContent,cols:[...document.querySelectorAll('.side-column')].map(c=>({h:c.querySelector('h3').textContent,fixed:c.querySelector('.side-fixed').textContent,daily:c.querySelector('select').selectedOptions[0].textContent,list:c.querySelectorAll('.coupon-list article').length})),count:document.querySelector('.sides-panel header .tag')?.textContent,badges:document.querySelectorAll('.side-badge').length})`);
check("manager shows daily sides panel", panel.title === "Arroz e feijão do dia" && panel.cols.length === 2 && panel.cols[0].fixed.includes("Arroz branco") && panel.cols[1].fixed.includes("Feijão de caldo"), panel);
check("manager shows current alternatives and eligible meals", panel.cols[0].daily === "Arroz à grega" && panel.cols[1].daily === "Feijão tropeiro" && panel.badges === 2, panel);
check("manager has no 'no alternative' option", await ev("[...document.querySelectorAll('.side-column select option')].every(o=>o.value!=='')"));
const guarded = await ev(`[...document.querySelectorAll('.side-column')].map(c=>{const a=[...c.querySelectorAll('.coupon-list article')].find(x=>x.textContent.includes('Oferecida hoje'));return a&&[...a.querySelectorAll('button')].filter(b=>b.title!=='Renomear').every(b=>b.disabled)})`);
check("today's alternative cannot be paused or deleted in the UI", guarded.length === 2 && guarded.every(Boolean), guarded);
await shot("04-manager-sides.png");
// Change bean alternative through the UI, verify the store, then restore.
await ev(`(()=>{const s=document.querySelectorAll('.side-column select')[1];const v=[...s.options].find(o=>o.textContent==="Feijão preto").value;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(s,v);s.dispatchEvent(new Event("change",{bubbles:true}))})()`); await wait(1200);
const storeBean = await fetch(`${BASE}/api/store`).then(r => r.json()).then(j => j.dailySides.bean.map(s => s.name));
check("manager UI changes the store's bean alternative", storeBean.join() === "Feijão de caldo,Feijão preto", storeBean);
await ev(`(()=>{const s=document.querySelectorAll('.side-column select')[1];const v=[...s.options].find(o=>o.textContent==="Feijão tropeiro").value;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(s,v);s.dispatchEvent(new Event("change",{bubbles:true}))})()`); await wait(1200);
await ev("document.querySelectorAll('.product-table .row-buttons button')[0].click()"); await wait(300);
check("product editor has eligibility toggle", await ev("Boolean(document.querySelector('.editor-modal input[name=dailySides]')?.checked)"));
await shot("05-editor.png"); await ev("document.querySelector('.editor-modal .modal-x').click()"); await wait(200);
await ev("document.querySelectorAll('.manager-sidebar nav button')[1].click()"); await wait(400);
const kitchen = await ev(`(()=>{const card=[...document.querySelectorAll('.order-card')].find(c=>c.textContent.includes(${JSON.stringify(code)}));return card?[...card.querySelectorAll('li')].map(l=>l.textContent):null})()`);
check("kitchen card shows chosen sides", kitchen && kitchen[0].includes("Arroz à grega · Feijão tropeiro") && kitchen[1].includes("Arroz branco · Feijão de caldo"), kitchen);
await shot("06-orders.png");
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await ev("document.querySelectorAll('.mobile-tabs button')[0].click()"); await wait(300); await ev("document.querySelector('.sides-panel').scrollIntoView()"); await wait(200); await shot("07-manager-mobile.png");
socket.close(); console.log(failures ? `${failures} browser check(s) failed` : "All ORD-002 browser checks passed"); process.exit(failures ? 1 : 0);
