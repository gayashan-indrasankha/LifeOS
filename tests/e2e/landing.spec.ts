import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('visitors see the landing page and members go to the dashboard', async ({ page, browser }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Know what to do today/);
  await expect(page.getByRole('link', { name: 'View the code on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/gayashan-indrasankha/LifeOS',
  );
  const hero = page.getByRole('img', { name: /Today page/ }).first();
  await expect(hero).toBeVisible();
  await expect
    .poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Create account' }).first().click();
  await expect(page).toHaveURL(/\/register/);

  await registerAccount(page);
  await page.goto('/');
  await expect(page).toHaveURL(/\/dashboard/);

  // The installed apps skip the introduction.
  const app = await browser.newContext({ userAgent: 'Mozilla/5.0 LifeOSAndroid/1' });
  try {
    const appPage = await app.newPage();
    await appPage.goto('http://localhost:3100/');
    await expect(appPage).toHaveURL(/\/login/);
  } finally {
    await app.close();
  }
});
