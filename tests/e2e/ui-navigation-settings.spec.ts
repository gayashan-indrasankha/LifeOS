import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('saved theme applies immediately and mobile navigation marks the current section', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 860 });
  const tag = randomUUID();
  await registerAccount(page, { name: 'UI Settings', email: `ui-settings-${tag}@example.test` });
  await expect(page).toHaveTitle('Dashboard | LifeOS');
  await page.setViewportSize({ width: 320, height: 860 });
  await page.goto('/dashboard?month=2026-09');
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 390, height: 860 });

  await page.goto('/settings');
  await expect(page).toHaveTitle('Settings | LifeOS');
  await page.getByRole('combobox', { name: 'Theme' }).click();
  await page.getByRole('option', { name: 'Dark' }).click();
  await expect(page.getByRole('combobox', { name: 'Theme' })).toContainText('Dark');
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect(page.getByText('Saved successfully')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Theme' })).toContainText('Dark');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.evaluate(() => localStorage.removeItem('theme'));
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Theme' })).toContainText('Light');

  await page.getByRole('combobox', { name: 'Timezone' }).fill('utc');
  await page.getByRole('option', { name: 'UTC', exact: true }).click();
  await page.getByRole('combobox', { name: 'Week Starts On' }).click();
  await page.getByRole('option', { name: 'Sunday' }).click();
  await page.getByRole('button', { name: 'Save Settings' }).click();
  await expect(page.getByText('Saved successfully')).toBeVisible();
  await page.goto('/today');
  await expect(page).toHaveTitle('Today | LifeOS');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('combobox', { name: 'Timezone' })).toHaveValue('UTC');

  await page.goto('/goals/evidence');
  await expect(page).toHaveTitle('Career | LifeOS');
  const navigation = page.getByRole('navigation', { name: 'Mobile navigation' });
  await navigation.getByRole('button', { name: 'More' }).click();
  await expect(navigation.getByRole('link', { name: 'Career' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await navigation.getByRole('link', { name: 'Journal' }).click();
  await expect(page).toHaveURL(/\/notes/);
  await expect(page.getByRole('dialog', { name: 'More pages' })).toBeHidden();
});
