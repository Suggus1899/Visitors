/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';

const root = path.resolve(__dirname);

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    maxWorkers: 2,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/__tests__/**/*.test.ts', 'src/components/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,vue}', 'server/**/*.ts'],
      exclude: ['src/__tests__/**', 'src/components/__tests__/**'],
    },
  },
});
