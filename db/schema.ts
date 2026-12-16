import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const restaurantSettings = sqliteTable("restaurant_settings", {
  id: integer("id").primaryKey().default(1),
  name: text("name").notNull().default("Sabor da Casa"),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  isOpen: integer("is_open", { mode: "boolean" }).notNull().default(true),
  minimumOrderCents: integer("minimum_order_cents").notNull().default(0),
  estimatedMinMinutes: integer("estimated_min_minutes").notNull().default(25),
  estimatedMaxMinutes: integer("estimated_max_minutes").notNull().default(40),
  pickupMinMinutes: integer("pickup_min_minutes").notNull().default(15),
  pickupMaxMinutes: integer("pickup_max_minutes").notNull().default(25),
  paymentMethods: text("payment_methods").notNull().default('["pix","credit","debit","cash"]'),
  loyaltyEnabled: integer("loyalty_enabled", { mode: "boolean" }).notNull().default(true),
  loyaltyPointsPerReal: integer("loyalty_points_per_real").notNull().default(1),
  dailyRiceOptionId: integer("daily_rice_option_id"),
  dailyBeanOptionId: integer("daily_bean_option_id"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id").notNull().references(() => categories.id),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  priceCents: integer("price_cents").notNull(),
  compareAtPriceCents: integer("compare_at_price_cents"),
  imageUrl: text("image_url"),
  visual: text("visual").notNull().default("linear-gradient(145deg,#ddad62,#85512d)"),
  available: integer("available", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  dailySidesEnabled: integer("daily_sides_enabled", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, table => [index("products_category_idx").on(table.categoryId)]);

export const productOptionGroups = sqliteTable("product_option_groups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  required: integer("required", { mode: "boolean" }).notNull().default(false),
  minSelections: integer("min_selections").notNull().default(0),
  maxSelections: integer("max_selections").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
}, table => [index("option_groups_product_idx").on(table.productId)]);

export const productOptions = sqliteTable("product_options", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  groupId: integer("group_id").notNull().references(() => productOptionGroups.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  priceDeltaCents: integer("price_delta_cents").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
}, table => [index("options_group_idx").on(table.groupId)]);

export const sideOptions = sqliteTable("side_options", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ["rice", "bean"] }).notNull(),
  name: text("name").notNull(),
  fixed: integer("fixed", { mode: "boolean" }).notNull().default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, table => [index("side_options_kind_idx").on(table.kind), uniqueIndex("side_options_kind_name_unique").on(table.kind, table.name)]);

export const demoSeedState = sqliteTable("demo_seed_state", {
  id: integer("id").primaryKey(),
  state: text("state").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const productRelations = sqliteTable("product_relations", {
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  relatedProductId: integer("related_product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const coupons = sqliteTable("coupons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  type: text("type", { enum: ["percent", "fixed"] }).notNull(),
  value: integer("value").notNull(),
  minimumSubtotalCents: integer("minimum_subtotal_cents").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const openingHours = sqliteTable("opening_hours", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  weekday: integer("weekday").notNull(),
  startMinute: integer("start_minute").notNull(),
  endMinute: integer("end_minute").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
}, table => [index("opening_hours_weekday_idx").on(table.weekday)]);

export const deliveryZones = sqliteTable("delivery_zones", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  feeCents: integer("fee_cents").notNull().default(0),
  estimatedMinutes: integer("estimated_minutes").notNull().default(30),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  publicCode: text("public_code").notNull().unique(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  fulfillmentType: text("fulfillment_type", { enum: ["delivery", "pickup"] }).notNull(),
  address: text("address"),
  neighborhood: text("neighborhood"),
  reference: text("reference"),
  paymentMethod: text("payment_method").notNull(),
  subtotalCents: integer("subtotal_cents").notNull(),
  deliveryFeeCents: integer("delivery_fee_cents").notNull().default(0),
  discountCents: integer("discount_cents").notNull().default(0),
  couponCode: text("coupon_code"),
  loyaltyPointsEarned: integer("loyalty_points_earned").notNull().default(0),
  whatsappOptIn: integer("whatsapp_opt_in", { mode: "boolean" }).notNull().default(false),
  confirmationWhatsappStatus: text("confirmation_whatsapp_status").notNull().default("not_requested"),
  deliveryWhatsappStatus: text("delivery_whatsapp_status").notNull().default("not_requested"),
  totalCents: integer("total_cents").notNull(),
  status: text("status", { enum: ["received", "preparing", "ready", "out_for_delivery", "completed", "cancelled"] }).notNull().default("received"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, table => [index("orders_status_idx").on(table.status), index("orders_created_idx").on(table.createdAt)]);

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id),
  productName: text("product_name").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  quantity: integer("quantity").notNull(),
  note: text("note").notNull().default(""),
  selectedOptions: text("selected_options").notNull().default("[]"),
  riceChoice: text("rice_choice"),
  beanChoice: text("bean_choice"),
}, table => [index("order_items_order_idx").on(table.orderId)]);

export const orderStatusHistory = sqliteTable("order_status_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, table => [index("order_history_order_idx").on(table.orderId)]);

export const whatsappMessages = sqliteTable("whatsapp_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["confirmation", "out_for_delivery"] }).notNull(),
  recipient: text("recipient").notNull(),
  status: text("status").notNull().default("pending"),
  providerMessageId: text("provider_message_id"),
  errorMessage: text("error_message"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  sentAt: text("sent_at"),
}, table => [index("whatsapp_messages_order_idx").on(table.orderId)]);
