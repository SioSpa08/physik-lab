import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'Physik Lab',
        short_name: 'Physik Lab',
        description: 'Interaktives Physik-Labor: 3D- & 2D-Simulationen, Messlabor und Formelsammlung.',
        theme_color: '#090a0c',
        background_color: '#090a0c',
        display: 'standalone',
        lang: 'de',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,ttf,webmanifest}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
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
          mathlive: ['mathlive'],
          katex: ['katex'],
        },
      },
    },
  },
});
