//------------------------------------------------
// ===== FILE PURPOSE =====
// This file initializes Firebase (Firestore, Auth, Storage) and exports db, auth, storage, app for the whole React Native / Expo app.
//------------------------------------------------

import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// ===== FEATURE: FIREBASE CONFIG OBJECT (PROJECT KEYS) =====
// firebaseConfig: API keys and project IDs used by initializeApp (not secret in client apps; protect with App Check / rules server-side).
const firebaseConfig = {
  apiKey: "AIzaSyCppJ8dO0dxqQ3jnW-lW3NgCGnEJWl-xa0",
  authDomain: "aradtry.firebaseapp.com",
  projectId: "aradtry",
  storageBucket: "aradtry.firebasestorage.app",
  messagingSenderId: "618872880430",
  appId: "1:618872880430:web:2168fd99cedcba02ee4ebf"
};

// ===== FIREBASE INIT: SINGLE APP INSTANCE =====
const app = initializeApp(firebaseConfig);

// ===== FIRESTORE: DATABASE HANDLE (COLLECTIONS LIVE HERE) =====
// db: used for collections like "spots", "users", subcollections "spots/{id}/images", "spots/{id}/comments".
const db = getFirestore(app);

// ===== FIREBASE STORAGE: FILE UPLOADS (IMAGES) =====
// storage: upload paths like spots/{uid}/{fileName}; download URLs read in the app.
const storage = getStorage(app);

// ===== AUTHENTICATION: FIREBASE AUTH + PERSISTENCE =====
// Web uses getAuth; native uses initializeAuth + AsyncStorage so login survives app restarts.
let auth;

if (Platform.OS === "web") {
  auth = getAuth(app); // Web MUST use getAuth()
} else {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
  });
}

export { db, auth, storage };
export default app;
