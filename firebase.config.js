import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: "AIzaSyCppJ8dO0dxqQ3jnW-lW3NgCGnEJWl-xa0",
  authDomain: "aradtry.firebaseapp.com",
  projectId: "aradtry",
  storageBucket: "aradtry.firebasestorage.app",
  messagingSenderId: "618872880430",
  appId: "1:618872880430:web:2168fd99cedcba02ee4ebf"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firestore
const db = getFirestore(app);

// Storage
const storage = getStorage(app);

// Auth — special handling for web vs native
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
