-- ORD-002 invariant: each group offers exactly one fixed option and one active daily alternative.
-- Idempotent: safe to re-run. It only fills what is missing or invalid and never replaces a valid selection.
INSERT OR IGNORE INTO `restaurant_settings` (`id`) VALUES (1);
INSERT OR IGNORE INTO `side_options` (`id`, `kind`, `name`, `fixed`, `active`, `sort_order`) VALUES (1, 'rice', 'Arroz branco', 1, 1, 0), (2, 'bean', 'Feijão de caldo', 1, 1, 0);
UPDATE `side_options` SET `active` = 1 WHERE `fixed` = 1;
INSERT OR IGNORE INTO `side_options` (`kind`, `name`, `fixed`, `active`, `sort_order`) SELECT 'rice', 'Arroz à grega', 0, 1, 1 WHERE NOT EXISTS (SELECT 1 FROM `side_options` WHERE `kind` = 'rice' AND `fixed` = 0 AND `active` = 1);
UPDATE `side_options` SET `active` = 1 WHERE `kind` = 'rice' AND `fixed` = 0 AND `name` = 'Arroz à grega' AND NOT EXISTS (SELECT 1 FROM `side_options` WHERE `kind` = 'rice' AND `fixed` = 0 AND `active` = 1);
INSERT OR IGNORE INTO `side_options` (`kind`, `name`, `fixed`, `active`, `sort_order`) SELECT 'bean', 'Feijão tropeiro', 0, 1, 1 WHERE NOT EXISTS (SELECT 1 FROM `side_options` WHERE `kind` = 'bean' AND `fixed` = 0 AND `active` = 1);
UPDATE `side_options` SET `active` = 1 WHERE `kind` = 'bean' AND `fixed` = 0 AND `name` = 'Feijão tropeiro' AND NOT EXISTS (SELECT 1 FROM `side_options` WHERE `kind` = 'bean' AND `fixed` = 0 AND `active` = 1);
UPDATE `restaurant_settings` SET `daily_rice_option_id` = (SELECT `id` FROM `side_options` WHERE `kind` = 'rice' AND `fixed` = 0 AND `active` = 1 ORDER BY `sort_order`, `id` LIMIT 1) WHERE `id` = 1 AND (`daily_rice_option_id` IS NULL OR `daily_rice_option_id` NOT IN (SELECT `id` FROM `side_options` WHERE `kind` = 'rice' AND `fixed` = 0 AND `active` = 1));
UPDATE `restaurant_settings` SET `daily_bean_option_id` = (SELECT `id` FROM `side_options` WHERE `kind` = 'bean' AND `fixed` = 0 AND `active` = 1 ORDER BY `sort_order`, `id` LIMIT 1) WHERE `id` = 1 AND (`daily_bean_option_id` IS NULL OR `daily_bean_option_id` NOT IN (SELECT `id` FROM `side_options` WHERE `kind` = 'bean' AND `fixed` = 0 AND `active` = 1));
-- Bookkeeping for db/seed.sql: the demo bootstrap only runs while this row says 'running'.
CREATE TABLE IF NOT EXISTS `demo_seed_state` (`id` integer PRIMARY KEY NOT NULL, `state` text NOT NULL, `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL);
