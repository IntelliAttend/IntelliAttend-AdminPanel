import { initializeApp } from 'firebase/app';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyBazEmYqABDjU9627m5AaVH47piSsB78G8",
  authDomain: "intelliattend-a2564.firebaseapp.com",
  projectId: "intelliattend-a2564",
  storageBucket: "intelliattend-a2564.firebasestorage.app",
  messagingSenderId: "738499328288",
  appId: "1:738499328288:web:7a4c7b8c9d0e1f2a3b4c5d"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// Enable offline persistence
enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
        // Multiple tabs open, persistence can only be enabled in one tab at a time.
        console.warn('Firestore persistence failed: multi-tab');
    } else if (err.code === 'unimplemented') {
        // The current browser does not support all of the features required to enable persistence
        console.warn('Firestore persistence not supported by browser');
    }
});
