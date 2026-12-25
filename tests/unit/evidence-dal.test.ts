import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '@/lib/db/schema';
import { pipelineSummary } from '@/lib/evidence/summary';
import { createTestDatabase, type TestDatabase } from './support/database';

const state = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('@/lib/db', () => ({
  get db() {
    return state.db;
  },
}));

import {
  getApplicationHistory,
  getApplicationPipeline,
  getApplicationsPage,
  getInterviewPracticePage,
  getPracticeCounts,
} from '@/lib/dal/evidence';

const TODAY = '2026-10-09';
const stages = [
  'saved',
  'applied',
  'online_assessment',
  'technical_interview',
  'hr_interview',
  'offer',
  'rejected',
  'withdrawn',
];
let database: TestDatabase;
let applications: (typeof schema.internshipApplications.$inferSelect)[];

describe('evidence queries', () => {
  beforeAll(async () => {
    database = await createTestDatabase(['owner', 'other']);
    state.db = database.db;
    const { db } = database;
    const values = Array.from({ length: 30 }, (_, index) => ({
      userId: 'owner',
      company: `Company ${index}`,
      roleTitle: 'Intern',
      roleTrack: index % 3 === 0 ? 'AI' : 'SE',
      stage: stages[index % stages.length],
      appliedOn: index % stages.length === 0 ? null : '2026-10-01',
      followUpDate: index % 2 ? '2026-10-05' : null,
      updatedAt: new Date(Date.UTC(2026, 9, 1, 0, index)),
    }));
    applications = await db.insert(schema.internshipApplications).values(values).returning();
    const [foreign] = await db
      .insert(schema.internshipApplications)
      .values({ userId: 'other', company: 'Other', roleTitle: 'Intern', roleTrack: 'SE' })
      .returning();
    await db.insert(schema.applicationStageHistory).values([
      ...applications.map(({ id, stage }) => ({
        userId: 'owner',
        applicationId: id,
        toStage: stage,
        changedAt: new Date('2026-10-02T00:00:00Z'),
      })),
      {
        userId: 'owner',
        applicationId: applications[0].id,
        toStage: 'applied',
        changedAt: new Date('2026-10-03T00:00:00Z'),
      },
      { userId: 'other', applicationId: foreign.id, toStage: 'saved' },
    ]);
    await db.insert(schema.interviewPractices).values(
      ['OOP', 'oop', 'SQL', 'Git'].map((topicText, index) => ({
        userId: 'owner',
        topicText,
        date: index === 3 ? '2026-08-01' : TODAY,
        roleTrack: 'SE',
        type: 'mock',
      })),
    );
    await db.insert(schema.englishPractices).values({
      userId: 'owner',
      topic: 'Demo',
      type: 'grammar',
      date: TODAY,
      durationMinutes: 25,
    });
  }, 120_000);
  afterAll(() => database?.client.close());

  it('pages through every application once, newest first', async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) => getApplicationsPage('owner', { page, pageSize: 12 })),
    );
    expect(pages.map((page) => page.items.length)).toEqual([12, 12, 6]);
    expect(pages[0]).toMatchObject({ total: 30, page: 1, pages: 3 });
    const names = pages.flatMap((page) => page.items.map((item) => item.company));
    expect(names).toEqual(Array.from({ length: 30 }, (_, index) => `Company ${29 - index}`));
  });

  it('filters, and moves an out-of-range page to the last one', async () => {
    const result = await getApplicationsPage('owner', { track: 'AI', page: 99, pageSize: 4 });
    expect(result).toMatchObject({ total: 10, page: 3, pages: 3 });
    expect(result.items.every((item) => item.roleTrack === 'AI')).toBe(true);
    expect(await getApplicationsPage('owner', { stage: 'custom', page: NaN })).toMatchObject({
      total: 0,
      page: 1,
      pages: 1,
      items: [],
    });
  });

  it('counts the pipeline in SQL exactly like the in-memory summary', async () => {
    const counts = await getApplicationPipeline('owner', TODAY);
    expect(counts).toEqual({ total: 30, ...pipelineSummary(applications, TODAY) });
    expect(counts.overdue).toBeGreaterThan(0);
  });

  it('returns the whole history of the requested applications only', async () => {
    const ids = [applications[0].id, applications[1].id];
    const history = await getApplicationHistory('owner', ids);
    expect(history).toHaveLength(3);
    expect(history[0]).toMatchObject({ applicationId: ids[0], toStage: 'applied' });
    expect(await getApplicationHistory('other', ids)).toEqual([]);
    expect(await getApplicationHistory('owner', [])).toEqual([]);
  });

  it('counts practice since a day, independent of the page size', async () => {
    expect(await getPracticeCounts('owner', '2026-10-01')).toEqual({
      interviews: { sessions: 3, topics: 2 },
      english: { sessions: 1, minutes: 25 },
    });
    expect(await getPracticeCounts('other', '2026-10-01')).toEqual({
      interviews: { sessions: 0, topics: 0 },
      english: { sessions: 0, minutes: 0 },
    });
    expect(await getInterviewPracticePage('owner', { pageSize: 3 })).toMatchObject({
      total: 4,
      pages: 2,
    });
  });
});
