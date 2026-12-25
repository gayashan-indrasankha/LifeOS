import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

/** Set by run-scheduling.mjs. The offline build has no email, so it has no inbox either. */
const inboxFile = process.env.LIFEOS_TEST_INBOX;
const read = new Set<number>();

/** Wait for the newest unread message to an address and return its text. */
export async function readEmail(to: string, subject: RegExp) {
  let found = '';
  await expect
    .poll(
      () => {
        const messages: { to: string[]; raw: string }[] = readFileSync(inboxFile!, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((line) => JSON.parse(line));
        const index = messages.findLastIndex(
          (message, position) =>
            !read.has(position) &&
            message.to.includes(to.toLowerCase()) &&
            subject.test(message.raw.match(/^Subject: (.*)$/m)?.[1] ?? ''),
        );
        if (index >= 0) {
          read.add(index);
          found = messages[index].raw;
        }
        return found;
      },
      { message: `an email to ${to} with the subject ${subject}`, timeout: 30_000 },
    )
    .not.toBe('');
  return found;
}

export async function readCode(to: string, subject: RegExp) {
  return (await readEmail(to, subject)).match(/^(\d{6})\r?$/m)![1];
}

export async function enterCode(page: Page, code: string, submit: string) {
  await page.getByLabel('6-digit code').fill(code);
  await page.getByRole('button', { name: submit, exact: true }).click();
}

export async function fillRegistration(
  page: Page,
  { name, email, password }: { name: string; email: string; password: string },
) {
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
}

/** Create an account the way a person does, including the emailed code. */
export async function registerAccount(
  page: Page,
  {
    name = 'Test Person',
    email = `${randomUUID()}@example.test`,
    password = 'Browser-test-password-42',
  } = {},
) {
  await page.goto('/register');
  await fillRegistration(page, { name, email, password });
  await page.getByRole('button', { name: 'Create account' }).click();
  if (inboxFile) await enterCode(page, await readCode(email, /verify/i), 'Verify email');
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
  return { name, email, password };
}
