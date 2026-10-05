ALTER TABLE `payments` ADD `status` text DEFAULT 'ACTIVE' NOT NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD `void_reason` text;