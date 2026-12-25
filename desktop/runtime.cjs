const { PGlite } = require('@electric-sql/pglite');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const { drizzle } = require('drizzle-orm/pglite');
const { migrate } = require('drizzle-orm/pglite/migrator');
const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const { createServer } = require('node:net');

const SSL_REQUEST = 80877103;
const PROTOCOL_3 = 196608;
const MAX_LOGIN_BYTES = 10_000;
const LOGIN_TIMEOUT_MS = 10_000;

// PostgreSQL message 'R' with code 3: "send your password in clear text".
const ASK_FOR_PASSWORD = Buffer.from([0x52, 0, 0, 0, 8, 0, 0, 0, 3]);

async function freeLoopbackPort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

const digest = (value) => createHash('sha256').update(value).digest();
const samePassword = (left, right) => timingSafeEqual(digest(left), digest(right));

function wrongPassword() {
  const fields = Buffer.from('SFATAL\0C28P01\0Mpassword authentication failed\0\0');
  const head = Buffer.alloc(5);
  head.write('E');
  head.writeInt32BE(fields.length + 4, 1);
  return Buffer.concat([head, fields]);
}

/**
 * Run the PostgreSQL password exchange on a new connection. Resolves with the
 * client's startup message once the password is right, otherwise with null.
 */
function checkPassword(socket, password) {
  return new Promise((resolve) => {
    let received = Buffer.alloc(0);
    let startup = null;

    const finish = (result) => {
      clearTimeout(timer);
      socket.off('data', onData);
      socket.off('close', onClose);
      socket.pause();
      resolve(result);
    };
    const onClose = () => finish(null);
    const refuse = () => {
      finish(null);
      // Keep reading so the client's own goodbye is seen and the socket closes.
      socket.resume();
      socket.end(wrongPassword());
      setTimeout(() => socket.destroy(), 1_000).unref();
    };
    const timer = setTimeout(() => {
      socket.destroy();
      finish(null);
    }, LOGIN_TIMEOUT_MS);

    const onData = (chunk) => {
      received = Buffer.concat([received, chunk]);
      if (received.length > MAX_LOGIN_BYTES) return refuse();

      while (!startup) {
        if (received.length < 8) return;
        const length = received.readInt32BE(0);
        const code = received.readInt32BE(4);
        if (length === 8 && code === SSL_REQUEST) {
          socket.write('N');
          received = received.subarray(8);
          continue;
        }
        if (code !== PROTOCOL_3 || length < 8) return refuse();
        if (received.length < length) return;
        startup = received.subarray(0, length);
        received = received.subarray(length);
        socket.write(ASK_FOR_PASSWORD);
      }

      if (received.length < 5) return;
      const length = received.readInt32BE(1) + 1;
      if (received[0] !== 0x70 || length < 6) return refuse();
      if (received.length < length) return;
      // The password is a null-terminated string.
      if (!samePassword(received.subarray(5, length - 1), Buffer.from(password))) return refuse();
      finish(startup);
    };

    socket.on('data', onData);
    socket.on('close', onClose);
  });
}

/**
 * PGlite's socket server accepts every connection. Any program on the computer
 * can reach a loopback port, so ask for a password before handing the socket on.
 */
class PasswordSocketServer extends PGLiteSocketServer {
  #password;

  constructor(options, password) {
    super(options);
    // Never start an unprotected database if the library renames this method.
    if (typeof super.handleConnection !== 'function')
      throw new Error('This version of @electric-sql/pglite-socket is not supported.');
    this.#password = password;
  }

  async handleConnection(socket) {
    // Clients may disconnect at any time; the close event does the clean-up.
    socket.on('error', () => {});
    const startup = await checkPassword(socket, this.#password);
    if (!startup) return;
    socket.unshift(startup);
    const attached = super.handleConnection(socket);
    socket.resume();
    await attached;
  }
}

async function startEmbeddedDatabase(dataDir, migrationsFolder, options = {}) {
  const client = new PGlite(dataDir);
  const password = options.password ?? randomBytes(32).toString('hex');
  try {
    await migrate(drizzle({ client }), { migrationsFolder });
    const port = options.port ?? (await freeLoopbackPort());
    const socket = new PasswordSocketServer(
      { db: client, host: '127.0.0.1', port, maxConnections: 12 },
      password,
    );
    await socket.start();
    return {
      url: `postgresql://postgres:${encodeURIComponent(password)}@127.0.0.1:${port}/postgres`,
      async close() {
        await socket.stop();
        await client.close();
      },
    };
  } catch (error) {
    await client.close();
    throw error;
  }
}

module.exports = { startEmbeddedDatabase, freeLoopbackPort };
