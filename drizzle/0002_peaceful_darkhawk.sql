CREATE TYPE "public"."achievement_kind" AS ENUM('activity', 'special');--> statement-breakpoint
CREATE TYPE "public"."point_kind" AS ENUM('checkin', 'checkin_reversal', 'special_award', 'special_award_reversal', 'purchase');--> statement-breakpoint
CREATE TABLE "achievements" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "achievements_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"detail" text,
	"points" integer NOT NULL,
	"kind" "achievement_kind" NOT NULL,
	"activity_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "achievements_points_positive" CHECK ("achievements"."points" > 0),
	CONSTRAINT "achievements_kind_activity" CHECK (("achievements"."kind" = 'activity') = ("achievements"."activity_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "point_transactions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "point_transactions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"team_id" integer NOT NULL,
	"kind" "point_kind" NOT NULL,
	"amount" numeric(12, 4) NOT NULL,
	"achievement_id" integer,
	"check_in_id" integer,
	"special_award_id" integer,
	"created_by" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "point_transactions_refs" CHECK (("point_transactions"."kind" IN ('checkin','checkin_reversal') AND "point_transactions"."check_in_id" IS NOT NULL AND "point_transactions"."achievement_id" IS NOT NULL AND "point_transactions"."special_award_id" IS NULL) OR ("point_transactions"."kind" IN ('special_award','special_award_reversal') AND "point_transactions"."special_award_id" IS NOT NULL AND "point_transactions"."achievement_id" IS NOT NULL AND "point_transactions"."check_in_id" IS NULL) OR "point_transactions"."kind" = 'purchase'),
	CONSTRAINT "point_transactions_sign" CHECK (("point_transactions"."kind" IN ('checkin','special_award') AND "point_transactions"."amount" > 0) OR ("point_transactions"."kind" IN ('checkin_reversal','special_award_reversal','purchase') AND "point_transactions"."amount" < 0))
);
--> statement-breakpoint
CREATE TABLE "special_awards" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "special_awards_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"team_id" integer NOT NULL,
	"achievement_id" integer NOT NULL,
	"awarded_by" integer NOT NULL,
	"awarded_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_by" integer
);
--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_achievement_id_achievements_id_fk" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_check_in_id_check_ins_id_fk" FOREIGN KEY ("check_in_id") REFERENCES "public"."check_ins"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_special_award_id_special_awards_id_fk" FOREIGN KEY ("special_award_id") REFERENCES "public"."special_awards"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_transactions" ADD CONSTRAINT "point_transactions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "special_awards" ADD CONSTRAINT "special_awards_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "special_awards" ADD CONSTRAINT "special_awards_achievement_id_achievements_id_fk" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "special_awards" ADD CONSTRAINT "special_awards_awarded_by_users_id_fk" FOREIGN KEY ("awarded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "special_awards" ADD CONSTRAINT "special_awards_revoked_by_users_id_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "achievements_activity_id_idx" ON "achievements" USING btree ("activity_id");--> statement-breakpoint
CREATE INDEX "point_transactions_team_kind_idx" ON "point_transactions" USING btree ("team_id","kind");--> statement-breakpoint
CREATE INDEX "point_transactions_check_in_id_idx" ON "point_transactions" USING btree ("check_in_id");--> statement-breakpoint
CREATE INDEX "point_transactions_special_award_id_idx" ON "point_transactions" USING btree ("special_award_id");--> statement-breakpoint
CREATE INDEX "special_awards_team_id_idx" ON "special_awards" USING btree ("team_id");