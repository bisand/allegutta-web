CREATE TABLE `devices` (
	`id` text PRIMARY KEY NOT NULL,
	`tokenHash` text NOT NULL,
	`code` text,
	`name` text NOT NULL,
	`userId` text,
	`canEdit` BOOLEAN DEFAULT false NOT NULL,
	`remember` BOOLEAN DEFAULT false NOT NULL,
	`createdAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`expiresAt` DATETIME NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `devices_tokenHash_key` ON `devices` (`tokenHash`);--> statement-breakpoint
CREATE UNIQUE INDEX `devices_code_key` ON `devices` (`code`);