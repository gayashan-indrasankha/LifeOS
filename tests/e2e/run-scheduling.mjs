import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { startInbox } from './support/inbox-server.mjs';

const adminUrl = process.env.LIFEOS_TEST_ADMIN_URL;
if (!adminUrl) throw new Error('Set LIFEOS_TEST_ADMIN_URL to a local PostgreSQL admin database.');
const parsed = new URL(adminUrl);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname))
  throw new Error('A local test server is required.');
const connection = {
  host: parsed.hostname.replace(/^\[|\]$/g, ''),
  port: Number(parsed.port || 5432),
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
};
const admin = postgres({ ...connection, database: parsed.pathname.slice(1), max: 1 });
const name = `lifeos_p0_e2e_${randomUUID().replaceAll('-', '')}`;
const directory = await mkdtemp(join(tmpdir(), 'lifeos-e2e-'));
const inboxFile = join(directory, 'inbox.jsonl');
let created = false;
let inbox;
try {
  inbox = await startInbox(inboxFile);
  await admin.unsafe(`CREATE DATABASE "${name}"`);
  created = true;
  const sql = postgres({ ...connection, database: name, max: 1 });
  try {
    await migrate(drizzle(sql), { migrationsFolder: 'lib/db/migrations' });
  } finally {
    await sql.end();
  }
  const testUrl = new URL(adminUrl);
  testUrl.hostname = 'localhost';
  testUrl.pathname = `/${name}`;
  const env = {
    ...process.env,
    DATABASE_URL: testUrl.toString(),
    BETTER_AUTH_URL: 'http://localhost:3100',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3100',
    BETTER_AUTH_SECRET: 'isolated-scheduling-test-secret-123456789',
    SMTP_URL: inbox.url,
    EMAIL_FROM: 'LifeOS <no-reply@example.test>',
    LIFEOS_TEST_INBOX: inboxFile,
    LIFEOS_E2E_ISOLATED: '1',
    LIFEOS_TEST_NOW: process.env.LIFEOS_TEST_NOW ?? '2026-10-08T12:30:00Z',
  };
  const code = await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        'node_modules/playwright/cli.js',
        'test',
        ...(process.argv.slice(2).length ? process.argv.slice(2) : ['tests/e2e']),
      ],
      { env, stdio: 'inherit' },
    );
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
  if (code !== 0) process.exitCode = code;
} finally {
  await inbox?.close();
  await rm(directory, { recursive: true, force: true });
  if (created) await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.end();
}
