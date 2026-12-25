import type { goals, tasks } from '@/lib/db/schema';
import { createGoalAction, editGoalAction } from '@/lib/actions/goal-actions';
import { normalizeLifeArea } from '@/lib/life-areas';
import { ActionForm } from '@/components/life/action-form';
import { AreaField } from '@/components/life/area-field';
import { DeleteGoalButton } from '@/components/life/delete-goal-button';
import { GoalWeightTrend } from '@/components/life/goal-weight-trend';
import { AddPanel } from '@/components/shared/disclosure';
import { formatDate } from '@/components/shared/format-day';
import { ProgressBar } from '@/components/shared/progress-bar';
import { ArchiveButton } from './archive';
import { ArchivedList } from './archived-list';
import { EditPanel, StatusBadge, StatusSelect } from './entity-card';

type Goal = typeof goals.$inferSelect;
type Task = typeof tasks.$inferSelect;
type WeightPoint = { date: string; value: number };

export function GoalsView({
  goals: allGoals,
  tasks: allTasks,
  areas,
  weightPoints,
}: {
  goals: Goal[];
  tasks: Task[];
  areas: string[];
  weightPoints: WeightPoint[];
}) {
  const active = allGoals.filter((goal) => !goal.archivedAt);
  const archived = allGoals.filter((goal) => goal.archivedAt);
  const groups = areas
    .map((area) => ({
      area,
      goals: active.filter((goal) => normalizeLifeArea(goal.area) === area),
    }))
    .filter((group) => group.goals.length);

  return (
    <div className="space-y-5">
      <AddPanel
        label="Add a goal"
        description="A goal is a result you want to reach. Tasks and projects can point to it."
      >
        <ActionForm
          action={createGoalAction}
          submitLabel="Create goal"
          showSuccess={false}
          successConfirmation="Goal created"
          className="grid gap-4 sm:grid-cols-2"
        >
          <GoalFields areas={areas} />
        </ActionForm>
      </AddPanel>
      <div className="grid items-start gap-x-3 gap-y-5 lg:grid-cols-2">
        {groups.map((group) => (
          <section key={group.area} className="min-w-0" aria-label={`${group.area} goals`}>
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{group.area}</h2>
            <ul className="space-y-3">
              {group.goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  tasks={allTasks.filter((task) => task.goalId === goal.id)}
                  areas={areas}
                  weightPoints={weightPoints}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {!active.length && (
        <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {allGoals.length
            ? 'No active goals. Add one, or restore one from the archive.'
            : 'No goals yet. Start with one result that matters to you.'}
        </p>
      )}
      <ArchivedList
        kind="goal"
        items={archived.map((goal) => ({
          id: goal.id,
          name: goal.title,
          detail: normalizeLifeArea(goal.area),
        }))}
      />
    </div>
  );
}

function GoalCard({
  goal,
  tasks: linked,
  areas,
  weightPoints,
}: {
  goal: Goal;
  tasks: Task[];
  areas: string[];
  weightPoints: WeightPoint[];
}) {
  const done = linked.filter((task) => task.status === 'done').length;
  const tracksWeight = goal.targetUnit === 'kg' && normalizeLifeArea(goal.area) === 'Fitness';
  const facts = [
    goal.targetValue != null && `Target ${goal.targetValue} ${goal.targetUnit ?? ''}`.trim(),
    goal.targetDate && `By ${formatDate(goal.targetDate)}`,
  ].filter(Boolean);
  return (
    <li className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words text-base font-semibold leading-snug">{goal.title}</h3>
        <StatusBadge status={goal.status} />
      </div>
      {goal.description && (
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{goal.description}</p>
      )}
      {facts.length > 0 && <p className="mt-2 text-sm font-medium">{facts.join(' · ')}</p>}
      {linked.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-xs text-muted-foreground">
            {done} of {linked.length} linked {linked.length === 1 ? 'task' : 'tasks'} done
          </p>
          <ProgressBar label={`${goal.title} tasks done`} value={done} max={linked.length} />
        </div>
      )}
      {tracksWeight && <GoalWeightTrend points={weightPoints} target={goal.targetValue} />}
      <div className="-mx-2 -mb-2 mt-3 flex flex-wrap items-start gap-1 border-t px-2 pt-2">
        <EditPanel label="Edit goal">
          <ActionForm
            action={editGoalAction}
            submitLabel="Save goal"
            showSuccess={false}
            successConfirmation="Goal saved"
            className="grid gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="id" value={goal.id} />
            <GoalFields goal={goal} areas={areas} />
          </ActionForm>
        </EditPanel>
        <ArchiveButton kind="goal" id={goal.id} />
        <span className="ml-auto">
          <DeleteGoalButton id={goal.id} title={goal.title} />
        </span>
      </div>
    </li>
  );
}

function GoalFields({ goal, areas }: { goal?: Goal; areas: string[] }) {
  return (
    <>
      <label className="text-sm font-medium">
        Goal title
        <input
          name="title"
          required
          maxLength={160}
          defaultValue={goal?.title}
          placeholder="What do you want to achieve?"
          className="field mt-1.5"
        />
      </label>
      <AreaField
        label="Life area"
        options={areas}
        defaultValue={goal ? normalizeLifeArea(goal.area) : undefined}
      />
      <label className="text-sm font-medium sm:col-span-2">
        Description
        <textarea
          name="description"
          maxLength={2000}
          defaultValue={goal?.description ?? ''}
          className="field mt-1.5 min-h-20"
        />
      </label>
      <label className="text-sm font-medium">
        Target date
        <input
          type="date"
          name="targetDate"
          defaultValue={goal?.targetDate ?? ''}
          className="field mt-1.5"
        />
      </label>
      <label className="text-sm font-medium">
        Priority
        <select name="priority" defaultValue={goal?.priority ?? 2} className="field mt-1.5">
          <option value="1">High</option>
          <option value="2">Medium</option>
          <option value="3">Low</option>
        </select>
      </label>
      <label className="text-sm font-medium">
        Measurable target
        <input
          type="number"
          step="any"
          min="0"
          name="targetValue"
          defaultValue={goal?.targetValue ?? ''}
          placeholder="e.g. 12"
          className="field mt-1.5"
        />
      </label>
      <label className="text-sm font-medium">
        Unit
        <input
          name="targetUnit"
          maxLength={32}
          defaultValue={goal?.targetUnit ?? ''}
          placeholder="kg, books, applications"
          className="field mt-1.5"
        />
      </label>
      {goal && <StatusSelect defaultValue={goal.status} />}
    </>
  );
}
