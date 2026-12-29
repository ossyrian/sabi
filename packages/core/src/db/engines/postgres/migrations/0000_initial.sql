CREATE TABLE IF NOT EXISTS "exercises" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"variants" jsonb NOT NULL,
	"muscle_groups" jsonb NOT NULL,
	"created_at" timestamptz NOT NULL,
	"archived_at" timestamptz
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "muscle_groups" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "programs" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"sessions" jsonb NOT NULL,
	"created_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "progressions" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"expression" text NOT NULL,
	"created_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rejected_writes" (
	"id" text PRIMARY KEY NOT NULL,
	"error_code" text NOT NULL,
	"message" text NOT NULL,
	"operations" text NOT NULL,
	"rejected_at" timestamptz NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"program_id" text,
	"planned_session_id" text,
	"started_at" timestamptz NOT NULL,
	"ended_at" timestamptz,
	"blocks" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sets" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"block_id" text NOT NULL,
	"position" integer NOT NULL,
	"type" text NOT NULL,
	"entries" jsonb NOT NULL,
	"completed_at" timestamptz
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sabi_instance" (
	"id" text DEFAULT gen_random_uuid()::text NOT NULL,
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	CONSTRAINT "sabi_instance_singleton_check" CHECK ("sabi_instance"."singleton")
);
--> statement-breakpoint
ALTER TABLE "sabi_instance" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;
--> statement-breakpoint
DROP PUBLICATION IF EXISTS powersync;
--> statement-breakpoint
CREATE PUBLICATION powersync FOR TABLE "muscle_groups", "exercises", "progressions", "programs", "sessions", "sets", "rejected_writes";
