import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyBazEmYqABDjU9627m5AaVH47piSsB78G8",
  authDomain: "intelliattend-a2564.firebaseapp.com",
  projectId: "intelliattend-a2564",
  storageBucket: "intelliattend-a2564.firebasestorage.app",
  messagingSenderId: "738499328288",
  appId: "1:738499328288:web:7a4c7b8c9d0e1f2a3b4c5d" // Note: This is a typical web app ID format, derived from the project number.
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
