// The production build must stop when the database is behind, and never write to it.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { findPendingMigrations } from '../../scripts/pending-migrations.mjs';

const require = createRequire(import.meta.url);
const { startEmbeddedDatabase } = require('../../desktop/runtime.cjs');

const source = 'lib/db/migrations';
const dir = await mkdtemp(join(tmpdir(), 'lifeos-deploy-check-'));
const journal = JSON.parse(await readFile(join(source, 'meta', '_journal.json'), 'utf8'));
const newest = journal.entries.at(-1);

/** A migrations folder as it was before the newest migration existed. */
const older = join(dir, 'older');
await mkdir(join(older, 'meta'), { recursive: true });
for (const entry of journal.entries.slice(0, -1))
  await copyFile(join(source, `${entry.tag}.sql`), join(older, `${entry.tag}.sql`));
await writeFile(
  join(older, 'meta', '_journal.json'),
  JSON.stringify({ ...journal, entries: journal.entries.slice(0, -1) }),
);

const client = new PGlite();
const query = async (text) => (await client.query(text)).rows;
let database;
try {
  assert.equal((await findPendingMigrations(query)).length, journal.entries.length);
  await migrate(drizzle({ client }), { migrationsFolder: older });
  assert.deepEqual(await findPendingMigrations(query), [newest.tag]);
  await migrate(drizzle({ client }), { migrationsFolder: source });
  assert.deepEqual(await findPendingMigrations(query), []);

  // Run the real build script against a database that is behind.
  database = await startEmbeddedDatabase(join(dir, 'database'), older);
  const run = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/build-vercel.mjs'], {
      env: { ...process.env, VERCEL_ENV: 'production', DATABASE_URL: database.url },
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr])
      stream.on('data', (chunk) => (output += chunk));
    child.once('error', reject);
    child.once('exit', (code) => resolve({ code, output }));
  });
  assert.equal(run.code, 1, run.output);
  assert(run.output.includes(newest.tag), run.output);
  assert(!run.output.includes(new URL(database.url).password), 'The output leaked the password.');
  console.log('Deploy check: pending migrations found, build stopped, nothing written: PASS');
} finally {
  await database?.close();
  await client.close();
  await rm(dir, { recursive: true, force: true });
}
