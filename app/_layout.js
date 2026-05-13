import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { useRouter, useSegments } from 'expo-router';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

//------------------------------------------------
// ===== FILE PURPOSE =====
// This file wraps the app with AuthProvider, SafeArea, gesture handler, and Stack navigator; gates first route until userMode is read from AsyncStorage.
//------------------------------------------------

const PRIMARY_COLOR = '#2D1B4E';

function RootLayoutNav() {
  const { loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [initialized, setInitialized] = useState(false);

  // ===== SIDE EFFECT: useEffect =====
  // ===== AUTHENTICATION: FIRST LAUNCH → WELCOME IF NO USERMODE =====
  // Reads AsyncStorage userMode; if missing, replace route to /welcome so user picks guest or sign-in.
  useEffect(() => {
    const checkInitialRoute = async () => {
      if (loading) return;
      
      const storedMode = await AsyncStorage.getItem('userMode');
      const currentRoute = segments[0];
      
      // Always redirect to welcome if no user mode is set
      // This ensures welcome is the first screen users see
      if (!storedMode) {
        if (currentRoute !== 'welcome') {
          router.replace('/welcome');
        }
      }
      
      setInitialized(true);
    };

    checkInitialRoute();
  }, [loading, segments, router]);

  if (loading || !initialized) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        // ===== NAVIGATION: STACK HEADER THEME =====
        headerStyle: {
          backgroundColor: '#2D1B4E',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen 
        name="welcome" 
        options={{ 
          headerShown: false,
        }} 
      />
      <Stack.Screen 
        name="home" 
        options={{ 
          title: 'Home',
          headerShown: true,
        }} 
      />
      <Stack.Screen 
        name="index" 
        options={{ 
          title: 'HangOut Map',
          headerShown: true,
        }} 
      />
      <Stack.Screen 
        name="spot-list" 
        options={{ 
          title: 'My Profile',
          headerShown: true,
        }} 
      />
      <Stack.Screen 
        name="spot-details" 
        options={{ 
          title: 'Spot details',
          headerShown: true,
        }} 
      />
    </Stack>
  );
}

// ===== AUTHENTICATION: PROVIDER WRAPS ENTIRE APP =====
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <AuthProvider>
          <RootLayoutNav />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PRIMARY_COLOR,
  },
});

