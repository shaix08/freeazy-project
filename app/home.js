//------------------------------------------------
// ===== FILE PURPOSE =====
// This file is the signed-in home dashboard: loads username from Firestore users/{uid}, shows 5 newest spots, buttons to map and profile.
//------------------------------------------------

import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { collection, query, onSnapshot, orderBy, limit, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase.config';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';

const PRIMARY_COLOR = '#2D1B4E';
const SECONDARY_COLOR = '#4A2C7A';
const ACCENT_COLOR = '#6B46C1';

export default function HomeScreen() {
  // ===== STATE MANAGEMENT: useState =====
  // recentSpots: up to 5 newest documents from Firestore "spots" (real-time).
  const [recentSpots, setRecentSpots] = useState([]);
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();

  // ===== SIDE EFFECT: useEffect =====
  // ===== AUTHENTICATION: LOGIN CHECK =====
  // Redirects unauthenticated users to welcome; otherwise loads profile and subscribes to spots.
  useEffect(() => {
    if (!isAuthenticated || !user) {
      router.replace('/welcome');
      return;
    }

    loadUserProfile();
    const unsubscribe = subscribeToRecentSpots();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isAuthenticated, user]);

  // ===== FIREBASE READ: LOAD USER PROFILE (USERS COLLECTION) =====
  // Firestore users/{uid} holds { username, email, createdAt }; fallback to email local-part if missing.
  const loadUserProfile = async () => {
    const currentUser = auth?.currentUser;
    if (!db || !currentUser) return;

    try {
      // ===== ERROR HANDLING: try catch =====
      console.log('Loading profile for UID:', auth.currentUser?.uid);
      const userRef = doc(db, 'users', auth.currentUser.uid);
      // getDoc returns one snapshot; data() is the fields stored for this user.
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        setUsername(userSnap.data().username || currentUser.email?.split('@')[0] || 'User');
      } else {
        setUsername(currentUser.email?.split('@')[0] || 'User');
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
      setUsername(currentUser.email?.split('@')[0] || 'User');
    }
  };

  // ===== FIREBASE READ: REAL-TIME LISTEN RECENT SPOTS =====
  // Collection "spots": documents with title, address, username, timestamp, etc. Query: newest first, limit 5.
  const subscribeToRecentSpots = () => {
    if (!db) {
      setLoading(false);
      return () => {};
    }

    try {
      const q = query(
        collection(db, 'spots'),
        orderBy('timestamp', 'desc'),
        limit(5)
      );

      // onSnapshot pushes updates whenever any of the 5 visible spots change on the server.
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const spotsData = snapshot.docs.map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data(),
          }));
          setRecentSpots(spotsData);
          setLoading(false);
        },
        (error) => {
          console.error('Firestore error:', error);
          setLoading(false);
        }
      );

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up spots subscription:', error);
      setLoading(false);
      return () => {};
    }
  };

  // ===== NAVIGATION: MOVE TO SCREEN =====
  // Tapping a recent spot opens the main map route (index).
  const renderSpotItem = ({ item }) => (
    <TouchableOpacity
      style={styles.spotCard}
      onPress={() => router.push('/')}
      activeOpacity={0.7}
    >
      <Ionicons name="location" size={24} color={ACCENT_COLOR} style={styles.spotIcon} />
      <View style={styles.spotContent}>
        <Text style={styles.spotTitle} numberOfLines={1}>
          {item.title}
        </Text>
        {item.address && (
          <Text style={styles.spotAddress} numberOfLines={1}>
            {item.address}
          </Text>
        )}
        {item.username && (
          <Text style={styles.spotUser}>By {item.username}</Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={20} color="#999" />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeText}>Welcome back,</Text>
          <Text style={styles.userName}>{username || 'User'}!</Text>
          <Text style={styles.subtitle}>Discover and share cool spots</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Spots</Text>
          {recentSpots.length > 0 ? (
            <View style={styles.spotsList}>
              {recentSpots.map((spot) => (
                <View key={spot.id}>
                  {renderSpotItem({ item: spot })}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="map-outline" size={48} color="#999" />
              <Text style={styles.emptyText}>No spots yet</Text>
              <Text style={styles.emptySubtext}>Be the first to add a spot on the map!</Text>
            </View>
          )}
        </View>

        <View style={styles.buttonSection}>
          <TouchableOpacity
            style={[styles.primaryButton, styles.mapButton]}
            onPress={() => router.push('/')}
          >
            <Ionicons name="map" size={24} color="#fff" />
            <Text style={styles.primaryButtonText}>Open Map</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryButton, styles.profileButton]}
            // ===== NAVIGATION: MOVE TO SCREEN =====
            onPress={() => router.push('/spot-list')}
          >
            <Ionicons name="person" size={24} color="#fff" />
            <Text style={styles.primaryButtonText}>My Profile</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PRIMARY_COLOR,
  },
  loadingText: {
    color: '#fff',
    marginTop: 10,
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  welcomeSection: {
    backgroundColor: PRIMARY_COLOR,
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  welcomeText: {
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 4,
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: PRIMARY_COLOR,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  spotsList: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  spotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  spotIcon: {
    marginRight: 12,
  },
  spotContent: {
    flex: 1,
  },
  spotTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: PRIMARY_COLOR,
    marginBottom: 4,
  },
  spotAddress: {
    fontSize: 13,
    color: '#666',
    marginBottom: 2,
  },
  spotUser: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
  emptyState: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#eee',
    borderStyle: 'dashed',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#999',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  buttonSection: {
    gap: 12,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    borderRadius: 16,
    gap: 10,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  mapButton: {
    backgroundColor: ACCENT_COLOR,
  },
  profileButton: {
    backgroundColor: SECONDARY_COLOR,
  },
  primaryButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
});
