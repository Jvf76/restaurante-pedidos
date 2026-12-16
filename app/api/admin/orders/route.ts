import { database, json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request:Request) {
  const denied=await guardAdmin(request);if(denied)return denied;
  const db = database();
  const orders = await db.prepare("SELECT id, public_code AS publicCode, customer_name AS customerName, customer_phone AS customerPhone, fulfillment_type AS fulfillmentType, address, neighborhood, payment_method AS paymentMethod, subtotal_cents AS subtotalCents, delivery_fee_cents AS deliveryFeeCents, discount_cents AS discountCents, coupon_code AS couponCode, loyalty_points_earned AS loyaltyPointsEarned, total_cents AS totalCents, whatsapp_opt_in AS whatsappOptIn, confirmation_whatsapp_status AS confirmationWhatsappStatus, delivery_whatsapp_status AS deliveryWhatsappStatus, status, created_at AS createdAt FROM orders ORDER BY id DESC LIMIT 100").all<Record<string, unknown>>();
  const results=[];
  for(const order of orders.results){
    const items=await db.prepare("SELECT product_name AS productName, unit_price_cents AS unitPriceCents, quantity, note, selected_options AS selectedOptions, rice_choice AS riceChoice, bean_choice AS beanChoice FROM order_items WHERE order_id = ? ORDER BY id").bind(order.id).all();
    results.push({...order,whatsappOptIn:Boolean(order.whatsappOptIn),items:items.results});
  }
  return json({ orders: results });
}
