import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('Week stays focused on tasks', async ({ page }) => {
  test.setTimeout(120_000);
  await registerAccount(page, { name: 'Week Tester', email: `week-${Date.now()}@example.test` });

  await page.goto('/week?date=2026-10-09');
  await expect(page.getByRole('heading', { name: 'Your week' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Tasks by day' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Weekly workload' })).toHaveCount(0);
  const add = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add task' }) });
  await add.locator('[name="title"]').fill('Prepare a presentation');
  await add.locator('[name="scheduledDate"]').fill('2026-10-08');
  await add.getByRole('button', { name: 'Add task' }).click();
  const thursday = page
    .getByRole('region', { name: 'Tasks by day' })
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Thu, Oct 8' }) })
    .first();
  await expect(thursday).toContainText('Prepare a presentation');
  await thursday.getByRole('checkbox', { name: 'Prepare a presentation' }).click();
  await expect(thursday).toContainText('1 of 1 done');
  await page.reload();
  await expect(thursday).toContainText('Prepare a presentation');
  await expect(thursday).toContainText('1 of 1 done');

  await page.goto('/goals');
  await page.getByText('Add a task').click();
  const backlog = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Add task' }) });
  await backlog.locator('[name="title"]').fill('Review notes');
  await backlog.locator('[name="scheduledDate"]').fill('');
  await backlog.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('heading', { name: 'Review notes' })).toBeVisible();
  await page.goto('/week?date=2026-10-09');
  await page.getByText('Plan an existing task').click();
  const plan = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Add to week' }) });
  await plan.getByRole('combobox', { name: 'Task' }).fill('review');
  await expect(plan.getByRole('option', { name: 'Review notes' })).toBeVisible();
  await plan.getByRole('option', { name: 'Review notes' }).click();
  await plan.locator('[name="date"]').fill('2026-10-11');
  await plan.getByRole('button', { name: 'Add to week' }).click();
  await expect(page.getByRole('region', { name: 'Tasks by day' })).toContainText('Review notes');
  const sunday = page
    .getByRole('region', { name: 'Tasks by day' })
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Sun, Oct 11' }) })
    .first();
  await sunday.getByRole('button', { name: 'Change day for Review notes' }).click();
  const move = sunday
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Save day' }) });
  await move.locator('[name="scheduledDate"]').fill('2026-10-05');
  await move.getByRole('button', { name: 'Save day' }).click();
  // An overdue one-off task is shown once, on today, and nowhere else.
  await expect(sunday).not.toContainText('Review notes');
  await expect(thursday).toContainText('Review notes');
  await expect(thursday).toContainText('Carried over');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Review notes' })).toHaveCount(1);
  await expect(thursday).toContainText('Review notes');

  await expect(page.getByRole('region', { name: 'Tasks by day' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Weekly workload' })).toHaveCount(0);
  await expect(page.getByText('Time blocks and detailed planning (optional)')).toHaveCount(0);
});
