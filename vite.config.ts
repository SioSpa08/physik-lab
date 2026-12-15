import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5175,
    strictPort: true,
    host: 'localhost',
  },
  preview: {
    port: 5175,
    strictPort: true,
    host: 'localhost',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          cas: ['@cortex-js/compute-engine'],
          math: ['katex', 'mathlive'],
        },
      },
    },
  },
});
