'use client';

import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { tasks } from '@/lib/db/schema';
import { normalizeLifeArea } from '@/lib/life-areas';
import { occursOn } from '@/lib/planning/task-recurrence';
import { TaskRow } from './task-row';
import type { TaskFormOptions } from './task-fields';

type Task = typeof tasks.$inferSelect;

const filters: Record<string, { label: string; matches: (task: Task, today: string) => boolean }> =
  {
    all: { label: 'All open tasks', matches: () => true },
    today: {
      label: 'For today',
      matches: (task, today) =>
        task.recurrence === 'once'
          ? Boolean(task.scheduledDate && task.scheduledDate <= today)
          : occursOn(task, today),
    },
    overdue: {
      label: 'Overdue',
      matches: (task, today) =>
        task.recurrence === 'once' && Boolean(task.dueDate && task.dueDate < today),
    },
    unplanned: { label: 'No date yet', matches: (task) => !task.scheduledDate },
    repeating: { label: 'Repeating', matches: (task) => task.recurrence !== 'once' },
  };

/** Open tasks grouped by life area, with search and filters. */
export function TaskList({
  tasks: openTasks,
  today,
  completedToday,
  checklistDoneByDate,
  options,
}: {
  tasks: Task[];
  today: string;
  completedToday: string[];
  checklistDoneByDate: Record<string, string[]>;
  options: TaskFormOptions;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [area, setArea] = useState('');
  const search = query.trim().toLowerCase();
  const visible = openTasks.filter(
    (task) =>
      task.title.toLowerCase().includes(search) &&
      (!area || normalizeLifeArea(task.area) === area) &&
      filters[filter].matches(task, today),
  );
  const usedAreas = options.areas.filter((item) =>
    openTasks.some((task) => normalizeLifeArea(task.area) === item),
  );
  const groups = usedAreas
    .map((name) => ({
      name,
      tasks: visible.filter((task) => normalizeLifeArea(task.area) === name),
    }))
    .filter((group) => group.tasks.length);

  if (!openTasks.length)
    return (
      <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        No open tasks. Add one to get started.
      </p>
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_13rem]">
        <div className="relative col-span-2 sm:col-span-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="field pl-10"
          />
        </div>
        <select
          aria-label="Show tasks"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="field"
        >
          {Object.entries(filters).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by area"
          value={area}
          onChange={(event) => setArea(event.target.value)}
          className="field"
        >
          <option value="">All areas</option>
          {usedAreas.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>
      <p role="status" className="sr-only">
        {visible.length} of {openTasks.length} tasks shown
      </p>
      {groups.map((group) => (
        <section
          key={group.name}
          aria-label={`${group.name} tasks`}
          className="overflow-hidden rounded-2xl border bg-card"
        >
          <details open className="group/area">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 bg-muted/40 px-4 text-sm hover:bg-muted/70 sm:px-5 [&::-webkit-details-marker]:hidden">
              <h2 className="font-semibold">{group.name}</h2>
              <span className="flex-1 tabular-nums text-muted-foreground">
                {group.tasks.length}
              </span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 text-muted-foreground transition-transform group-open/area:rotate-180"
              />
            </summary>
            <ul className="divide-y border-t">
              {group.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  area={group.name}
                  today={today}
                  doneToday={completedToday.includes(`${task.id}:${today}`)}
                  checklistDoneIds={checklistDoneByDate[`${task.id}:${today}`] ?? []}
                  options={options}
                />
              ))}
            </ul>
          </details>
        </section>
      ))}
      {!groups.length && (
        <div className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          <p>No tasks match.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('all');
              setArea('');
            }}
            className="mt-1 min-h-11 font-semibold text-primary hover:underline sm:min-h-9"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
