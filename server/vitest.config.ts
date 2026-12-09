import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Starting an in-memory MongoDB can take a few seconds per test file.
    hookTimeout: 60_000,
    testTimeout: 20_000,
  },
});
