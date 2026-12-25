import { expect, test } from '@playwright/test';
import { registerAccount } from './support/account';

test('a mistaken task can be deleted without leaving a gap in Today', async ({ page }) => {
  const tag = Date.now();
  const mistaken = `Mistaken task ${tag}`;
  const keep = `Keep task ${tag}`;

  await registerAccount(page, {
    name: 'Task deletion tester',
    email: `delete-task-${tag}@example.test`,
  });

  await page.goto('/goals');
  await page.getByText('Add a task').click();
  const addTask = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Add task' }) });
  for (const title of [mistaken, keep]) {
    await addTask.getByLabel('Task title').fill(title);
    await addTask.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }

  await page.goto('/today');
  for (const title of [mistaken, keep]) {
    await page.getByRole('button', { name: 'Add to Today' }).click();
    await page.getByLabel('Search tasks').fill(title);
    await page.getByRole('button', { name: 'Add to slot' }).click();
    await expect(page.getByRole('button', { name: 'Close task search' })).toHaveCount(0);
  }

  await page.goto('/goals');
  const mistakenCard = page
    .locator('li')
    .filter({ has: page.getByRole('heading', { name: mistaken }) })
    .first();
  await mistakenCard.getByRole('button', { name: `Delete ${mistaken}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete task' }).click();
  await expect(page.getByRole('heading', { name: mistaken })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: keep })).toBeVisible();

  await page.goto('/today');
  const slots = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Focus tasks' }) })
    .locator('ol > li');
  await expect(slots.first()).toContainText(keep);
});

test('one account cannot delete another account’s task', async ({ page, browser }) => {
  const tag = Date.now();

  async function register(target: typeof page, label: string) {
    await registerAccount(target, { name: label, email: `${label}-${tag}@example.test` });
  }

  async function addTask(target: typeof page, title: string) {
    await target.goto('/goals');
    await target.getByText('Add a task').click();
    const form = target
      .locator('form')
      .filter({ has: target.getByRole('button', { name: 'Add task' }) });
    await form.getByLabel('Task title').fill(title);
    await form.getByRole('button', { name: 'Add task' }).click();
    return target
      .locator('li')
      .filter({ has: target.getByRole('heading', { name: title }) })
      .first();
  }

  await register(page, 'Owner');
  const ownerCard = await addTask(page, `Owner task ${tag}`);
  await ownerCard.getByRole('button', { name: `Delete Owner task ${tag}` }).click();
  const ownerId = await page.getByRole('alertdialog').locator('[name="id"]').inputValue();

  const otherContext = await browser.newContext({ baseURL: 'http://localhost:3100' });
  try {
    const other = await otherContext.newPage();
    await register(other, 'Other');
    const otherCard = await addTask(other, `Other task ${tag}`);
    await otherCard.getByRole('button', { name: `Delete Other task ${tag}` }).click();
    const deleteForm = other.getByRole('alertdialog');
    await deleteForm.locator('[name="id"]').evaluate((input: HTMLInputElement, id) => {
      input.value = id;
    }, ownerId);
    await deleteForm.getByRole('button', { name: 'Delete task' }).click();
    await expect(deleteForm.getByRole('alert')).toContainText('Task not found');
    await page.reload();
    await expect(page.getByRole('heading', { name: `Owner task ${tag}` })).toBeVisible();
  } finally {
    await otherContext.close();
  }
});
