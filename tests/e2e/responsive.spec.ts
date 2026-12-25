import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`core routes remain usable at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await assertNoPageOverflow(page, '/register');
    const suffix = `${width}-${Date.now()}`;
    await registerAccount(page, {
      name: `Responsive ${width}`,
      email: `responsive-${suffix}@example.test`,
    });

    const routes = [
      ['/today', /Today|Thursday/],
      ['/week', /Your week/],
      ['/habits', /Habits/],
      ['/dashboard', /Dashboard/],
      ['/goals', /Goals & projects/],
      ['/goals/evidence', /Career/],
      ['/review', /Monthly insights/],
      ['/settings', /Settings/],
    ] as const;
    for (const [route, heading] of routes) {
      await page.goto(route);
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
      await assertNoPageOverflow(page, route);
    }

    const nav = page.getByRole('navigation', {
      name: width < 1024 ? 'Mobile navigation' : 'Main navigation',
    });
    if (width < 1024) {
      await nav.getByRole('button', { name: 'More' }).click();
      await expect(nav.getByRole('link', { name: 'Settings' })).toBeInViewport();
    } else {
      await expect(nav.getByRole('link').first()).toHaveText('Dashboard');
    }
    await nav.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    // Next's development badge covers this corner on phones, so use the keyboard.
    await nav.getByRole('link', { name: 'Today' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/today/);
    await expect(nav.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('link', { name: 'Week' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/week/);

    await page.goto('/habits/new');
    await expect(page.getByLabel('Habit name')).toBeVisible();
    await assertNoPageOverflow(page, '/habits/new');
    if ([320, 390, 1440].includes(width)) {
      await page.screenshot({
        path: testInfo.outputPath(`habit-form-${width}.png`),
        fullPage: true,
        caret: 'initial',
      });
    }
  });
}

async function assertNoPageOverflow(page: import('@playwright/test').Page, route: string) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
    overflowing: [...document.querySelectorAll<HTMLElement>('main *')]
      .filter(
        (element) =>
          element.getBoundingClientRect().right > document.documentElement.clientWidth + 1,
      )
      .slice(0, 8)
      .map(
        (element) =>
          `${element.tagName.toLowerCase()}.${element.className}=${Math.round(element.getBoundingClientRect().right)}`,
      ),
  }));
  expect(
    dimensions.page,
    `${route} page overflow at ${dimensions.viewport}px: ${dimensions.overflowing.join('; ')}`,
  ).toBeLessThanOrEqual(dimensions.viewport + 1);
}
