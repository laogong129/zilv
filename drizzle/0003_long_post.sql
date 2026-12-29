CREATE TYPE "public"."task_direction" AS ENUM('earn', 'deduct');--> statement-breakpoint
ALTER TYPE "public"."ledger_type" ADD VALUE 'task_penalty' BEFORE 'checkin_reversal';--> statement-breakpoint
ALTER TYPE "public"."task_type" ADD VALUE 'duration';--> statement-breakpoint
ALTER TYPE "public"."task_type" ADD VALUE 'value';--> statement-breakpoint
ALTER TABLE "user_settings" DROP CONSTRAINT "user_settings_available_nonneg";--> statement-breakpoint
ALTER TABLE "checkins" ADD COLUMN "value" integer;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "direction" "task_direction" DEFAULT 'earn' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "period_goal" integer;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "remind_at" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "interval_remind" boolean DEFAULT false NOT NULL;