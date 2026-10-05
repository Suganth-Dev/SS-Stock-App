PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`party_id` integer,
	`reference_type` text,
	`reference_id` integer,
	`amount` real NOT NULL,
	`payment_type` text NOT NULL,
	`payment_method` text NOT NULL,
	`notes` text,
	`payment_date` integer NOT NULL,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`void_reason` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`party_id`) REFERENCES `parties`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_payments`("id", "company_id", "party_id", "reference_type", "reference_id", "amount", "payment_type", "payment_method", "notes", "payment_date", "status", "void_reason", "created_at") SELECT "id", "company_id", "party_id", "reference_type", "reference_id", "amount", "payment_type", "payment_method", "notes", "payment_date", "status", "void_reason", "created_at" FROM `payments`;--> statement-breakpoint
DROP TABLE `payments`;--> statement-breakpoint
ALTER TABLE `__new_payments` RENAME TO `payments`;--> statement-breakpoint
PRAGMA foreign_keys=ON;