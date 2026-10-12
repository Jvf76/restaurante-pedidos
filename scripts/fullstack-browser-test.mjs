import { writeFile } from "node:fs/promises";

const target=await fetch("http://127.0.0.1:9225/json/new?http%3A%2F%2F127.0.0.1%3A8787%2F",{method:"PUT"}).then(response=>response.json());
const socket=new WebSocket(target.webSocketDebuggerUrl);let id=0;const pending=new Map();
socket.addEventListener("message",event=>{const message=JSON.parse(event.data);if(!message.id||!pending.has(message.id))return;const task=pending.get(message.id);pending.delete(message.id);message.error?task.reject(new Error(message.error.message)):task.resolve(message.result)});
await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true})});
const send=(method,params={})=>new Promise((resolve,reject)=>{const callId=++id;pending.set(callId,{resolve,reject});socket.send(JSON.stringify({id:callId,method,params}))});
const evaluate=async expression=>{const result=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const screenshot=async name=>{const result=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});await writeFile(name,Buffer.from(result.data,"base64"))};
await send("Page.enable");await send("Runtime.enable");await send("Emulation.setDeviceMetricsOverride",{width:1440,height:1050,deviceScaleFactor:1,mobile:false});await send("Page.navigate",{url:"http://127.0.0.1:8787/"});await wait(1600);
const store=await evaluate(`({title:document.title,cards:document.querySelectorAll('.food-card').length,heading:document.querySelector('h1')?.textContent,errors:document.querySelectorAll('nextjs-portal').length})`);
if(store.cards!==12)throw new Error(`Loja não carregou 12 produtos: ${JSON.stringify(store)}`);
await evaluate("document.querySelector('.food-card').click()");await wait(100);await evaluate("[...document.querySelectorAll('.modal-actions button')].at(-1).click()");await evaluate("document.querySelector('.bag-button').click()");await wait(100);
const cart=await evaluate(`({count:document.querySelector('.bag-button b')?.textContent,item:document.querySelector('.cart-list article b')?.textContent})`);if(cart.count!=="1")throw new Error(`Sacola inválida: ${JSON.stringify(cart)}`);
await evaluate("document.querySelector('.scrim').click();localStorage.removeItem('sabor-cart');scrollTo(0,0)");await wait(250);await screenshot("preview-store-d1.png");
await send("Page.navigate",{url:"http://127.0.0.1:8787/gestor"});await wait(1500);
const activation=await evaluate(`({visible:Boolean(document.querySelector('.activation-screen')),message:document.querySelector('.activation-screen p')?.textContent})`);
if(activation.visible){await screenshot("preview-manager-activation.png");await evaluate(`document.querySelector('.activation-card input').value='local-demo';document.querySelector('.activation-card input').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.activation-card input').dispatchEvent(new Event('change',{bubbles:true}))`);await evaluate("document.querySelector('.activation-card form').requestSubmit()");await wait(900)}
const manager=await evaluate(`({title:document.title,rows:document.querySelectorAll('.product-table article').length,stats:[...document.querySelectorAll('.stats article b')].map(n=>n.textContent)})`);if(manager.rows!==12)throw new Error(`Gestor inválido: ${JSON.stringify(manager)}`);await screenshot("preview-manager-d1.png");
await evaluate("document.querySelectorAll('.manager-sidebar nav button')[1].click()");await wait(200);const orders=await evaluate(`({cards:document.querySelectorAll('.order-card').length,code:document.querySelector('.order-code')?.textContent,status:document.querySelector('.status')?.textContent})`);if(orders.cards<1)throw new Error(`Fila de pedidos vazia: ${JSON.stringify(orders)}`);await screenshot("preview-orders-d1.png");
await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});await send("Page.navigate",{url:"http://127.0.0.1:8787/gestor"});await wait(900);await screenshot("preview-manager-mobile-d1.png");
socket.close();console.log(JSON.stringify({store,cart,activation,manager,orders,screenshots:["preview-store-d1.png","preview-manager-activation.png","preview-manager-d1.png","preview-orders-d1.png","preview-manager-mobile-d1.png"]},null,2));
