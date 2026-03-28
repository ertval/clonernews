import { defineConfig } from 'vite';

export default defineConfig({
  base: '/clonernews/',
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.js'],
    clearMocks: true,
  },
});
