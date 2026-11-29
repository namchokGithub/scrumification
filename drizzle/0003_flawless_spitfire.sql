CREATE TYPE "public"."request_status" AS ENUM('requested', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."shop_item_type" AS ENUM('common', 'daily', 'special');--> statement-breakpoint
CREATE TABLE "item_use_requests" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "item_use_requests_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"team_id" integer NOT NULL,
	"shop_item_id" integer NOT NULL,
	"status" "request_status" DEFAULT 'requested' NOT NULL,
	"requested_by" integer NOT NULL,
	"requested_at" timestamp with time zone NOT NULL,
	"decided_by" integer,
	"decided_at" timestamp with time zone,
	"reject_reason" text,
	"seen_at" timestamp with time zone,
	CONSTRAINT "item_use_requests_decision" CHECK (("item_use_requests"."status" = 'requested' AND "item_use_requests"."decided_by" IS NULL AND "item_use_requests"."decided_at" IS NULL) OR ("item_use_requests"."status" <> 'requested' AND "item_use_requests"."decided_by" IS NOT NULL AND "item_use_requests"."decided_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "purchases" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "purchases_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"team_id" integer NOT NULL,
	"shop_item_id" integer NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" integer NOT NULL,
	"bought_by" integer NOT NULL,
	"bought_at" timestamp with time zone NOT NULL,
	"sale_date" date NOT NULL,
	CONSTRAINT "purchases_quantity_positive" CHECK ("purchases"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "shop_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "shop_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"description" text,
	"type" "shop_item_type" NOT NULL,
	"price" integer NOT NULL,
	"image_path" text NOT NULL,
	"stock" integer,
	"daily_limit" integer,
	"sale_start_time" time,
	"sale_end_time" time,
	"sale_start_date" date,
	"sale_end_date" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shop_items_price_positive" CHECK ("shop_items"."price" > 0),
	CONSTRAINT "shop_items_stock_nonneg" CHECK ("shop_items"."stock" IS NULL OR "shop_items"."stock" >= 0),
	CONSTRAINT "shop_items_type_fields" CHECK (("shop_items"."type" = 'common' AND "shop_items"."stock" IS NULL AND "shop_items"."daily_limit" IS NULL AND "shop_items"."sale_start_time" IS NULL AND "shop_items"."sale_end_time" IS NULL AND "shop_items"."sale_start_date" IS NULL AND "shop_items"."sale_end_date" IS NULL) OR ("shop_items"."type" = 'daily' AND "shop_items"."stock" IS NULL AND "shop_items"."daily_limit" > 0 AND "shop_items"."sale_start_time" IS NOT NULL AND "shop_items"."sale_end_time" IS NOT NULL AND "shop_items"."sale_start_time" < "shop_items"."sale_end_time" AND ("shop_items"."sale_start_date" IS NULL OR "shop_items"."sale_end_date" IS NULL OR "shop_items"."sale_start_date" <= "shop_items"."sale_end_date")) OR ("shop_items"."type" = 'special' AND "shop_items"."stock" IS NOT NULL AND "shop_items"."daily_limit" IS NULL AND "shop_items"."sale_start_time" IS NULL AND "shop_items"."sale_end_time" IS NULL AND "shop_items"."sale_start_date" IS NULL AND "shop_items"."sale_end_date" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "point_transactions" DROP CONSTRAINT "point_transactions_refs";--> statement-breakpoint
ALTER TABLE "point_transactions" ADD COLUMN "purchase_id" integer;--> statement-breakpoint
ALTER TABLE "item_use_requests" ADD CONSTRAINT "item_use_requests_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_use_requests" ADD CONSTRAINT "item_use_requests_shop_item_id_shop_items_id_fk" FOREIGN KEY ("shop_item_id") REFERENCES "public"."shop_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_use_requests" ADD CONSTRAINT "item_use_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_use_requests" ADD CONSTRAINT "item_use_requests_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_shop_item_id_shop_items_id_fk" FOREIGN KEY ("shop_item_id") REFERENCES "public"."shop_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_bought_by_users_id_fk" FOREIGN KEY ("bought_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "item_use_requests_status_idx" ON "item_use_requests" USING btree ("status","requested_at");--> statement-breakpoint
CREATE INDEX "item_use_requests_team_item_idx" ON "item_use_requests" USING btree ("team_id","shop_item_id");--> statement-breakpoint
CREATE INDEX "purchases_item_sale_date_idx" ON "purchases" USING btree ("shop_item_id","sale_date");--> statement-breakpoint
CREATE INDEX "purchases_team_item_idx" ON "purchases" USING btree ("team_id","shop_item_id");--> statement-breakpoint
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_purchase_id_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."purchases"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "point_transactions_purchase_id_idx" ON "point_transactions" USING btree ("purchase_id");--> statement-breakpoint
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_refs" CHECK (("point_transactions"."kind" IN ('checkin','checkin_reversal') AND "point_transactions"."check_in_id" IS NOT NULL AND "point_transactions"."achievement_id" IS NOT NULL AND "point_transactions"."special_award_id" IS NULL AND "point_transactions"."purchase_id" IS NULL) OR ("point_transactions"."kind" IN ('special_award','special_award_reversal') AND "point_transactions"."special_award_id" IS NOT NULL AND "point_transactions"."achievement_id" IS NOT NULL AND "point_transactions"."check_in_id" IS NULL AND "point_transactions"."purchase_id" IS NULL) OR ("point_transactions"."kind" = 'purchase' AND "point_transactions"."purchase_id" IS NOT NULL AND "point_transactions"."achievement_id" IS NULL AND "point_transactions"."check_in_id" IS NULL AND "point_transactions"."special_award_id" IS NULL));