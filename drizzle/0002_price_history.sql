CREATE TABLE `price_history` (
	`isin` text NOT NULL,
	`date` text NOT NULL,
	`close` real NOT NULL,
	PRIMARY KEY(`isin`, `date`)
);
