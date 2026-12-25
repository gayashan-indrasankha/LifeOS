import { asc, eq } from 'drizzle-orm';
import { requireUser } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { interviewTopics } from '@/lib/db/schema';
import {
  getApplicationHistory,
  getApplicationPipeline,
  getApplicationsPage,
  getEnglishPracticePage,
  getInterviewPracticePage,
  getPracticeCounts,
} from '@/lib/dal/evidence';
import { getUserSettings } from '@/lib/dal/user-settings';
import { addCalendarDays } from '@/lib/planning/time-blocks';
import { getTodayInTimezone, serverNow, toDateString } from '@/lib/utils/date';
import { ApplicationsView } from '@/components/evidence/applications-view';
import { PracticeView } from '@/components/evidence/practice-view';
import { EnglishPracticeCard } from '@/components/life/english-practice-card';
import { EnglishPracticeForm } from '@/components/life/english-practice-form';
import { InterviewPracticeCard } from '@/components/life/interview-practice-card';
import { InterviewPracticeForm } from '@/components/life/interview-practice-form';
import { LinkTabs } from '@/components/shared/link-tabs';
import { PageHeader } from '@/components/shared/page-header';

export const metadata = { title: 'Career' };

const tabs = [
  { id: 'applications', label: 'Applications' },
  { id: 'interviews', label: 'Interviews' },
  { id: 'english', label: 'English' },
] as const;

type ViewProps = { userId: string; today: string; timezone: string; page: number };

export default async function CareerPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; page?: string; track?: string; stage?: string }>;
}) {
  const query = await searchParams;
  const tab = tabs.find((item) => item.id === query.tab)?.id ?? 'applications';
  const userId = (await requireUser()).id;
  const { timezone } = await getUserSettings(userId);
  const view = {
    userId,
    timezone,
    today: toDateString(getTodayInTimezone(timezone)),
    page: Number(query.page) || 1,
  };
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="Career"
        description="Track internship applications and the practice that prepares you for them."
      />
      <LinkTabs
        label="Career sections"
        tabs={tabs.map(({ id, label }) => ({
          label,
          href: `/goals/evidence?tab=${id}`,
          active: tab === id,
        }))}
      />
      {tab === 'applications' && (
        <Applications {...view} track={query.track ?? ''} stage={query.stage ?? ''} />
      )}
      {tab === 'interviews' && <Interviews {...view} />}
      {tab === 'english' && <English {...view} />}
    </div>
  );
}

async function Applications({
  userId,
  today,
  timezone,
  page,
  track,
  stage,
}: ViewProps & { track: string; stage: string }) {
  const [result, pipeline] = await Promise.all([
    getApplicationsPage(userId, { page, track, stage }),
    getApplicationPipeline(userId, today),
  ]);
  const history = await getApplicationHistory(
    userId,
    result.items.map((item) => item.id),
  );
  return (
    <ApplicationsView
      applications={result.items}
      history={history}
      pipeline={pipeline}
      page={result.page}
      pages={result.pages}
      track={track}
      stage={stage}
      today={today}
      timezone={timezone}
    />
  );
}

async function Interviews({ userId, today, timezone, page }: ViewProps) {
  const [result, counts, catalog] = await Promise.all([
    getInterviewPracticePage(userId, { page }),
    getPracticeCounts(userId, addCalendarDays(today, -180)),
    db
      .select({ id: interviewTopics.id, title: interviewTopics.title })
      .from(interviewTopics)
      .where(eq(interviewTopics.userId, userId))
      .orderBy(asc(interviewTopics.title)),
  ]);
  const topicTitles = new Map(catalog.map((topic) => [topic.id, topic.title]));
  return (
    <PracticeView
      id="interviews"
      title="Interview practice"
      stats={[
        { name: 'Sessions, last 180 days', value: counts.interviews.sessions },
        { name: 'Different topics', value: counts.interviews.topics },
      ]}
      form={<InterviewPracticeForm today={today} />}
      emptyText="No interview practice yet. Record a topic after your first session."
      page={result.page}
      pages={result.pages}
    >
      {result.items.map((item) => (
        <InterviewPracticeCard
          key={item.id}
          practice={{
            id: item.id,
            date: item.date,
            createdAt: item.createdAt.toISOString(),
            roleTrack: item.roleTrack,
            topic: item.topicText ?? topicTitles.get(item.topicId ?? '') ?? 'Topic',
            type: item.type,
            durationMinutes: item.durationMinutes,
          }}
          today={today}
          renderedAt={serverNow().toISOString()}
          timezone={timezone}
        />
      ))}
    </PracticeView>
  );
}

async function English({ userId, today, timezone, page }: ViewProps) {
  const [result, counts] = await Promise.all([
    getEnglishPracticePage(userId, { page }),
    getPracticeCounts(userId, addCalendarDays(today, -180)),
  ]);
  return (
    <PracticeView
      id="english"
      title="English practice"
      stats={[
        { name: 'Sessions, last 180 days', value: counts.english.sessions },
        { name: 'Minutes', value: counts.english.minutes },
      ]}
      form={<EnglishPracticeForm today={today} />}
      emptyText="No English practice yet. Record your first session."
      page={result.page}
      pages={result.pages}
    >
      {result.items.map((item) => (
        <EnglishPracticeCard
          key={item.id}
          practice={{
            id: item.id,
            date: item.date,
            createdAt: item.createdAt.toISOString(),
            type: item.type,
            topic: item.topic,
            durationMinutes: item.durationMinutes,
          }}
          today={today}
          renderedAt={serverNow().toISOString()}
          timezone={timezone}
        />
      ))}
    </PracticeView>
  );
}
