ALTER TABLE `companies` ADD `low_stock_alerts_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `out_of_stock_alerts_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `notification_sound_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `notification_vibration_enabled` integer DEFAULT true NOT NULL;