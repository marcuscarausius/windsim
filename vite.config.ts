import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        designer: resolve(__dirname, 'designer.html'),
        weather: resolve(__dirname, 'weather.html'),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
