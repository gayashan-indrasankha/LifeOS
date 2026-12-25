import { render, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

vi.mock('@/lib/actions/project-actions', () => ({
  createProjectAction: vi.fn(),
  editProjectAction: vi.fn(),
  setProjectArchiveAction: vi.fn(),
}));
vi.mock('@/lib/actions/goal-actions', () => ({ setGoalArchiveAction: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  unstable_rethrow: vi.fn(),
}));

import { ProjectsView } from '@/components/goals/projects-view';
import { PROJECT_TYPES } from '@/lib/validations/life';

const project = {
  id: '00000000-0000-4000-8000-000000000001',
  userId: 'owner',
  name: 'Team project',
  description: null,
  type: 'UCSC Industry Project',
  status: 'active',
  goalId: null,
  deadline: null,
  repositoryUrl: null,
  templateKey: null,
  archivedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

it('keeps an older project type when the project is edited', () => {
  const { container } = render(
    <ProjectsView projects={[project]} goals={[]} tasks={[]} today="2026-10-09" />,
  );
  const selects = container.querySelectorAll<HTMLSelectElement>('select[name="type"]');
  const values = [...selects].map((select) => select.value);
  expect(values).toContain('UCSC Industry Project');
  const legacy = [...selects].find((select) => select.value === 'UCSC Industry Project')!;
  expect(within(legacy).getAllByRole('option', { hidden: true })).toHaveLength(
    PROJECT_TYPES.length + 1,
  );
});
