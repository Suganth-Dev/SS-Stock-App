ALTER TABLE `companies` ADD `cash_opening_balance` real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `bank_opening_balance` real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `upi_opening_balance` real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `other_opening_balance` real DEFAULT 0 NOT NULL;