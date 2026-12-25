import { and, desc, eq, count, gte, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  applicationStageHistory,
  englishPractices,
  internshipApplications,
  interviewPractices,
} from '@/lib/db/schema';
import { ACTIVE_STAGES, INTERVIEW_STAGES } from '@/lib/evidence/summary';

export interface PageRequest {
  page?: number;
  pageSize?: number;
}

/** Clamp a requested page to the pages that exist. */
function pageWindow(total: number, { page = 1, pageSize = 20 }: PageRequest) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(Math.trunc(page) || 1, 1), pages);
  return { page: current, pages, limit: pageSize, offset: (current - 1) * pageSize };
}

export async function getApplicationsPage(
  userId: string,
  options: PageRequest & { track?: string; stage?: string } = {},
) {
  const filter = and(
    eq(internshipApplications.userId, userId),
    options.track ? eq(internshipApplications.roleTrack, options.track) : undefined,
    options.stage ? eq(internshipApplications.stage, options.stage) : undefined,
  );
  const [{ total }] = await db
    .select({ total: count() })
    .from(internshipApplications)
    .where(filter);
  const { page, pages, limit, offset } = pageWindow(total, options);
  const items = await db
    .select()
    .from(internshipApplications)
    .where(filter)
    .orderBy(desc(internshipApplications.updatedAt), desc(internshipApplications.id))
    .limit(limit)
    .offset(offset);
  return { items, total, page, pages };
}

/** Full stage history of the given applications, newest first. */
export async function getApplicationHistory(userId: string, applicationIds: string[]) {
  if (!applicationIds.length) return [];
  return db
    .select()
    .from(applicationStageHistory)
    .where(
      and(
        eq(applicationStageHistory.userId, userId),
        inArray(applicationStageHistory.applicationId, applicationIds),
      ),
    )
    .orderBy(desc(applicationStageHistory.changedAt), desc(applicationStageHistory.id));
}

/** The numbers of `pipelineSummary`, counted over every application in SQL. */
export async function getApplicationPipeline(userId: string, today: string) {
  const { stage, appliedOn, followUpDate } = internshipApplications;
  const countWhere = (condition: ReturnType<typeof and>) =>
    sql<number>`count(*) filter (where ${condition})::int`;
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      submitted: countWhere(isNotNull(appliedOn)),
      active: countWhere(inArray(stage, ACTIVE_STAGES)),
      assessments: countWhere(eq(stage, 'online_assessment')),
      interviews: countWhere(inArray(stage, INTERVIEW_STAGES)),
      offers: countWhere(eq(stage, 'offer')),
      rejected: countWhere(eq(stage, 'rejected')),
      overdue: countWhere(and(lt(followUpDate, today), inArray(stage, ACTIVE_STAGES))),
    })
    .from(internshipApplications)
    .where(eq(internshipApplications.userId, userId));
  return row;
}

/** Practice totals since a day, independent of how many rows a page shows. */
export async function getPracticeCounts(userId: string, since: string) {
  const [[interviews], [english]] = await Promise.all([
    db
      .select({
        sessions: count(),
        topics: sql<number>`count(distinct lower(${interviewPractices.topicText}))::int`,
      })
      .from(interviewPractices)
      .where(and(eq(interviewPractices.userId, userId), gte(interviewPractices.date, since))),
    db
      .select({
        sessions: count(),
        minutes: sql<number>`coalesce(sum(${englishPractices.durationMinutes}), 0)::int`,
      })
      .from(englishPractices)
      .where(and(eq(englishPractices.userId, userId), gte(englishPractices.date, since))),
  ]);
  return { interviews, english };
}

export async function getInterviewPracticePage(userId: string, options: PageRequest = {}) {
  const filter = eq(interviewPractices.userId, userId);
  const [{ total }] = await db.select({ total: count() }).from(interviewPractices).where(filter);
  const { page, pages, limit, offset } = pageWindow(total, options);
  const items = await db
    .select()
    .from(interviewPractices)
    .where(filter)
    .orderBy(desc(interviewPractices.date), desc(interviewPractices.createdAt))
    .limit(limit)
    .offset(offset);
  return { items, total, page, pages };
}

export async function getEnglishPracticePage(userId: string, options: PageRequest = {}) {
  const filter = eq(englishPractices.userId, userId);
  const [{ total }] = await db.select({ total: count() }).from(englishPractices).where(filter);
  const { page, pages, limit, offset } = pageWindow(total, options);
  const items = await db
    .select()
    .from(englishPractices)
    .where(filter)
    .orderBy(desc(englishPractices.date), desc(englishPractices.createdAt))
    .limit(limit)
    .offset(offset);
  return { items, total, page, pages };
}
