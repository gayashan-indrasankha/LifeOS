import { describe, expect, it } from 'vitest';
import {
  dueDateAfterMove,
  isTaskFinished,
  occursOn,
  taskOccurrences,
  type Task,
} from '@/lib/planning/task-recurrence';
import { TaskSchema } from '@/lib/validations/life';

const task = {
  id: 'task-1',
  title: 'Review notes',
  scheduledDate: '2026-10-15',
  dueDate: '2026-10-21',
  recurrence: 'daily',
  weekdays: null,
  status: 'todo',
  dailyPriority: null,
} as Task;

describe('repeating tasks', () => {
  it('creates a separate daily occurrence within inclusive dates', () => {
    const dates = taskOccurrences(
      [task],
      '2026-10-14',
      '2026-10-22',
      new Set(['task-1:2026-10-16']),
    );
    expect(dates.map((item) => item.scheduledDate)).toEqual([
      '2026-10-15',
      '2026-10-16',
      '2026-10-17',
      '2026-10-18',
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
    ]);
    expect(dates.map((item) => item.status)).toEqual([
      'todo',
      'done',
      'todo',
      'todo',
      'todo',
      'todo',
      'todo',
    ]);
  });

  it('uses Monday-first selected weekdays', () => {
    const weekly = { ...task, recurrence: 'weekly', weekdays: '1100001' };
    expect(occursOn(weekly, '2026-10-19')).toBe(true);
    expect(occursOn(weekly, '2026-10-20')).toBe(true);
    expect(occursOn(weekly, '2026-10-18')).toBe(true);
    expect(occursOn(weekly, '2026-10-21')).toBe(false);
    expect(occursOn(weekly, '2026-10-22')).toBe(false);
  });

  describe('one-time tasks', () => {
    const once = { ...task, recurrence: 'once' };
    const none = new Set<string>();
    const show = (item: Task, start: string, end: string, today: string) =>
      taskOccurrences([item], start, end, none, 'UTC', today).map((entry) => [
        entry.scheduledDate,
        entry.status,
        entry.carriedOver,
      ]);

    it('appears once in a week, on its scheduled day', () => {
      const week = show(once, '2026-10-12', '2026-10-25', '2026-10-13');
      expect(week).toEqual([['2026-10-15', 'todo', false]]);
    });

    it('stays reachable on today while its own date range is running', () => {
      expect(show(once, '2026-10-18', '2026-10-18', '2026-10-18')).toEqual([
        ['2026-10-18', 'todo', false],
      ]);
      expect(show(once, '2026-10-12', '2026-10-18', '2026-10-18')).toEqual([
        ['2026-10-15', 'todo', false],
      ]);
    });

    it('is carried over to today only, once its last day has passed', () => {
      expect(show(once, '2026-10-12', '2026-10-25', '2026-10-23')).toEqual([
        ['2026-10-23', 'todo', true],
      ]);
      const undated = { ...once, dueDate: null };
      expect(show(undated, '2026-10-12', '2026-10-18', '2026-10-16')).toEqual([
        ['2026-10-16', 'todo', true],
      ]);
      expect(occursOn(undated, '2026-10-16')).toBe(false);
    });

    it('is not shown twice after it was finished on a later day', () => {
      const done = { ...once, status: 'done', completedAt: new Date('2026-10-17T18:45:00Z') };
      const days = taskOccurrences(
        [done],
        '2026-10-12',
        '2026-10-25',
        none,
        'Asia/Colombo',
        '2026-10-23',
      );
      expect(days.map((item) => [item.scheduledDate, item.status])).toEqual([
        ['2026-10-18', 'done'],
      ]);
    });
  });

  it('keeps a recorded day visible after the schedule was edited', () => {
    const later = { ...task, scheduledDate: '2026-10-18' };
    const days = taskOccurrences(
      [later],
      '2026-10-16',
      '2026-10-18',
      new Set(['task-1:2026-10-16']),
    );
    expect(days.map((item) => [item.scheduledDate, item.status])).toEqual([
      ['2026-10-16', 'done'],
      ['2026-10-18', 'todo'],
    ]);
  });

  it('knows when no further work is expected', () => {
    expect(isTaskFinished(task, '2026-10-21')).toBe(false);
    expect(isTaskFinished(task, '2026-10-22')).toBe(true);
    // An overdue one-time task still needs doing.
    expect(isTaskFinished({ ...task, recurrence: 'once' }, '2026-10-22')).toBe(false);
    expect(isTaskFinished({ ...task, recurrence: 'once', status: 'done' }, '2026-10-15')).toBe(
      true,
    );
  });

  it('extends an end date that a move would leave behind', () => {
    expect(dueDateAfterMove('2026-10-21', '2026-10-25')).toBe('2026-10-25');
    expect(dueDateAfterMove('2026-10-21', '2026-10-20')).toBe('2026-10-21');
    expect(dueDateAfterMove(null, '2026-10-20')).toBeNull();
    expect(dueDateAfterMove('2026-10-21', null)).toBe('2026-10-21');
  });

  it('requires a bounded range and a selected weekday for weekly tasks', () => {
    const input = {
      title: 'Review notes',
      details: '',
      area: 'Education & Skills',
      priority: 2,
      estimatedMinutes: '',
      scheduledDate: '2026-10-15',
      dueDate: '',
      goalId: '',
      projectId: '',
      isMilestone: false,
      recurrence: 'weekly',
      weekdays: '0000000',
    };
    expect(TaskSchema.safeParse(input).success).toBe(false);
    expect(
      TaskSchema.safeParse({ ...input, dueDate: '2026-10-21', weekdays: '1000000' }).success,
    ).toBe(true);
  });
});
