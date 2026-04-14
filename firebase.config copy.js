import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// TODO: Replace with your Firebase config
// Get this from Firebase Console > Project Settings > General > Your apps
// Click on the web app icon (</>) or add a web app if you haven't already
const firebaseConfig = {
  apiKey: "AIzaSyCppJ8dO0dxqQ3jnW-lW3NgCGnEJWl-xa0",
  authDomain: "aradtry.firebaseapp.com",
  projectId: "aradtry",
  storageBucket: "aradtry.firebasestorage.app",
  messagingSenderId: "618872880430",
  appId: "1:618872880430:web:2168fd99cedcba02ee4ebf"
};

// Check if Firebase config is set up
const isFirebaseConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY";

if (!isFirebaseConfigured) {
  console.warn('⚠️ Firebase is not configured! Please update firebase.config.js with your Firebase credentials.');
  console.warn('See README.md for setup instructions.');
}

// Initialize Firebase
let app;
let db;
let auth;

try {
  if (isFirebaseConfigured) {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage)
    });
  } else {
    // Create mock objects to prevent crashes
    console.warn('Using mock Firebase objects. App will not function until Firebase is configured.');
    db = null;
    auth = null;
  }
} catch (error) {
  console.error('Firebase initialization error:', error);
  db = null;
  auth = null;
}

export { db, auth };
export default app;

