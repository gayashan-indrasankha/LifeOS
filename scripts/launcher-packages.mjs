import { cp, readFile } from 'node:fs/promises';
import path from 'node:path';

// What desktop/runtime.cjs loads. The Next.js server needs nothing from here: its
// standalone build comes with the exact packages Next.js traced for it.
const DIRECT = ['@electric-sql/pglite', '@electric-sql/pglite-socket', 'drizzle-orm'];

/** Copy those packages and everything they depend on. Returns their versions. */
export async function copyLauncherPackages(root, stage) {
  const versions = {};
  const pending = [...DIRECT];
  while (pending.length) {
    const name = pending.pop();
    if (versions[name]) continue;
    const source = path.join(root, 'node_modules', name);
    const manifest = JSON.parse(await readFile(path.join(source, 'package.json'), 'utf8'));
    versions[name] = manifest.version;
    pending.push(...Object.keys(manifest.dependencies ?? {}));
    await cp(source, path.join(stage, 'node_modules', name), { recursive: true });
  }
  return versions;
}
