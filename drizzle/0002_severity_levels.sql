-- Part D: severity levels are now blocked / high / medium / low / note (config/rules.json).
-- Saved findings are renamed here; each audit is also recomputed when it is next opened (HEALTH_VERSION 6).
UPDATE "findings" SET "severity" = 'blocked' WHERE "severity" = 'critical' AND "layer" = 'pharma';--> statement-breakpoint
UPDATE "findings" SET "severity" = 'high' WHERE "severity" = 'critical';--> statement-breakpoint
UPDATE "findings" SET "severity" = 'note' WHERE "severity" = 'info';
