import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('Life OS preview is read-only and repeat installation preserves existing records', async ({
  page,
}) => {
  const tag = randomUUID();
  await registerAccount(page, { name: 'Life OS Test', email: `life-os-${tag}@example.test` });

  await page.goto('/settings/life-os');
  for (const checkbox of await page.locator('input[name="section"]').all())
    await checkbox.uncheck();
  for (const section of [
    'university',
    'industry',
    'career',
    'interview',
    'english',
    'fitness',
    'nutrition',
    'recovery',
  ])
    await page.locator(`input[name="section"][value="${section}"]`).check();
  await page.getByRole('button', { name: 'Preview changes' }).click();
  await expect(page.getByRole('region', { name: 'Setup preview' })).toBeVisible();
  await expect(page.getByText('Review recent lecture material', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Morning weight check reminder', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Evening snack (optional)', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Show meal checklist on Today', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Weekly review', { exact: true })).toHaveCount(0);
  const firstNewCount = await page.getByLabel('Preview counts').locator('span').first().innerText();

  await page.reload();
  await page.getByRole('button', { name: 'Preview changes' }).click();
  await expect(page.getByLabel('Preview counts').locator('span').first()).toHaveText(firstNewCount);
  await page.locator('input[name="confirm"]').check();
  await page.getByRole('button', { name: 'Add to my LifeOS' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Created' })).toContainText('Created');
  await expect(page.getByRole('heading', { name: 'Your plan is ready to use' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Today' })).toBeVisible();
  await expect(page.getByText(/Personalize later/)).toBeVisible();

  await page.getByRole('button', { name: 'Preview changes' }).click();
  await expect(page.getByText('0 new', { exact: true })).toBeVisible();
  await page.locator('input[name="confirm"]').check();
  await page.getByRole('button', { name: 'Add to my LifeOS' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Created' })).toContainText(
    'Created 0 items',
  );

  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('button', { name: 'Preview changes' }).click();
  await expect(page.getByRole('region', { name: 'Setup preview' })).toBeVisible();
  await expect(page.locator('input[name="confirm"]')).toBeVisible();
});
