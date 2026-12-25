import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    maxWorkers: 2,
    // A browser environment is slow to start, so only component tests get one.
    projects: [
      {
        extends: true,
        test: { name: 'logic', environment: 'node', include: ['tests/unit/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'components',
          environment: 'jsdom',
          include: ['tests/unit/**/*.test.tsx'],
          setupFiles: ['./tests/setup.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'html'],
      include: ['lib/**/*.ts'],
      exclude: ['lib/db/migrations/**'],
      // A little below the measured values. Raise them when coverage grows.
      thresholds: { statements: 72, branches: 62, functions: 78, lines: 74 },
    },
  },
  resolve: {
    alias: {
      '@': import.meta.dirname,
    },
  },
});
