/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Auto-update in the background: a non-technical single user should never
      // be asked to confirm an update. The new service worker takes over and
      // the next launch is on the latest build.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: '/',
        name: 'Taxi Tracker',
        short_name: 'Taxi',
        description: 'Log taxi fares and see your daily takings.',
        lang: 'en-GB',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        // Light, to match the app's first paint and avoid a dark splash flash.
        background_color: '#FFFFFF',
        theme_color: '#FFFFFF',
        categories: ['finance', 'productivity', 'business'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache the whole app shell so it launches with no connection.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // SPA: serve the cached shell for any navigation while offline.
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        // Firestore talks to *.googleapis.com over its own channel and keeps its
        // own IndexedDB cache, so we deliberately do not add runtime caching for
        // it here — the SDK owns offline data; the service worker owns the shell.
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Split the Firebase SDK into cache-friendly vendor chunks. Firestore is
        // by far the largest and is only reachable through the lazily-loaded
        // authed app, so it stays off the sign-in critical path.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) {
            return 'firebase-firestore';
          }
          if (id.includes('@firebase/auth') || id.includes('firebase/auth')) {
            return 'firebase-auth';
          }
          if (id.includes('firebase') || id.includes('@firebase')) {
            return 'firebase-core';
          }
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
});
