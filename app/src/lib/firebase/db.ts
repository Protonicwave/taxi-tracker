/**
 * Firestore with an IndexedDB-backed cache so reads and writes work offline
 * and sync when the connection returns. Multi-tab support keeps the cache
 * consistent if the app is open in more than one tab.
 *
 * Kept separate from `auth.ts` so the Firestore SDK is only pulled in by the
 * data layer (and thus the lazily-loaded authed app), not by the sign-in shell.
 */
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { firebaseApp } from './app';

export const db = initializeFirestore(firebaseApp, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
