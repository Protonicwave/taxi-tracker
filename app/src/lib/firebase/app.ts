/**
 * Firebase app initialisation. This `lib/firebase/` directory is the ONLY place
 * in the codebase allowed to import the Firebase SDK; everything else goes
 * through `data/` and the auth feature, which import the instances exported
 * from `auth.ts` and `db.ts`.
 *
 * `auth` and `db` live in separate modules on purpose: the sign-in shell only
 * needs `auth`, so keeping Firestore out of this app module lets the bundler
 * defer the (much larger) Firestore SDK to the lazily-loaded authed app.
 */
import { initializeApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseApp = initializeApp(firebaseConfig);
