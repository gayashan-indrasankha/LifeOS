import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('the dashboard stays usable from small phones through desktop', async ({ page }) => {
  test.setTimeout(240_000);
  await registerAccount(page, {
    name: 'Dashboard Responsive',
    email: `dashboard-responsive-${Date.now()}@example.test`,
  });

  await page.goto('/habits/new');
  await page.getByLabel('Habit name').fill('Responsive habit with a longer name');
  await page.getByLabel('Monthly target').fill('1');
  await page.getByLabel('Start Date').fill('2026-10-01');
  await page.getByRole('button', { name: 'Save Habit' }).click();
  await expect(page).toHaveURL(/\/habits$/);

  await page.goto('/dashboard?month=2026-10');
  await expect(page.getByRole('heading', { name: 'Monthly habits' })).toBeVisible();
  await expect(page.locator('.recharts-surface').first()).toBeVisible();

  for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
    }));
    expect(dimensions.page, `dashboard page overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.viewport + 1,
    );
    const tracker = page.getByLabel('Scroll monthly tracker horizontally');
    const trackerWidths = await tracker.evaluate((element) => ({
      client: element.clientWidth,
      scroll: element.scrollWidth,
    }));
    expect(trackerWidths.scroll).toBeGreaterThan(trackerWidths.client);
    if (width < 640) {
      const progress = await page.getByRole('columnheader', { name: 'Progress' }).boundingBox();
      const scrollBox = await tracker.boundingBox();
      expect(
        progress && scrollBox && progress.x + progress.width <= scrollBox.x + scrollBox.width + 1,
      ).toBeTruthy();
      const todayHeader = page.locator('thead th[data-habit-date="2026-10-08"]');
      await expect
        .poll(async () => {
          const todayBox = await todayHeader.boundingBox();
          return !!(
            todayBox &&
            progress &&
            scrollBox &&
            todayBox.x >= progress.x + progress.width - 1 &&
            todayBox.x + todayBox.width <= scrollBox.x + scrollBox.width + 1
          );
        })
        .toBeTruthy();
      const fixedBefore = await Promise.all(
        ['Habit', 'Progress'].map(
          async (name) => (await page.getByRole('columnheader', { name }).boundingBox())?.x,
        ),
      );
      await tracker.evaluate((element) => {
        element.scrollLeft += 200;
      });
      const fixedAfter = await Promise.all(
        ['Habit', 'Progress'].map(
          async (name) => (await page.getByRole('columnheader', { name }).boundingBox())?.x,
        ),
      );
      fixedAfter.forEach((x, index) => expect(x).toBeCloseTo(fixedBefore[index]!, 0));
      const cards = page.getByRole('region', { name: 'Habit analytics' }).getByRole('heading');
      await expect(cards).toHaveText([
        'October 2026',
        'Day by day',
        'Most consistent habits',
        'Last 8 weeks',
      ]);
    }
    const navigation = page.getByRole('navigation', {
      name: width < 1024 ? 'Mobile navigation' : 'Main navigation',
    });
    if (width < 1024) await navigation.getByRole('button', { name: 'More' }).click();
    await expect(navigation.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    if (width < 1024) {
      await page.getByRole('button', { name: 'Close menu' }).click();
      const navMeasurements = await navigation.evaluate((element) => ({
        client: element.clientWidth,
        scroll: element.scrollWidth,
        rows: new Set(
          [...element.querySelectorAll(':scope > a, :scope > button')].map(
            (link) => link.getBoundingClientRect().top,
          ),
        ).size,
      }));
      expect(navMeasurements.rows).toBe(1);
      expect(navMeasurements.scroll).toBeLessThanOrEqual(navMeasurements.client);
    }
    if (width === 320) {
      await expect(page.getByRole('button', { name: 'Current month' })).toContainText('Today');
      await tracker.evaluate((element) => {
        element.scrollLeft = element.scrollWidth;
      });
      expect(await tracker.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    }
  }
});
