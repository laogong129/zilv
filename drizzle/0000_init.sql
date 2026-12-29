CREATE TYPE "public"."checkin_status" AS ENUM('valid', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."ledger_type" AS ENUM('task_earn', 'checkin_reversal', 'redemption_spend', 'redemption_refund');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('cooling', 'completed', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."reward_status" AS ENUM('draft', 'listed', 'unlisted', 'archived');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('active', 'inactive', 'archived');--> statement-breakpoint
CREATE TYPE "public"."task_type" AS ENUM('boolean', 'count');--> statement-breakpoint
CREATE TABLE "checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"business_date" text NOT NULL,
	"hit_seq" integer NOT NULL,
	"status" "checkin_status" DEFAULT 'valid' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"key" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"response_snapshot" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "point_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"business_date" text NOT NULL,
	"delta" integer NOT NULL,
	"type" "ledger_type" NOT NULL,
	"source_type" text NOT NULL,
	"source_id" uuid NOT NULL,
	"absorbed_amount" integer DEFAULT 0 NOT NULL,
	"credited_amount" integer DEFAULT 0 NOT NULL,
	"note" text,
	CONSTRAINT "point_ledger_delta_nonzero" CHECK ("point_ledger"."delta" <> 0),
	CONSTRAINT "point_ledger_split_consistent" CHECK (("point_ledger"."delta" > 0 AND "point_ledger"."absorbed_amount" + "point_ledger"."credited_amount" = "point_ledger"."delta") OR ("point_ledger"."delta" < 0 AND "point_ledger"."absorbed_amount" = 0 AND "point_ledger"."credited_amount" = 0))
);
--> statement-breakpoint
CREATE TABLE "redemption_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"reward_id" uuid NOT NULL,
	"snapshot_name" text NOT NULL,
	"snapshot_price" integer NOT NULL,
	"snapshot_image" text,
	"cooling_expires_at" timestamp with time zone NOT NULL,
	"status" "order_status" DEFAULT 'cooling' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "redemption_orders_price_positive" CHECK ("redemption_orders"."snapshot_price" >= 1)
);
--> statement-breakpoint
CREATE TABLE "rewards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"image" text,
	"description" text,
	"price" integer NOT NULL,
	"status" "reward_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rewards_price_positive" CHECK ("rewards"."price" >= 1)
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" "task_type" NOT NULL,
	"target_value" integer DEFAULT 1 NOT NULL,
	"unit" text DEFAULT '次' NOT NULL,
	"points_per_hit" integer DEFAULT 1 NOT NULL,
	"daily_cap" integer DEFAULT 2 NOT NULL,
	"active_weekdays" integer[] NOT NULL,
	"start_date" text NOT NULL,
	"status" "task_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tasks_points_positive" CHECK ("tasks"."points_per_hit" >= 1),
	CONSTRAINT "tasks_daily_cap_positive" CHECK ("tasks"."daily_cap" >= 1),
	CONSTRAINT "tasks_target_positive" CHECK ("tasks"."target_value" >= 1)
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"day_boundary_time" text DEFAULT '04:00' NOT NULL,
	"timezone" text DEFAULT 'Asia/Shanghai' NOT NULL,
	"available_points" integer DEFAULT 0 NOT NULL,
	"debt_quota" integer DEFAULT 0 NOT NULL,
	"daily_cap" integer DEFAULT 10 NOT NULL,
	"task_cap" integer DEFAULT 2 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_settings_available_nonneg" CHECK ("user_settings"."available_points" >= 0),
	CONSTRAINT "user_settings_debt_nonneg" CHECK ("user_settings"."debt_quota" >= 0),
	CONSTRAINT "user_settings_daily_cap_positive" CHECK ("user_settings"."daily_cap" >= 1),
	CONSTRAINT "user_settings_task_cap_positive" CHECK ("user_settings"."task_cap" >= 1)
);
--> statement-breakpoint
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "redemption_orders" ADD CONSTRAINT "redemption_orders_reward_id_rewards_id_fk" FOREIGN KEY ("reward_id") REFERENCES "public"."rewards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "checkins_unique_hit" ON "checkins" USING btree ("user_id","task_id","business_date","hit_seq");--> statement-breakpoint
CREATE INDEX "checkins_user_date_idx" ON "checkins" USING btree ("user_id","business_date");--> statement-breakpoint
CREATE INDEX "point_ledger_user_date_idx" ON "point_ledger" USING btree ("user_id","business_date");--> statement-breakpoint
CREATE INDEX "point_ledger_user_occurred_idx" ON "point_ledger" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE INDEX "redemption_orders_user_status_idx" ON "redemption_orders" USING btree ("user_id","status","cooling_expires_at");--> statement-breakpoint
CREATE INDEX "rewards_user_status_idx" ON "rewards" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "tasks_user_status_idx" ON "tasks" USING btree ("user_id","status");