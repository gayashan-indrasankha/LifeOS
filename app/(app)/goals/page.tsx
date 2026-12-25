import { requireUser } from '@/lib/auth/session';
import {
  getGoals,
  getMetrics,
  getProjects,
  getTasks,
  getTaskCompletionKeys,
  getTaskChecklistDoneByDate,
} from '@/lib/dal/life';
import { getUserSettings } from '@/lib/dal/user-settings';
import { weightTrend } from '@/lib/evidence/summary';
import { LIFE_AREAS, normalizeLifeArea } from '@/lib/life-areas';
import { isTaskFinished } from '@/lib/planning/task-recurrence';
import { getTodayInTimezone, toDateString } from '@/lib/utils/date';
import { GoalsView } from '@/components/goals/goals-view';
import { ProjectsView } from '@/components/goals/projects-view';
import { TasksView } from '@/components/goals/tasks-view';
import { LinkTabs } from '@/components/shared/link-tabs';
import { PageHeader } from '@/components/shared/page-header';

export const metadata = { title: 'Goals & Projects' };

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; show?: string }>;
}) {
  const params = await searchParams;
  const view = params.view === 'goals' || params.view === 'projects' ? params.view : 'tasks';
  const userId = (await requireUser()).id;
  const [goals, projects, tasks, metrics, settings] = await Promise.all([
    getGoals(userId),
    getProjects(userId),
    getTasks(userId, { includeChecklists: view === 'tasks' }),
    view === 'goals' ? getMetrics(userId, 'Body weight') : [],
    getUserSettings(userId),
  ]);
  const today = toDateString(getTodayInTimezone(settings.timezone));
  const [completedToday, checklistDoneByDate] =
    view === 'tasks'
      ? await Promise.all([
          getTaskCompletionKeys(userId, today, today),
          getTaskChecklistDoneByDate(userId, today, today),
        ])
      : [new Set<string>(), {}];

  const customAreas = [...goals, ...tasks]
    .map((item) => normalizeLifeArea(item.area))
    .filter((area) => area && !(LIFE_AREAS as readonly string[]).includes(area))
    .sort((first, second) => first.localeCompare(second));
  const areas = [...new Set([...LIFE_AREAS, ...customAreas])];
  const weightPoints = weightTrend(
    metrics
      .filter((metric) => metric.unit === 'kg')
      .map((metric) => ({ date: metric.date, value: metric.value })),
    settings.weekStartsOn,
    null,
  ).daily;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="Goals & projects"
        description="Start with a task, and connect it to a bigger goal whenever you are ready."
      />
      <LinkTabs
        label="Goals and projects sections"
        tabs={[
          {
            label: 'Tasks',
            href: '/goals',
            active: view === 'tasks',
            count: tasks.filter((task) => !isTaskFinished(task, today)).length,
          },
          {
            label: 'Goals',
            href: '/goals?view=goals',
            active: view === 'goals',
            count: goals.filter((goal) => !goal.archivedAt).length,
          },
          {
            label: 'Projects',
            href: '/goals?view=projects',
            active: view === 'projects',
            count: projects.filter((project) => !project.archivedAt).length,
          },
        ]}
      />
      {view === 'tasks' && (
        <TasksView
          tasks={tasks}
          today={today}
          completedToday={completedToday}
          checklistDoneByDate={checklistDoneByDate}
          options={{
            areas,
            projects: projects.map(({ id, name }) => ({ id, name })),
            goals: goals.map(({ id, title }) => ({ id, title })),
          }}
          showFinished={params.show === 'finished'}
        />
      )}
      {view === 'goals' && (
        <GoalsView goals={goals} tasks={tasks} areas={areas} weightPoints={weightPoints} />
      )}
      {view === 'projects' && (
        <ProjectsView projects={projects} goals={goals} tasks={tasks} today={today} />
      )}
    </div>
  );
}
