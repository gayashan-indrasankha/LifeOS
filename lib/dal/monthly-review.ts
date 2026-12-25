import { and, eq, gte, lte } from 'drizzle-orm';
import { monthlyReviewRange, type MonthlyReviewData } from '@/lib/analytics/monthly-review';
import { db } from '@/lib/db';
import {
  dailyNotes,
  englishPractices,
  internshipApplications,
  interviewPractices,
  mealLogs,
  metricEntries,
  milestoneReviews,
  topicPractices,
} from '@/lib/db/schema';
import { getEntriesByUserAndDateRange } from './habit-entries';
import { getHistoricalHabitsByUser } from './habits';
import { getGoals, getProjects, getTaskCompletions, getTasks } from './life';

/** Everything the monthly review needs: this month, and last month to compare with. */
export async function getMonthlyReviewData(
  userId: string,
  settings: { timezone: string; weekStartsOn: number; nutritionEnabled: boolean },
  today: string,
): Promise<MonthlyReviewData> {
  const { start, previousStart } = monthlyReviewRange(today);
  const inMonth = (
    table:
      | typeof topicPractices
      | typeof interviewPractices
      | typeof englishPractices
      | typeof metricEntries
      | typeof dailyNotes
      | typeof mealLogs,
  ) => and(eq(table.userId, userId), gte(table.date, start), lte(table.date, today));

  const [
    goals,
    projects,
    tasks,
    taskCompletions,
    habits,
    habitEntries,
    study,
    interviews,
    english,
    applications,
    portfolioReviews,
    metrics,
    journal,
    meals,
  ] = await Promise.all([
    getGoals(userId),
    getProjects(userId),
    getTasks(userId, { includeChecklists: false, includeDetails: false }),
    getTaskCompletions(userId, previousStart, today),
    getHistoricalHabitsByUser(userId),
    getEntriesByUserAndDateRange(userId, previousStart, today),
    db
      .select({
        date: topicPractices.date,
        correct: topicPractices.correct,
        total: topicPractices.total,
      })
      .from(topicPractices)
      .where(inMonth(topicPractices)),
    db
      .select({ date: interviewPractices.date })
      .from(interviewPractices)
      .where(inMonth(interviewPractices)),
    db
      .select({ date: englishPractices.date })
      .from(englishPractices)
      .where(inMonth(englishPractices)),
    db
      .select({
        stage: internshipApplications.stage,
        appliedOn: internshipApplications.appliedOn,
        followUpDate: internshipApplications.followUpDate,
      })
      .from(internshipApplications)
      .where(eq(internshipApplications.userId, userId)),
    db
      .select({ state: milestoneReviews.state, reviewedOn: milestoneReviews.reviewedOn })
      .from(milestoneReviews)
      .where(eq(milestoneReviews.userId, userId)),
    db.select().from(metricEntries).where(inMonth(metricEntries)),
    db.select({ date: dailyNotes.date }).from(dailyNotes).where(inMonth(dailyNotes)),
    settings.nutritionEnabled
      ? db.select({ status: mealLogs.status }).from(mealLogs).where(inMonth(mealLogs))
      : null,
  ]);
  return {
    timezone: settings.timezone,
    weekStartsOn: settings.weekStartsOn,
    goals,
    projects,
    tasks,
    taskCompletions,
    habits,
    habitEntries,
    study,
    interviews,
    english,
    applications,
    portfolioReviews,
    metrics,
    journalDays: journal.map((note) => note.date),
    meals,
  };
}
