CREATE TABLE `side_options` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `kind` text NOT NULL, `name` text NOT NULL, `fixed` integer DEFAULT 0 NOT NULL, `active` integer DEFAULT 1 NOT NULL, `sort_order` integer DEFAULT 0 NOT NULL, `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL);
CREATE INDEX `side_options_kind_idx` ON `side_options` (`kind`);
CREATE UNIQUE INDEX `side_options_kind_name_unique` ON `side_options` (`kind`,`name`);
INSERT OR IGNORE INTO `side_options` (`id`, `kind`, `name`, `fixed`, `active`, `sort_order`) VALUES (1, 'rice', 'Arroz branco', 1, 1, 0), (2, 'bean', 'Feijão de caldo', 1, 1, 0);
ALTER TABLE `restaurant_settings` ADD `daily_rice_option_id` integer;
ALTER TABLE `restaurant_settings` ADD `daily_bean_option_id` integer;
ALTER TABLE `products` ADD `daily_sides_enabled` integer DEFAULT 0 NOT NULL;
ALTER TABLE `order_items` ADD `rice_choice` text;
ALTER TABLE `order_items` ADD `bean_choice` text;
