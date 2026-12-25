// Vercel runs this instead of `next build`. A production build stops when the
// database is missing a migration, so the previous deployment keeps serving.
import { spawnSync } from 'node:child_process';
import postgres from 'postgres';
import { findPendingMigrations } from './pending-migrations.mjs';

async function checkProductionDatabase() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set for Production.');
  const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, connect_timeout: 15 });
  try {
    const pending = await sql.begin('read only', (tx) =>
      findPendingMigrations((text) => tx.unsafe(text)),
    );
    if (!pending.length) return;
    throw new Error(
      `The production database is behind by ${pending.length} migration(s): ${pending.join(', ')}.\n` +
        'Run "npm run db:migrate" against production, then redeploy. See docs/deployment.md.',
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (process.env.VERCEL_ENV === 'production') {
  try {
    await checkProductionDatabase();
    console.log('The production database has every migration this build needs.');
  } catch (error) {
    // Print the code of a connection failure, never the connection URL.
    const reason = error instanceof Error ? error.message || error.code : 'unknown error';
    console.error(`Build stopped; the current deployment stays live.\n${reason}`);
    process.exit(1);
  }
}

const build = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], {
  stdio: 'inherit',
});
process.exit(build.status ?? 1);
