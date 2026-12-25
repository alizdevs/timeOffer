import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

// Evals call the real model, so they are kept out of the normal `npm test` run.
export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(new URL('./test/empty.ts', import.meta.url)),
    },
  },
  test: {
    include: ['evals/**/*.eval.ts'],
    testTimeout: 60_000,
    env: loadEnv(mode, process.cwd(), ''),
  },
}))
