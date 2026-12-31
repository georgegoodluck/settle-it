CREATE TYPE "public"."argument_status" AS ENUM('live', 'held', 'cleared', 'removed');--> statement-breakpoint
CREATE TYPE "public"."side" AS ENUM('a', 'b');--> statement-breakpoint
CREATE TABLE "arguments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"question" text NOT NULL,
	"side_a" text NOT NULL,
	"side_b" text NOT NULL,
	"author_id" uuid,
	"author_side" "side",
	"closes_at" timestamp with time zone,
	"votes_a" integer DEFAULT 0 NOT NULL,
	"votes_b" integer DEFAULT 0 NOT NULL,
	"status" "argument_status" DEFAULT 'live' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "arguments_slug_unique" UNIQUE("slug"),
	CONSTRAINT "votes_not_negative" CHECK ("arguments"."votes_a" >= 0 and "arguments"."votes_b" >= 0),
	CONSTRAINT "question_length" CHECK (char_length("arguments"."question") between 1 and 120),
	CONSTRAINT "side_length" CHECK (char_length("arguments"."side_a") between 1 and 18 and char_length("arguments"."side_b") between 1 and 18)
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"resets_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"argument_id" uuid NOT NULL,
	"voter_id" uuid NOT NULL,
	"network" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_argument_id_voter_id_pk" PRIMARY KEY("argument_id","voter_id")
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"argument_id" uuid NOT NULL,
	"voter_id" uuid NOT NULL,
	"side" "side" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "votes_argument_id_voter_id_pk" PRIMARY KEY("argument_id","voter_id")
);
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_argument_id_arguments_id_fk" FOREIGN KEY ("argument_id") REFERENCES "public"."arguments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_argument_id_arguments_id_fk" FOREIGN KEY ("argument_id") REFERENCES "public"."arguments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "arguments_author_id_created_at_index" ON "arguments" USING btree ("author_id","created_at");--> statement-breakpoint
CREATE INDEX "arguments_open" ON "arguments" USING btree ("closes_at") WHERE "arguments"."status" in ('live', 'cleared');--> statement-breakpoint
CREATE UNIQUE INDEX "reports_argument_id_network_index" ON "reports" USING btree ("argument_id","network");--> statement-breakpoint
CREATE INDEX "votes_voter_id_index" ON "votes" USING btree ("voter_id");