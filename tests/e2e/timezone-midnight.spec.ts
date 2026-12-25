import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('the local calendar day is eligible when UTC is still yesterday', async ({ page }) => {
  const instant = new Date(process.env.LIFEOS_TEST_NOW ?? '2026-10-08T12:30:00Z');
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const value = (type: string) => parts.find((part) => part.type === type)!.value;
  const today = `${value('year')}-${value('month')}-${value('day')}`;
  const tomorrow = new Date(`${today}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const futureDate = tomorrow.toISOString().slice(0, 10);
  const daysAgo = (count: number) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - count);
    return date.toISOString().slice(0, 10);
  };
  const habit = `Midnight habit ${Date.now()}`;

  await registerAccount(page, {
    name: 'Midnight Tester',
    email: `midnight-${Date.now()}@example.test`,
  });

  await page.goto('/habits/new');
  await expect(page.getByLabel('Start Date')).toHaveValue(today);
  await page.getByLabel('Habit name').fill(habit);
  await page.getByLabel('Monthly target').fill('1');
  await page.getByLabel('Start Date').fill('2026-10-01');
  await page.getByRole('button', { name: 'Save Habit' }).click();
  await expect(page).toHaveURL(/\/habits$/);

  await page.goto('/dashboard?month=2026-10');
  await expect(page.locator(`thead th[title="${today}"]`)).toHaveClass(/text-primary/);
  const row = page.getByRole('row', { name: new RegExp(habit) });
  const todayButton = row.getByRole('button', { name: `Mark complete for ${habit} on ${today}` });
  await expect(todayButton).toBeEnabled();
  // Yesterday can still be recorded. Older and future days are not controls.
  await expect(
    row.getByRole('button', { name: `Mark complete for ${habit} on ${daysAgo(1)}` }),
  ).toBeEnabled();
  for (const locked of [daysAgo(2), futureDate])
    await expect(row.getByRole('button', { name: `on ${locked}` })).toHaveCount(0);
  await todayButton.click();
  await expect(row).toContainText('1 / 1');
  await page.reload();
  await expect(page.getByRole('row', { name: new RegExp(habit) })).toContainText('1 / 1');
});
