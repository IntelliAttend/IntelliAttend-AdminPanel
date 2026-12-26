import { initializeApp } from '@firebase/app';
import { connectAuthEmulator, getAuth } from '@firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

// Firebase Auth only — no Firestore, no Realtime DB, no Storage
export const auth = getAuth(app);

// The Auth emulator, for local development. It needs no credentials and no
// network, so a developer can sign in against a local backend without a
// Firebase project. Set VITE_FIREBASE_AUTH_EMULATOR_HOST to enable it.
const emulatorHost = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST;
if (emulatorHost) {
  const emulatorUrl = /^https?:\/\//.test(emulatorHost)
    ? emulatorHost
    : `http://${emulatorHost}`
  connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
}
