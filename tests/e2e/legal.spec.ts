import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('the privacy and deletion pages open for visitors, members and the Android app', async ({
  page,
  browser,
}) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Legal' })
    .getByRole('link', { name: 'Delete your account' })
    .click();
  await expect(page).toHaveURL(/\/delete-account$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Delete your LifeOS account' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Go to Settings' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);

  await registerAccount(page);
  await page.goto('/settings');
  // The steps on the public page name these controls.
  await expect(page.getByRole('heading', { name: 'Account and security' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await expect(page.getByRole('button', { name: 'Delete my account permanently' })).toBeVisible();
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();

  const app = await browser.newContext({ userAgent: 'Mozilla/5.0 LifeOSAndroid/1' });
  try {
    const appPage = await app.newPage();
    await appPage.goto('http://localhost:3100/delete-account');
    await expect(appPage.getByRole('heading', { level: 1 })).toHaveText(/Delete your LifeOS/);
  } finally {
    await app.close();
  }
});
