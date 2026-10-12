ALTER TABLE `orders` ADD `whatsapp_opt_in` integer DEFAULT 0 NOT NULL;
ALTER TABLE `orders` ADD `confirmation_whatsapp_status` text DEFAULT 'not_requested' NOT NULL;
ALTER TABLE `orders` ADD `delivery_whatsapp_status` text DEFAULT 'not_requested' NOT NULL;
CREATE TABLE `whatsapp_messages` (`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `order_id` integer NOT NULL, `kind` text NOT NULL, `recipient` text NOT NULL, `status` text DEFAULT 'pending' NOT NULL, `provider_message_id` text, `error_message` text, `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL, `sent_at` text, FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade);
CREATE INDEX `whatsapp_messages_order_idx` ON `whatsapp_messages` (`order_id`);
