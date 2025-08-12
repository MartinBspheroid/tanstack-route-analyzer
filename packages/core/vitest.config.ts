import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      threshold: {
        global: {
          lines: 85,
          branches: 90,
          functions: 85,
          statements: 85
        }
      },
      exclude: [
        '**/*.test.ts',
        '**/*.spec.ts',
        'dist/**',
        'node_modules/**'
      ]
    }
  }
})