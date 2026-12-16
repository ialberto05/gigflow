ALTER TABLE "shifts" ADD COLUMN "engaged_minutes" integer;--> statement-breakpoint
ALTER TABLE "shifts" ADD COLUMN "engaged_miles_tenths" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "local_min_wage_cents" integer;--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_engaged_within_shift" CHECK ("shifts"."engaged_minutes" is null or ("shifts"."engaged_minutes" >= 0 and "shifts"."engaged_minutes" <= "shifts"."minutes"));--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_engaged_miles_nonnegative" CHECK ("shifts"."engaged_miles_tenths" is null or "shifts"."engaged_miles_tenths" >= 0);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_local_min_wage_range" CHECK ("users"."local_min_wage_cents" is null or ("users"."local_min_wage_cents" > 0 and "users"."local_min_wage_cents" <= 10000));