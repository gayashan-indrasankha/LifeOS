import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import type { goals, projects, tasks } from '@/lib/db/schema';
import { createProjectAction, editProjectAction } from '@/lib/actions/project-actions';
import { isTaskFinished } from '@/lib/planning/task-recurrence';
import { PROJECT_TYPES } from '@/lib/validations/life';
import { ActionForm } from '@/components/life/action-form';
import { AddPanel } from '@/components/shared/disclosure';
import { formatDate } from '@/components/shared/format-day';
import { ProgressBar } from '@/components/shared/progress-bar';
import { ArchiveButton } from './archive';
import { ArchivedList } from './archived-list';
import { EditPanel, StatusBadge, StatusSelect } from './entity-card';

type Goal = typeof goals.$inferSelect;
type Project = typeof projects.$inferSelect;
type Task = typeof tasks.$inferSelect;

export function ProjectsView({
  projects: allProjects,
  goals: allGoals,
  tasks: allTasks,
  today,
}: {
  projects: Project[];
  goals: Goal[];
  tasks: Task[];
  today: string;
}) {
  const active = allProjects.filter((project) => !project.archivedAt);
  const archived = allProjects.filter((project) => project.archivedAt);
  return (
    <div className="space-y-5">
      <AddPanel
        label="Add a project"
        description="A project keeps the tasks for one piece of work together."
      >
        <ActionForm
          action={createProjectAction}
          submitLabel="Create project"
          showSuccess={false}
          successConfirmation="Project created"
          className="grid gap-4 sm:grid-cols-2"
        >
          <ProjectFields goals={allGoals} />
        </ActionForm>
      </AddPanel>
      {active.length > 0 ? (
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {active.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              goals={allGoals}
              tasks={allTasks.filter((task) => task.projectId === project.id)}
              today={today}
            />
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {allProjects.length
            ? 'No active projects. Add one, or restore one from the archive.'
            : 'No projects yet. Start with one piece of work you want to organize.'}
        </p>
      )}
      <ArchivedList
        kind="project"
        items={archived.map((project) => ({
          id: project.id,
          name: project.name,
          detail: project.type,
        }))}
      />
    </div>
  );
}

function ProjectCard({
  project,
  goals: allGoals,
  tasks: linked,
  today,
}: {
  project: Project;
  goals: Goal[];
  tasks: Task[];
  today: string;
}) {
  const milestones = linked.filter((task) => task.isMilestone);
  const completed = milestones.filter((task) => task.status === 'done').length;
  const next = linked.find((task) => !isTaskFinished(task, today));
  const goal = allGoals.find((item) => item.id === project.goalId);
  const facts = [
    project.type,
    goal && `Goal: ${goal.title}`,
    project.deadline && `Due ${formatDate(project.deadline)}`,
  ].filter(Boolean);
  return (
    <li className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-base font-semibold leading-snug">{project.name}</h2>
        <StatusBadge status={project.status} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{facts.join(' · ')}</p>
      {project.description && (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{project.description}</p>
      )}
      {milestones.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 flex justify-between text-xs text-muted-foreground">
            <span>Milestones</span>
            <span className="tabular-nums">
              {completed} of {milestones.length} complete
            </span>
          </p>
          <ProgressBar
            label={`${project.name} milestones complete`}
            value={completed}
            max={milestones.length}
          />
        </div>
      )}
      <p className="mt-3 text-sm">
        <span className="text-muted-foreground">{next ? 'Next: ' : 'No open tasks yet'}</span>
        {next && (
          <Link
            href={`/goals#task-${next.id}`}
            className="font-medium text-primary hover:underline"
          >
            {next.title}
          </Link>
        )}
      </p>
      {project.repositoryUrl && (
        <a
          href={project.repositoryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline sm:min-h-9"
        >
          Repository
          <ExternalLink aria-hidden="true" className="size-3.5" />
        </a>
      )}
      <div className="-mx-2 -mb-2 mt-3 flex flex-wrap items-start gap-1 border-t px-2 pt-2">
        <EditPanel label="Edit project">
          <ActionForm
            action={editProjectAction}
            submitLabel="Save project"
            showSuccess={false}
            successConfirmation="Project saved"
            className="grid gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="id" value={project.id} />
            <ProjectFields project={project} goals={allGoals} />
          </ActionForm>
        </EditPanel>
        <ArchiveButton kind="project" id={project.id} />
      </div>
    </li>
  );
}

function ProjectFields({ project, goals: allGoals }: { project?: Project; goals: Goal[] }) {
  // Keep an older saved type selectable, or saving the form would change it.
  const types = new Set<string>([...(project ? [project.type] : []), ...PROJECT_TYPES]);
  return (
    <>
      <label className="text-sm font-medium">
        Project name
        <input
          name="name"
          required
          maxLength={160}
          defaultValue={project?.name}
          placeholder="What are you working on?"
          className="field mt-1.5"
        />
      </label>
      <label className="text-sm font-medium">
        Project type
        <select name="type" defaultValue={project?.type ?? 'General'} className="field mt-1.5">
          {[...types].map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-2">
        Description
        <textarea
          name="description"
          maxLength={2000}
          defaultValue={project?.description ?? ''}
          placeholder="A short note about this project"
          className="field mt-1.5 min-h-20"
        />
      </label>
      <label className="text-sm font-medium">
        Related goal
        <select name="goalId" defaultValue={project?.goalId ?? ''} className="field mt-1.5">
          <option value="">None</option>
          {allGoals.map((goal) => (
            <option key={goal.id} value={goal.id}>
              {goal.title}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Deadline
        <input
          type="date"
          name="deadline"
          defaultValue={project?.deadline ?? ''}
          className="field mt-1.5"
        />
      </label>
      <label className="text-sm font-medium sm:col-span-2">
        Repository URL
        <input
          type="url"
          name="repositoryUrl"
          defaultValue={project?.repositoryUrl ?? ''}
          placeholder="https://…"
          className="field mt-1.5"
        />
      </label>
      {project && <StatusSelect defaultValue={project.status} />}
    </>
  );
}
