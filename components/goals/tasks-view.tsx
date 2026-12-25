import type { tasks } from '@/lib/db/schema';
import { createTaskAction } from '@/lib/actions/task-actions';
import { isTaskFinished } from '@/lib/planning/task-recurrence';
import { ActionForm } from '@/components/life/action-form';
import { AddPanel } from '@/components/shared/disclosure';
import { FinishedTasks } from './finished-tasks';
import { TaskFields, type TaskFormOptions } from './task-fields';
import { TaskList } from './task-list';

type Task = typeof tasks.$inferSelect;

export function TasksView({
  tasks: allTasks,
  today,
  completedToday,
  checklistDoneByDate,
  options,
  showFinished,
}: {
  tasks: Task[];
  today: string;
  completedToday: ReadonlySet<string>;
  checklistDoneByDate: Record<string, string[]>;
  options: TaskFormOptions;
  showFinished: boolean;
}) {
  const finished = allTasks
    .filter((task) => isTaskFinished(task, today))
    .sort(
      (a, b) => (b.completedAt ?? b.updatedAt).getTime() - (a.completedAt ?? a.updatedAt).getTime(),
    )
    .map((task) => ({
      id: task.id,
      title: task.title,
      area: task.area,
      status: task.status,
      endedOn: ['done', 'cancelled'].includes(task.status) ? null : task.dueDate,
    }));
  return (
    <div className="space-y-4">
      <AddPanel label="Add a task">
        <ActionForm
          action={createTaskAction}
          submitLabel="Add task"
          showSuccess={false}
          successConfirmation="Task added"
          className="grid gap-4 sm:grid-cols-2"
        >
          <TaskFields startDate={today} {...options} />
        </ActionForm>
      </AddPanel>
      <TaskList
        tasks={allTasks.filter((task) => !isTaskFinished(task, today))}
        today={today}
        completedToday={[...completedToday]}
        checklistDoneByDate={checklistDoneByDate}
        options={options}
      />
      <FinishedTasks tasks={finished} open={showFinished} />
    </div>
  );
}
