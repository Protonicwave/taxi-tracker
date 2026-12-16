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
      // Updates install silently and apply on the next launch (see workbox).
      registerType: 'autoUpdate',
      // Must not be 'auto': with 'autoUpdate' the plugin then forces
      // skipWaiting and clientsClaim back to true.
      injectRegister: 'script',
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
        // Matches the dark --color-bg, which the OS paints for the splash and
        // overscroll before any code runs. iOS caches the manifest, so a
        // change needs a reinstall.
        background_color: '#0e0b07',
        theme_color: '#0e0b07',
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
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // A new worker waits for the next launch rather than claiming the open
        // page, so pruning old precaches cannot pull chunks from a running
        // session and blank the screen.
        skipWaiting: false,
        clientsClaim: false,
        // No runtime caching for Firestore: its SDK keeps its own IndexedDB
        // cache for offline data.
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
        // Firestore is the largest chunk and only the lazy authed app needs
        // it, so splitting it keeps it off the sign-in path.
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
    // The BST changeover tests only mean anything in Europe/London.
    // `src/test/setup.ts` asserts the zone took effect.
    env: { TZ: 'Europe/London' },
  },
});
