// Runs every database suite in turn. Each one creates and removes its own database.
import { spawnSync } from 'node:child_process';

const pglite = [
  ['scripts/check-embedded-migrations.mjs'],
  ['tests/integration/release-upgrade.mjs', 'pglite'],
  ['tests/integration/pglite-persistence.mjs'],
  ['tests/integration/embedded-access.mjs'],
  ['tests/integration/deploy-check.mjs'],
  ['tests/integration/planning-edits-pglite.mjs'],
  ['tests/integration/weekly-planning-pglite.mjs'],
  ['tests/integration/evidence-pglite.mjs'],
  ['tests/integration/habit-history-pglite.mjs'],
  ['tests/integration/habit-history-upgrade-pglite.mjs'],
];
const postgres = [
  ['tests/integration/release-upgrade.mjs', 'postgres'],
  ['tests/integration/scheduling-postgres.mjs'],
  ['tests/integration/planning-edits-postgres.mjs'],
  ['tests/integration/weekly-planning-postgres.mjs'],
  ['tests/integration/evidence-postgres.mjs'],
];

const hasPostgres = Boolean(process.env.LIFEOS_TEST_ADMIN_URL);
if (!hasPostgres && process.env.CI) throw new Error('LIFEOS_TEST_ADMIN_URL is required in CI.');

const failed = [];
for (const suite of hasPostgres ? [...pglite, ...postgres] : pglite) {
  console.log(`\n> ${suite.join(' ')}`);
  const { status } = spawnSync(process.execPath, suite, { stdio: 'inherit' });
  if (status !== 0) failed.push(suite.join(' '));
}

if (!hasPostgres)
  console.log(
    '\nPostgreSQL suites skipped. Set LIFEOS_TEST_ADMIN_URL to a local server to run them.',
  );
if (failed.length) {
  console.error(`\nFailed: ${failed.join(', ')}`);
  process.exitCode = 1;
}
