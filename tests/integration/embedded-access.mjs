// The embedded database must refuse other local programs but serve the app normally.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';

const require = createRequire(import.meta.url);
const { startEmbeddedDatabase } = require('../../desktop/runtime.cjs');

const dir = await mkdtemp(join(tmpdir(), 'lifeos-embedded-access-'));
const connect = (url) =>
  postgres(url, { max: 1, prepare: false, connect_timeout: 5, onnotice: () => {} });

/** Send raw bytes and collect whatever comes back until the server hangs up. */
function sendRaw(port, bytes) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1', () => socket.write(bytes));
    let reply = '';
    socket.on('data', (chunk) => (reply += chunk.toString('latin1')));
    socket.on('error', () => resolve(reply));
    socket.on('close', () => resolve(reply));
    setTimeout(() => {
      socket.destroy();
      reject(new Error('The database kept an unauthenticated connection open.'));
    }, 5_000).unref();
  });
}

let database = await startEmbeddedDatabase(join(dir, 'database'), 'lib/db/migrations');
try {
  const url = new URL(database.url);
  assert(url.password.length >= 32, 'Expected a random password for each launch.');

  for (const wrong of ['postgres', '', 'x'.repeat(64)]) {
    const other = new URL(url);
    other.password = wrong;
    const sql = connect(other.toString());
    await assert.rejects(sql`select 1`, (error) => error.code === '28P01', `Accepted "${wrong}"`);
    await sql.end();
  }

  // A plain query, with no login at all, must not be answered.
  const query = Buffer.from('Q\0\0\0\x0dselect 1\0', 'latin1');
  assert.doesNotMatch(await sendRaw(Number(url.port), query), /DROW|SELECT 1/);

  // One connection, as in the packaged apps: PGlite cannot interleave several.
  const app = connect(database.url);
  await app`INSERT INTO "user" (id, name, email) VALUES ('owner', 'Owner', 'owner@example.test')`;
  await Promise.all(
    Array.from({ length: 30 }, (_, index) =>
      app
        .begin(async (tx) => {
          await tx`INSERT INTO goals (user_id, area, title) VALUES ('owner', 'Career', ${`Goal ${index}`})`;
          await tx`SELECT count(*) FROM goals`;
          if (index % 3 === 0) throw new Error('roll back');
        })
        .catch((error) => assert.equal(error.message, 'roll back')),
    ),
  );
  const [{ count }] = await app`SELECT count(*)::int AS count FROM goals`;
  assert.equal(count, 20, 'A rollback affected another transaction.');
  await app.end();
  await database.close();

  // The same data opens again under a new password.
  const firstUrl = database.url;
  database = await startEmbeddedDatabase(join(dir, 'database'), 'lib/db/migrations');
  assert.notEqual(new URL(database.url).password, new URL(firstUrl).password);
  const again = connect(database.url);
  assert.equal((await again`SELECT count(*)::int AS count FROM goals`)[0].count, 20);
  await again.end();
  console.log('Embedded database: password required, queued transactions, reopen: PASS');
} finally {
  await database.close();
  await rm(dir, { recursive: true, force: true });
}
