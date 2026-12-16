import { database, error, json } from "@/lib/database";
import { notifyOrder } from "@/lib/whatsapp";
import { loadDailySides, sideKinds, sideLabels } from "@/lib/sides";

type RequestedItem = { productId?: unknown; quantity?: unknown; note?: unknown; optionIds?: unknown; riceOptionId?: unknown; beanOptionId?: unknown };
type Option = { id: number; groupId: number; name: string; priceDeltaCents: number };
const paymentLabels: Record<string, string> = { pix: "Pix", credit: "Cartão de crédito", debit: "Cartão de débito", cash: "Dinheiro" };

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const items = Array.isArray(body?.items) ? body.items as RequestedItem[] : [];
  const customerName = String(body?.customerName ?? "").trim(), customerPhone = String(body?.customerPhone ?? "").trim();
  const fulfillmentType = body?.fulfillmentType === "pickup" ? "pickup" : "delivery";
  const whatsappOptIn = body?.whatsappOptIn === true;
  if (!customerName || !customerPhone || !items.length) return error("Nome, telefone e itens são obrigatórios.");
  if (fulfillmentType === "delivery" && !String(body?.address ?? "").trim()) return error("Informe o endereço de entrega.");
  const db = database();
  const settings = await db.prepare("SELECT is_open AS isOpen, minimum_order_cents AS minimumOrderCents, payment_methods AS paymentMethods, loyalty_enabled AS loyaltyEnabled, loyalty_points_per_real AS loyaltyPointsPerReal FROM restaurant_settings WHERE id = 1").first<{ isOpen: number; minimumOrderCents: number; paymentMethods: string; loyaltyEnabled: number; loyaltyPointsPerReal: number }>();
  if (!settings?.isOpen) return error("A loja está fechada no momento.", 409);
  const paymentMethod = String(body?.paymentMethod ?? "pix"), allowedPayments = JSON.parse(settings.paymentMethods || "[]") as string[];
  if (!allowedPayments.includes(paymentMethod)) return error("Escolha uma forma de pagamento disponível.");
  const zone = fulfillmentType === "delivery" ? await db.prepare("SELECT name, fee_cents AS feeCents FROM delivery_zones WHERE name = ? AND active = 1").bind(String(body?.neighborhood ?? "")).first<{ name: string; feeCents: number }>() : null;
  if (fulfillmentType === "delivery" && !zone) return error("Selecione um bairro atendido.");
  const normalized: Array<{ productId: number; productName: string; unitPriceCents: number; quantity: number; note: string; options: Option[]; riceChoice: string | null; beanChoice: string | null }> = [];
  const dailySides = await loadDailySides(db);
  for (const requested of items) {
    const productId = Number(requested.productId), quantity = Number(requested.quantity);
    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return error("Há um item inválido no pedido.");
    const product = await db.prepare("SELECT id, name, price_cents AS priceCents, daily_sides_enabled AS dailySidesEnabled FROM products WHERE id = ? AND available = 1").bind(productId).first<{ id: number; name: string; priceCents: number; dailySidesEnabled: number }>();
    if (!product) return error("Um produto não está mais disponível.", 409);
    const groups = await db.prepare("SELECT id, required, min_selections AS minSelections, max_selections AS maxSelections FROM product_option_groups WHERE product_id = ?").bind(productId).all<{ id: number; required: number; minSelections: number; maxSelections: number }>();
    const ids = Array.isArray(requested.optionIds) ? [...new Set(requested.optionIds.map(Number).filter(Number.isInteger))] : [];
    const selectedOptions: Option[] = [];
    for (const group of groups.results) {
      const available = await db.prepare("SELECT id, group_id AS groupId, name, price_delta_cents AS priceDeltaCents FROM product_options WHERE group_id = ? AND active = 1").bind(group.id).all<Option>();
      const chosen = available.results.filter(option => ids.includes(option.id));
      if (chosen.length < group.minSelections || chosen.length > group.maxSelections || (group.required && !chosen.length)) return error("Revise as opções obrigatórias de um item.");
      selectedOptions.push(...chosen);
    }
    if (selectedOptions.length !== ids.length) return error("Uma opção selecionada não está disponível.", 409);
    // Daily rice and bean choices carry no surcharge; only today's offer is accepted and the chosen names are stored on the line.
    const sides: Record<"rice" | "bean", string | null> = { rice: null, bean: null };
    if (product.dailySidesEnabled) {
      for (const kind of sideKinds) {
        const raw = kind === "rice" ? requested.riceOptionId : requested.beanOptionId;
        if (raw === undefined || raw === null || raw === "") return error(`Escolha o ${sideLabels[kind]} de “${product.name}”.`);
        const choice = dailySides[kind].find(option => option.id === Number(raw));
        if (!choice) return error(`A opção de ${sideLabels[kind]} de “${product.name}” não está mais disponível hoje. Toque em Editar na sacola para escolher outra opção.`, 409);
        sides[kind] = choice.name;
      }
    }
    normalized.push({ productId, productName: product.name, unitPriceCents: product.priceCents + selectedOptions.reduce((sum, option) => sum + option.priceDeltaCents, 0), quantity, note: String(requested.note ?? "").slice(0, 120), options: selectedOptions, riceChoice: sides.rice, beanChoice: sides.bean });
  }
  const subtotalCents = normalized.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  if (subtotalCents < (settings.minimumOrderCents || 0)) return error(`O pedido mínimo é de R$ ${(settings.minimumOrderCents / 100).toFixed(2).replace(".", ",")}.`);
  let discountCents = 0, couponCode: string | null = null;
  if (String(body?.couponCode ?? "").trim()) {
    couponCode = String(body?.couponCode).trim().toUpperCase();
    const coupon = await db.prepare("SELECT type, value, minimum_subtotal_cents AS minimumSubtotalCents FROM coupons WHERE code = ? AND active = 1").bind(couponCode).first<{ type: string; value: number; minimumSubtotalCents: number }>();
    if (!coupon) return error("Cupom inválido ou indisponível.");
    if (subtotalCents < coupon.minimumSubtotalCents) return error("O subtotal ainda não atingiu o mínimo deste cupom.");
    discountCents = coupon.type === "percent" ? Math.floor(subtotalCents * coupon.value / 100) : Math.min(coupon.value, subtotalCents);
  }
  const deliveryFeeCents = zone?.feeCents ?? 0, totalCents = Math.max(0, subtotalCents + deliveryFeeCents - discountCents);
  const loyaltyPointsEarned = settings.loyaltyEnabled ? Math.floor(totalCents / 100) * settings.loyaltyPointsPerReal : 0;
  const publicCode = `SC${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 100).toString().padStart(2, "0")}`;
  const order = await db.prepare("INSERT INTO orders (public_code, customer_name, customer_phone, fulfillment_type, address, neighborhood, reference, payment_method, subtotal_cents, delivery_fee_cents, discount_cents, coupon_code, loyalty_points_earned, total_cents, whatsapp_opt_in, confirmation_whatsapp_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(publicCode, customerName, customerPhone, fulfillmentType, fulfillmentType === "delivery" ? String(body?.address ?? "").trim() : null, zone?.name ?? null, String(body?.reference ?? "").trim() || null, paymentLabels[paymentMethod], subtotalCents, deliveryFeeCents, discountCents, couponCode, loyaltyPointsEarned, totalCents, whatsappOptIn ? 1 : 0, whatsappOptIn ? "pending" : "not_requested").run();
  const orderId = Number(order.meta.last_row_id);
  await db.batch([...normalized.map(item => db.prepare("INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity, note, selected_options, rice_choice, bean_choice) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(orderId, item.productId, item.productName, item.unitPriceCents, item.quantity, item.note, JSON.stringify(item.options.map(option => ({ name: option.name, priceDeltaCents: option.priceDeltaCents }))), item.riceChoice, item.beanChoice)), db.prepare("INSERT INTO order_status_history (order_id, status) VALUES (?, 'received')").bind(orderId)]);
  const whatsapp = whatsappOptIn ? await notifyOrder(orderId,"confirmation") : {status:"not_requested" as const};
  return json({ order: { id: orderId, publicCode, subtotalCents, deliveryFeeCents, discountCents, totalCents, loyaltyPointsEarned, status: "received", whatsappStatus:whatsapp.status } }, { status: 201 });
}
