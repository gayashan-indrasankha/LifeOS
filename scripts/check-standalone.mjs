import { readdir } from 'node:fs/promises';
import path from 'node:path';

/**
 * Next.js copies .env files into its standalone output. Installers and the APK
 * are given to other people, so stop before a secret can be packaged.
 */
export async function assertNoEnvFiles(standalone) {
  const pending = [standalone];
  while (pending.length) {
    const folder = pending.pop();
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory() && entry.name !== 'node_modules') pending.push(file);
      else if (entry.name.startsWith('.env')) {
        throw new Error(
          `${file} would be packaged. Move your .env files out of the project, build again, then package.`,
        );
      }
    }
  }
}
