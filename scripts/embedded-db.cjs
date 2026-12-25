const { spawn } = require('node:child_process');
const path = require('node:path');
const { loadEnvConfig } = require('@next/env');
const { startEmbeddedDatabase } = require('../desktop/runtime.cjs');

const root = path.resolve(__dirname, '..');
loadEnvConfig(root);

async function main() {
  const configuredUrl = process.env.DATABASE_URL;
  if (!configuredUrl) throw new Error('DATABASE_URL is missing from .env.local.');

  const url = new URL(configuredUrl);
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('The embedded database requires a local DATABASE_URL.');
  }

  const port = Number(url.port || 5432);
  const database = await startEmbeddedDatabase(
    path.join(root, '.local-embedded-db'),
    path.join(root, 'lib/db/migrations'),
    // The database checks the password in DATABASE_URL, as Docker PostgreSQL does.
    { port, password: decodeURIComponent(url.password) },
  );

  console.log(`Embedded database ready on 127.0.0.1:${port}. Keep this terminal open.`);
  console.log(
    'Data is stored in .local-embedded-db/ and is separate from Docker and desktop data.',
  );

  // PGlite cannot interleave connections, so the app must use a single one. That
  // setting belongs to the app process, which is why this can start it as well.
  const dev = process.argv.includes('--dev')
    ? spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev'], {
        cwd: root,
        stdio: 'inherit',
        env: { ...process.env, LIFEOS_EMBEDDED_DB: '1' },
      })
    : null;

  let closing = false;
  async function close() {
    if (closing) return;
    closing = true;
    if (dev && dev.exitCode === null) dev.kill();
    await database.close();
  }
  dev?.once('exit', () => {
    void close();
  });
  process.once('SIGINT', () => {
    void close();
  });
  process.once('SIGTERM', () => {
    void close();
  });
}

main().catch((error) => {
  console.error('Could not start the embedded database:', error);
  process.exitCode = 1;
});
