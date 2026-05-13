//------------------------------------------------
// ===== FILE PURPOSE =====
// This file provides AuthProvider + useAuth: Firebase user state, guest vs signed-in mode from AsyncStorage, and loading flags for the rest of the app.
//------------------------------------------------

import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../firebase.config';
import { onAuthStateChanged } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  // ===== STATE MANAGEMENT: useState =====
  // user: Firebase Auth user object or null after onAuthStateChanged.
  const [user, setUser] = useState(null);
  // userMode: 'authenticated' | 'guest' | null — mirrors AsyncStorage key userMode for routing.
  const [userMode, setUserMode] = useState(null); // 'authenticated', 'guest', or null
  // loading: true until first onAuthStateChanged fires (splash / gate screens use this).
  const [loading, setLoading] = useState(true);

  // ===== SIDE EFFECT: useEffect =====
  // Restores guest/authenticated label from AsyncStorage, then subscribes to Firebase auth changes.
  useEffect(() => {
    // ===== AUTHENTICATION: READ STORED USER MODE (ASYNCSTORAGE) =====
    const checkUserMode = async () => {
      try {
        const storedMode = await AsyncStorage.getItem('userMode');
        if (storedMode) {
          setUserMode(storedMode);
        }
      } catch (error) {
        console.error('Error reading user mode:', error);
      }
    };

    checkUserMode();

    // ===== AUTHENTICATION: ON AUTH STATE CHANGED (FIREBASE LISTENER) =====
    // Incoming: firebaseUser from Firebase. Outgoing: setUser; if signed in, persist userMode authenticated.
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setUserMode('authenticated');
        AsyncStorage.setItem('userMode', 'authenticated');
      } else {
        // If no Firebase user, re-read AsyncStorage in case user chose guest (no Firebase session).
        checkUserMode();
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // isAuthenticated: email/password user present AND mode says authenticated.
  const isAuthenticated = userMode === 'authenticated' && user !== null;
  // isGuest: explicitly guest in storage, no Firebase user.
  const isGuest = userMode === 'guest' && user === null;

  return (
    <AuthContext.Provider value={{ user, userMode, isAuthenticated, isGuest, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

// useAuth: components call this to read { user, userMode, isAuthenticated, isGuest, loading }.
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

