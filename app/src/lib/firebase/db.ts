/**
 * Persistent IndexedDB cache for offline reads and writes. The multi-tab
 * manager keeps the cache consistent across open tabs.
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
