import { env } from "cloudflare:workers";
import { database } from "@/lib/database";

export type WhatsAppKind = "confirmation" | "out_for_delivery";
export type WhatsAppResult = { status: "sent" | "simulated" | "failed" | "not_requested"; messageId?: string; error?: string };

type OrderRow = {
  id:number; publicCode:string; customerName:string; customerPhone:string; fulfillmentType:string;
  neighborhood:string|null; paymentMethod:string; subtotalCents:number; deliveryFeeCents:number;
  discountCents:number; totalCents:number; whatsappOptIn:number;
  pickupMinMinutes:number; pickupMaxMinutes:number; estimatedMinMinutes:number; estimatedMaxMinutes:number;
};
type ItemRow = { productName:string; quantity:number; selectedOptions:string; note:string; riceChoice:string|null; beanChoice:string|null };

export function whatsappConfiguration(){
  return {
    configured:Boolean(env.WHATSAPP_ACCESS_TOKEN&&env.WHATSAPP_PHONE_NUMBER_ID),
    confirmationTemplate:env.WHATSAPP_CONFIRMATION_TEMPLATE||"pedido_confirmado",
    deliveryTemplate:env.WHATSAPP_OUT_FOR_DELIVERY_TEMPLATE||"pedido_saiu_entrega",
    graphVersion:env.WHATSAPP_GRAPH_VERSION||"v23.0",
  };
}

function normalizePhone(value:string){
  let digits=value.replace(/\D/g,"");
  if(digits.length===10||digits.length===11)digits=`55${digits}`;
  return digits;
}
const money=(cents:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(cents/100);

function itemSummary(items:ItemRow[]){
  return items.map(item=>{
    let options:Array<{name:string}>=[];
    try{options=JSON.parse(item.selectedOptions||"[]")}catch{}
    const details=[item.riceChoice,item.beanChoice,...options.map(option=>option.name),item.note].filter(Boolean);
    return `${item.quantity}× ${item.productName}${details.length?`\n  • ${details.join("\n  • ")}`:""}`;
  }).join("\n");
}

async function sendTemplate(kind:WhatsAppKind,to:string,parameters:string[]):Promise<WhatsAppResult>{
  const config=whatsappConfiguration();
  if(!config.configured)return{status:"simulated"};
  const template=kind==="confirmation"?config.confirmationTemplate:config.deliveryTemplate;
  try{
    const response=await fetch(`https://graph.facebook.com/${config.graphVersion}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,{
      method:"POST",
      headers:{authorization:`Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,"content-type":"application/json"},
      body:JSON.stringify({messaging_product:"whatsapp",to,type:"template",template:{name:template,language:{code:"pt_BR"},components:[{type:"body",parameters:parameters.map(text=>({type:"text",text}))}]}}),
    });
    const result=await response.json().catch(()=>({})) as {messages?:Array<{id:string}>;error?:{message?:string}};
    if(!response.ok)return{status:"failed",error:result.error?.message||`Meta respondeu ${response.status}`};
    return{status:"sent",messageId:result.messages?.[0]?.id};
  }catch(cause){return{status:"failed",error:cause instanceof Error?cause.message:"Falha de conexão com o WhatsApp"}}
}

export async function notifyOrder(orderId:number,kind:WhatsAppKind):Promise<WhatsAppResult>{
  const db=database();
  const order=await db.prepare("SELECT o.id, o.public_code AS publicCode, o.customer_name AS customerName, o.customer_phone AS customerPhone, o.fulfillment_type AS fulfillmentType, o.neighborhood, o.payment_method AS paymentMethod, o.subtotal_cents AS subtotalCents, o.delivery_fee_cents AS deliveryFeeCents, o.discount_cents AS discountCents, o.total_cents AS totalCents, o.whatsapp_opt_in AS whatsappOptIn, s.pickup_min_minutes AS pickupMinMinutes, s.pickup_max_minutes AS pickupMaxMinutes, s.estimated_min_minutes AS estimatedMinMinutes, s.estimated_max_minutes AS estimatedMaxMinutes FROM orders o CROSS JOIN restaurant_settings s WHERE o.id = ? AND s.id = 1").bind(orderId).first<OrderRow>();
  if(!order||!order.whatsappOptIn)return{status:"not_requested"};
  if(kind==="out_for_delivery"&&order.fulfillmentType!=="delivery")return{status:"not_requested"};
  const items=await db.prepare("SELECT product_name AS productName, quantity, selected_options AS selectedOptions, note, rice_choice AS riceChoice, bean_choice AS beanChoice FROM order_items WHERE order_id = ? ORDER BY id").bind(orderId).all<ItemRow>();
  const recipient=normalizePhone(order.customerPhone);
  if(recipient.length<12)return{status:"failed",error:"Telefone do cliente inválido para WhatsApp."};
  const estimate=kind==="out_for_delivery"?`${order.estimatedMinMinutes}–${order.estimatedMaxMinutes} minutos`:order.fulfillmentType==="delivery"?`${order.estimatedMinMinutes}–${order.estimatedMaxMinutes} minutos`:`${order.pickupMinMinutes}–${order.pickupMaxMinutes} minutos`;
  const parameters=kind==="confirmation"
    ?[order.customerName,`#${order.publicCode}`,itemSummary(items.results),order.paymentMethod,money(order.totalCents),estimate]
    :[order.customerName,`#${order.publicCode}`,estimate];
  const log=await db.prepare("INSERT INTO whatsapp_messages (order_id, kind, recipient, status) VALUES (?, ?, ?, 'pending')").bind(orderId,kind,recipient).run();
  const logId=Number(log.meta.last_row_id),result=await sendTemplate(kind,recipient,parameters);
  await db.prepare("UPDATE whatsapp_messages SET status = ?, provider_message_id = ?, error_message = ?, sent_at = CASE WHEN ? IN ('sent','simulated') THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id = ?").bind(result.status,result.messageId||null,result.error||null,result.status,logId).run();
  const column=kind==="confirmation"?"confirmation_whatsapp_status":"delivery_whatsapp_status";
  await db.prepare(`UPDATE orders SET ${column} = ? WHERE id = ?`).bind(result.status,orderId).run();
  return result;
}
