import { database, json } from "@/lib/database";
import { loadDailySides } from "@/lib/sides";

export const dynamic = "force-dynamic";
type Row = Record<string, unknown>;

function restaurantClock() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const weekdays: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { weekday: weekdays[value.weekday], minute: Number(value.hour) * 60 + Number(value.minute) };
}

export async function GET() {
  const db = database();
  const [settings, categories, products, zones, groups, options, relations, hours, dailySides] = await Promise.all([
    db.prepare("SELECT id, name, phone, address, is_open AS isOpen, minimum_order_cents AS minimumOrderCents, estimated_min_minutes AS estimatedMinMinutes, estimated_max_minutes AS estimatedMaxMinutes, pickup_min_minutes AS pickupMinMinutes, pickup_max_minutes AS pickupMaxMinutes, payment_methods AS paymentMethods, loyalty_enabled AS loyaltyEnabled, loyalty_points_per_real AS loyaltyPointsPerReal FROM restaurant_settings WHERE id = 1").first<Row>(),
    db.prepare("SELECT id, name, sort_order AS sortOrder FROM categories WHERE active = 1 ORDER BY sort_order, name").all<Row>(),
    db.prepare("SELECT p.id, p.category_id AS categoryId, c.name AS category, p.name, p.description, p.price_cents AS priceCents, p.compare_at_price_cents AS compareAtPriceCents, p.image_url AS imageUrl, p.visual, p.daily_sides_enabled AS dailySidesEnabled FROM products p JOIN categories c ON c.id = p.category_id WHERE p.available = 1 AND c.active = 1 ORDER BY c.sort_order, p.sort_order, p.name").all<Row>(),
    db.prepare("SELECT id, name, fee_cents AS feeCents, estimated_minutes AS estimatedMinutes FROM delivery_zones WHERE active = 1 ORDER BY name").all<Row>(),
    db.prepare("SELECT id, product_id AS productId, name, required, min_selections AS minSelections, max_selections AS maxSelections FROM product_option_groups ORDER BY sort_order, id").all<Row>(),
    db.prepare("SELECT id, group_id AS groupId, name, price_delta_cents AS priceDeltaCents FROM product_options WHERE active = 1 ORDER BY sort_order, id").all<Row>(),
    db.prepare("SELECT product_id AS productId, related_product_id AS relatedProductId FROM product_relations ORDER BY sort_order").all<Row>(),
    db.prepare("SELECT weekday, start_minute AS startMinute, end_minute AS endMinute FROM opening_hours WHERE active = 1 ORDER BY weekday, start_minute").all<Row>(),
    loadDailySides(db),
  ]);
  const optionGroups = groups.results.map(group => ({ ...group, options: options.results.filter(option => option.groupId === group.id) }));
  const productRows = products.results.map(product => ({ ...product, dailySidesEnabled: Boolean(product.dailySidesEnabled), optionGroups: optionGroups.filter(group => group.productId === product.id), relatedProductIds: relations.results.filter(relation => relation.productId === product.id).map(relation => relation.relatedProductId) }));
  const clock = restaurantClock();
  const todayHours = hours.results.filter(row => row.weekday === clock.weekday);
  const scheduleOpen = todayHours.some(row => clock.minute >= Number(row.startMinute) && clock.minute < Number(row.endMinute));
  return json({ settings: { ...settings, paymentMethods: JSON.parse(String(settings?.paymentMethods || "[]")), scheduleOpen, acceptingOrders: Boolean(settings?.isOpen) && scheduleOpen }, categories: categories.results, products: productRows, deliveryZones: zones.results, openingHours: hours.results, dailySides: { rice: dailySides.rice.map(({ id, name, fixed }) => ({ id, name, fixed })), bean: dailySides.bean.map(({ id, name, fixed }) => ({ id, name, fixed })) } });
}
