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
      // Updates are automatic — a non-technical single user is never asked to
      // confirm one — but they apply on the NEXT fresh launch, not by taking
      // over the running session. A newly deployed service worker waits instead
      // of claiming the open page, so it can never purge the chunks the app is
      // still using out from under it (that was the blank-white-screen trigger;
      // see the workbox block below).
      registerType: 'autoUpdate',
      // Register via an injected <script src="registerSW.js"> (this is what
      // 'auto' already resolves to here, since we don't import the virtual
      // register module). Setting it explicitly is load-bearing: with the
      // default 'auto' + 'autoUpdate', the plugin force-overrides skipWaiting
      // and clientsClaim back to true, defeating the wait-on-next-launch fix.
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
        // Match the dark canvas (--color-bg in dark). In a standalone install,
        // this paints the splash and the overscroll-bounce area, which the OS
        // draws before any code runs — the driver runs the app dark at night,
        // so the static manifest colours side with dark (user's Phase 4 call;
        // iOS caches the manifest, so a reinstall is needed to see it change).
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
        // Precache the whole app shell so it launches with no connection.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // SPA: serve the cached shell for any navigation while offline.
        navigateFallback: 'index.html',
        // Clean up precaches left by older builds — this runs on activate,
        // which is now deferred to the next launch, so it never touches the
        // running session's assets.
        cleanupOutdatedCaches: true,
        // Do NOT take over an already-open session. skipWaiting: false keeps a
        // new worker in the waiting state, and clientsClaim: false stops it
        // claiming open pages, so it activates (and prunes old chunks) only on
        // the next fresh launch once the old session is gone. This is the root
        // fix for the blank white screen on update. These flags stick only
        // because injectRegister above is not 'auto'.
        skipWaiting: false,
        clientsClaim: false,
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
    // Pin the clock's timezone for every test run, here and in CI. The
    // working-day rule is calendar arithmetic precisely so it survives the
    // British Summer Time changeovers, and the tests that prove it are
    // meaningless anywhere but Europe/London. `src/test/setup.ts` asserts this
    // actually took, so a run in the wrong zone fails loudly rather than
    // quietly passing.
    env: { TZ: 'Europe/London' },
  },
});
