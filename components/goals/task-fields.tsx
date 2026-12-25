'use client';

import type { tasks } from '@/lib/db/schema';
import { AreaField } from '@/components/life/area-field';
import { TaskRepeatField } from '@/components/life/task-repeat-field';

export type TaskFormOptions = {
  areas: string[];
  projects: { id: string; name: string }[];
  goals: { id: string; title: string }[];
};

type Task = typeof tasks.$inferSelect;

/** The fields of a task, shared by the add and edit forms. */
export function TaskFields({
  task,
  area,
  startDate = '',
  areas,
  projects,
  goals,
}: TaskFormOptions & { task?: Task; area?: string; startDate?: string }) {
  return (
    <>
      <label className="text-sm font-medium">
        Task title
        <input
          name="title"
          required
          maxLength={160}
          defaultValue={task?.title}
          placeholder="What do you want to get done?"
          className="field mt-1.5"
        />
      </label>
      <AreaField label="Area" options={areas} defaultValue={area} />
      <label className="text-sm font-medium">
        Start date
        <input
          type="date"
          name="scheduledDate"
          defaultValue={task ? (task.scheduledDate ?? '') : startDate}
          className="field mt-1.5"
        />
      </label>
      <label className="text-sm font-medium">
        End date
        <input
          type="date"
          name="dueDate"
          defaultValue={task?.dueDate ?? ''}
          className="field mt-1.5"
        />
      </label>
      <details open={Boolean(task)} className="sm:col-span-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-primary sm:min-h-9">
          More task details
        </summary>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Details
            <textarea
              name="details"
              maxLength={4000}
              defaultValue={task?.details ?? ''}
              className="field mt-1.5 min-h-24"
            />
          </label>
          <label className="text-sm font-medium">
            Project
            <select name="projectId" defaultValue={task?.projectId ?? ''} className="field mt-1.5">
              <option value="">None</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Goal
            <select name="goalId" defaultValue={task?.goalId ?? ''} className="field mt-1.5">
              <option value="">None</option>
              {goals.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Priority
            <select name="priority" defaultValue={task?.priority ?? 2} className="field mt-1.5">
              <option value="1">High</option>
              <option value="2">Medium</option>
              <option value="3">Low</option>
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 self-end text-sm font-medium">
            <input type="checkbox" name="isMilestone" defaultChecked={task?.isMilestone} />
            Project milestone
          </label>
          <TaskRepeatField
            initial={task?.recurrence}
            weekdays={task?.weekdays}
            checklist={task?.checklist}
            checklistResetDaily={task?.checklistResetDaily}
          />
        </div>
      </details>
    </>
  );
}
