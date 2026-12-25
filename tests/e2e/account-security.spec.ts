import { expect, test, type Page } from '@playwright/test';
import postgres from 'postgres';
import { enterCode, readCode, readEmail, registerAccount } from './support/account';

const NEW_PASSWORD = 'Another-test-password-43';

async function logIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

function accountSection(page: Page) {
  return page.getByRole('region', { name: 'Account and security' });
}

test('a forgotten password is reset with an emailed code', async ({ page, browser }) => {
  const { email, password } = await registerAccount(page);
  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await other.goto('/login');
    await other.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(other.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await other.getByLabel('Email address').fill(email);
    await other.getByRole('button', { name: 'Send code' }).click();
    await other.getByLabel('6-digit code').fill(await readCode(email, /reset/i));
    await other.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await other.getByLabel(/Confirm/).fill(NEW_PASSWORD);
    await other.getByRole('button', { name: 'Save new password' }).click();
    await readEmail(email, /password was changed/i);

    // The device that was already signed in is signed out.
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/login/);

    await logIn(other, email, password);
    await expect(other.getByText('The email or password is incorrect.')).toBeVisible();
    await logIn(other, email, NEW_PASSWORD);
    await expect(other).toHaveURL(/\/dashboard/);
  } finally {
    await context.close();
  }
});

test('two-step sign-in asks for a code and can remember a device', async ({ page, browser }) => {
  const { email, password } = await registerAccount(page);
  await page.goto('/settings');
  const account = accountSection(page);
  await account.getByRole('button', { name: 'Turn on' }).click();
  await account.getByLabel('Current password').fill(password);
  await account.getByRole('button', { name: 'Turn on two-step sign-in' }).click();
  await expect(account.getByText(/On\. After your password/)).toBeVisible();

  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await logIn(other, email, password);
    await other.getByLabel(/Do not ask again/).check();
    await enterCode(other, await readCode(email, /sign-in code/i), 'Log in');
    await expect(other).toHaveURL(/\/dashboard/);

    // The remembered device only needs the password next time.
    await other.getByRole('button', { name: /Test Person/ }).click();
    await other.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(other).toHaveURL(/\/login/);
    await logIn(other, email, password);
    await expect(other).toHaveURL(/\/dashboard/);
  } finally {
    await context.close();
  }
});

test('email, password and devices are managed from Settings', async ({ page, browser }) => {
  const { email, password } = await registerAccount(page);
  const newEmail = `moved-${email}`;
  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await logIn(other, email, password);
    await expect(other).toHaveURL(/\/dashboard/);

    await page.goto('/settings');
    const account = accountSection(page);
    await expect(account.getByText('This device')).toHaveCount(1);
    await account.getByRole('button', { name: /^Sign out / }).click();
    await expect(account.getByRole('button', { name: /^Sign out / })).toHaveCount(0);
    await other.goto('/settings');
    await expect(other).toHaveURL(/\/login/);

    await account.getByRole('button', { name: 'Change email' }).click();
    await account.getByLabel('New email address').fill(newEmail);
    await account.getByLabel('Current password').fill(password);
    await account.getByRole('button', { name: 'Send code' }).click();
    await enterCode(page, await readCode(newEmail, /confirm/i), 'Use this email');
    await expect(account.getByText(newEmail)).toBeVisible();
    await readEmail(email, /email was changed/i);

    await account.getByRole('button', { name: 'Change password' }).click();
    await account.getByLabel('Current password').fill(password);
    await account.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await account.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await account.getByRole('button', { name: 'Save new password' }).click();
    await expect(account.getByText('Password changed.')).toBeVisible();

    await logIn(other, newEmail, NEW_PASSWORD);
    await expect(other).toHaveURL(/\/dashboard/);
  } finally {
    await context.close();
  }
});

test('an account from before email codes confirms its address in Settings', async ({ page }) => {
  const { email, password } = await registerAccount(page);
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
  try {
    await sql`update "user" set email_verified = false where email = ${email}`;
  } finally {
    await sql.end();
  }
  await page.goto('/settings');
  const account = accountSection(page);
  await expect(account.getByText('Not verified')).toBeVisible();
  await expect(account.getByRole('button', { name: 'Turn on' })).toHaveCount(0);
  await account.getByRole('button', { name: 'Verify email' }).click();
  await account.getByLabel('Current password').fill(password);
  await account.getByRole('button', { name: 'Send code' }).click();
  await enterCode(page, await readCode(email, /verify/i), 'Verify email');
  await expect(account.getByText('Verified', { exact: true })).toBeVisible();
  await expect(account.getByRole('button', { name: 'Turn on' })).toBeVisible();
});

test('an account can be deleted for good', async ({ page }) => {
  const { email, password } = await registerAccount(page);
  await page.goto('/settings');
  const account = accountSection(page);
  await account.getByRole('button', { name: 'Delete account' }).click();
  await account.getByLabel('Current password').fill('wrong password');
  await account.getByRole('button', { name: 'Delete my account permanently' }).click();
  await expect(account.getByText('That is not your current password.')).toBeVisible();
  await account.getByLabel('Current password').fill(password);
  await account.getByRole('button', { name: 'Delete my account permanently' }).click();
  await expect(page).not.toHaveURL(/\/settings/);

  await logIn(page, email, password);
  await expect(page.getByText('The email or password is incorrect.')).toBeVisible();
});
