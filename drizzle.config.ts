import type { Config } from 'drizzle-kit';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

export default {
  schema: './lib/db/schema.ts',
  out: './lib/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    // Only the address is needed, so a production migration runs without the app's secrets.
    url: process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL || '',
  },
} satisfies Config;
