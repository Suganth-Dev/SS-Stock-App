ALTER TABLE `companies` ADD `invoice_show_gst` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `invoice_show_hsn` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `invoice_show_mrp` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `invoice_show_customer_address` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `invoice_show_signature` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `invoice_footer_message` text DEFAULT 'Thank You For Your Business!' NOT NULL;