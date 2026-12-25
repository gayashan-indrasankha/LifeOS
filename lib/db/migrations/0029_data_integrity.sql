ALTER TABLE "task_checklist_completions" DROP CONSTRAINT "task_checklist_completions_user_task_item_date_unique";--> statement-breakpoint
ALTER TABLE "task_completions" DROP CONSTRAINT "task_completions_user_task_date_unique";--> statement-breakpoint
DROP INDEX "application_stage_history_user_date_idx";--> statement-breakpoint
DROP INDEX "daily_notes_user_date_idx";--> statement-breakpoint
DROP INDEX "habit_entries_habit_date_idx";--> statement-breakpoint
DROP INDEX "habits_user_id_idx";--> statement-breakpoint
DROP INDEX "tasks_user_schedule_idx";--> statement-breakpoint
DROP INDEX "time_off_days_user_date_idx";--> statement-breakpoint
ALTER TABLE "task_checklist_completions" ADD CONSTRAINT "task_checklist_completions_user_id_task_id_item_id_date_pk" PRIMARY KEY("user_id","task_id","item_id","date");--> statement-breakpoint
ALTER TABLE "task_completions" ADD CONSTRAINT "task_completions_user_id_task_id_date_pk" PRIMARY KEY("user_id","task_id","date");--> statement-breakpoint
CREATE INDEX "application_stage_history_user_application_idx" ON "application_stage_history" USING btree ("user_id","application_id","changed_at");--> statement-breakpoint
CREATE INDEX "day_plans_user_habit_idx" ON "day_plans" USING btree ("user_id","minimum_habit_id");--> statement-breakpoint
CREATE INDEX "grammar_mistakes_user_practice_idx" ON "grammar_mistakes" USING btree ("user_id","practice_id");--> statement-breakpoint
CREATE INDEX "internship_applications_user_task_idx" ON "internship_applications" USING btree ("user_id","follow_up_task_id");--> statement-breakpoint
CREATE INDEX "interview_practices_user_task_idx" ON "interview_practices" USING btree ("user_id","follow_up_task_id");--> statement-breakpoint
CREATE INDEX "projects_user_goal_idx" ON "projects" USING btree ("user_id","goal_id");--> statement-breakpoint
CREATE INDEX "task_completions_user_date_idx" ON "task_completions" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "tasks_user_goal_idx" ON "tasks" USING btree ("user_id","goal_id");--> statement-breakpoint
-- Tasks moved past their end date disappeared from every day. Bring them back.
UPDATE "tasks" SET "due_date" = "scheduled_date" WHERE "due_date" < "scheduled_date";--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_dates_check" CHECK ("tasks"."due_date" >= "tasks"."scheduled_date");--> statement-breakpoint
-- Accounts without a settings row were shown Asia/Colombo dates. The fallback is
-- now UTC, so store the zone that these existing accounts have been using.
INSERT INTO "user_settings" ("user_id", "timezone")
SELECT "id", 'Asia/Colombo' FROM "user"
ON CONFLICT ("user_id") DO NOTHING;--> statement-breakpoint
UPDATE "goals" SET "area" = 'Emotional Well-being' WHERE "area" = 'Emotional Well-bein';--> statement-breakpoint
UPDATE "tasks" SET "area" = 'Emotional Well-being' WHERE "area" = 'Emotional Well-bein';--> statement-breakpoint
UPDATE "habits" SET "category" = 'Emotional Well-being' WHERE "category" = 'Emotional Well-bein';--> statement-breakpoint
UPDATE "time_blocks" SET "category" = 'Emotional Well-being' WHERE "category" = 'Emotional Well-bein';--> statement-breakpoint
UPDATE "time_block_revisions" SET "category" = 'Emotional Well-being' WHERE "category" = 'Emotional Well-bein';--> statement-breakpoint
-- These tables were created after 0024 added change notifications to all others.
CREATE TRIGGER lifeos_change_notify AFTER INSERT OR UPDATE OR DELETE ON "task_completions"
FOR EACH ROW EXECUTE FUNCTION lifeos_notify_change();--> statement-breakpoint
CREATE TRIGGER lifeos_change_notify AFTER INSERT OR UPDATE OR DELETE ON "task_checklist_completions"
FOR EACH ROW EXECUTE FUNCTION lifeos_notify_change();
