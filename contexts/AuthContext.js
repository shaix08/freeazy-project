import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../firebase.config';
import { onAuthStateChanged } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userMode, setUserMode] = useState(null); // 'authenticated', 'guest', or null
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check stored user mode first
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

    // Listen to auth state changes
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setUserMode('authenticated');
        AsyncStorage.setItem('userMode', 'authenticated');
      } else {
        // If no Firebase user, check if they're in guest mode
        checkUserMode();
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const isAuthenticated = userMode === 'authenticated' && user !== null;
  const isGuest = userMode === 'guest' && user === null;

  return (
    <AuthContext.Provider value={{ user, userMode, isAuthenticated, isGuest, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

