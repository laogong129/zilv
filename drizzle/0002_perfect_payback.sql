ALTER TABLE "tasks" ADD COLUMN "icon_emoji" text DEFAULT '🌱' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "icon_bg" text DEFAULT '#E9F9EF' NOT NULL;--> statement-breakpoint
UPDATE "tasks" SET "icon_emoji" = '🌅', "icon_bg" = '#FFD8BE' WHERE "name" = '早起';--> statement-breakpoint
UPDATE "tasks" SET "icon_emoji" = '🥛', "icon_bg" = '#C9946B' WHERE "name" = '喝水';--> statement-breakpoint
UPDATE "tasks" SET "icon_emoji" = '📖', "icon_bg" = '#DCD0F0' WHERE "name" = '阅读 30 分钟';--> statement-breakpoint
UPDATE "tasks" SET "icon_emoji" = '🏃', "icon_bg" = '#FFD1DC' WHERE "name" = '运动 20 分钟';--> statement-breakpoint
UPDATE "tasks" SET "icon_emoji" = '📚', "icon_bg" = '#D7EBC8' WHERE "name" = '背单词';
