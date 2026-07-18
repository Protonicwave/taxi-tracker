/**
 * Auth with local (IndexedDB/localStorage) persistence, so signing in once
 * survives reloads and app restarts. The driver effectively never sees the
 * sign-in screen again after the first time.
 */
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  initializeAuth,
} from 'firebase/auth';
import { firebaseApp } from './app';

export const auth = initializeAuth(firebaseApp, {
  persistence: browserLocalPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
});
