import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { projects: ['apps/app', 'packages/core', 'tools'] },
});
