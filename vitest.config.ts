import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    // web/ has its own Vitest config; .claude/worktrees holds agent copies of this repo.
    exclude: ['**/node_modules/**', 'dist/**', 'web/**', '.claude/**'],
  },
});
