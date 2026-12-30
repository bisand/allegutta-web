CREATE TABLE IF NOT EXISTS `ath_history` (
	`id` text PRIMARY KEY NOT NULL,
	`portfolioId` text NOT NULL,
	`athValue` real NOT NULL,
	`athDate` DATETIME NOT NULL,
	`surpassedAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`newAthValue` real NOT NULL,
	`createdAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	FOREIGN KEY (`portfolioId`) REFERENCES `portfolios`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `holdings` (
	`id` text PRIMARY KEY NOT NULL,
	`portfolioId` text NOT NULL,
	`symbol` text NOT NULL,
	`isin` text,
	`quantity` real NOT NULL,
	`avgPrice` real NOT NULL,
	`manualAvgPrice` real,
	`useManualAvgPrice` BOOLEAN DEFAULT false NOT NULL,
	`manualAvgPriceReason` text,
	`manualAvgPriceDate` DATETIME,
	`currency` text DEFAULT 'NOK' NOT NULL,
	`createdAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`updatedAt` DATETIME NOT NULL,
	FOREIGN KEY (`portfolioId`) REFERENCES `portfolios`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `holdings_portfolioId_symbol_key` ON `holdings` (`portfolioId`,`symbol`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `market_data` (
	`isin` text PRIMARY KEY NOT NULL,
	`symbol` text NOT NULL,
	`symbolYahoo` text,
	`longName` text,
	`shortName` text,
	`currency` text,
	`currentPrice` real,
	`regularMarketChange` real,
	`regularMarketChangePercent` real,
	`regularMarketPreviousClose` real,
	`regularMarketDayHigh` real,
	`regularMarketDayLow` real,
	`regularMarketDayRange` text,
	`regularMarketVolume` real,
	`regularMarketTime` DATETIME,
	`fiftyTwoWeekLow` real,
	`fiftyTwoWeekHigh` real,
	`fiftyTwoWeekLowChange` real,
	`fiftyTwoWeekHighChange` real,
	`fiftyTwoWeekLowChangePercent` real,
	`fiftyTwoWeekHighChangePercent` real,
	`fiftyTwoWeekRange` text,
	`exchange` text,
	`exchangeTimezoneName` text,
	`exchangeTimezoneShortName` text,
	`fullExchangeName` text,
	`marketState` text,
	`quoteType` text,
	`typeDisp` text,
	`firstTradeDateMilliseconds` real,
	`lastUpdated` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`createdAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`updatedAt` DATETIME NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `portfolios` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`userId` text NOT NULL,
	`isDefault` BOOLEAN DEFAULT false NOT NULL,
	`currency` text DEFAULT 'NOK' NOT NULL,
	`cashBalance` real DEFAULT 0 NOT NULL,
	`createdAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`updatedAt` DATETIME NOT NULL,
	`athDate` DATETIME,
	`athValue` real,
	FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`portfolioId` text NOT NULL,
	`symbol` text NOT NULL,
	`isin` text,
	`type` text NOT NULL,
	`quantity` real NOT NULL,
	`price` real NOT NULL,
	`fees` real DEFAULT 0 NOT NULL,
	`amount` real,
	`currency` text DEFAULT 'NOK' NOT NULL,
	`date` DATETIME NOT NULL,
	`saldo` real,
	`notes` text,
	`createdAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`updatedAt` DATETIME NOT NULL,
	`cancellationDate` DATETIME,
	`costBasis` real,
	`settlementDate` DATETIME,
	`slipNumber` text,
	`tradeDate` DATETIME,
	`verificationNumber` text,
	FOREIGN KEY (`portfolioId`) REFERENCES `portfolios`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `users` (
	`id` text PRIMARY KEY NOT NULL,
	`kindeId` text NOT NULL,
	`email` text NOT NULL,
	`firstName` text,
	`lastName` text,
	`picture` text,
	`roles` text DEFAULT '[]' NOT NULL,
	`permissions` text DEFAULT '[]' NOT NULL,
	`createdAt` DATETIME DEFAULT (CAST(round(unixepoch('subsec') * 1000) AS INTEGER)) NOT NULL,
	`updatedAt` DATETIME NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `users_kindeId_key` ON `users` (`kindeId`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `users_email_key` ON `users` (`email`);