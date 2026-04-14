import React, { useState, useEffect } from 'react';
import { View, StyleSheet, FlatList, Text, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput } from 'react-native';
import { collection, query, onSnapshot, orderBy, doc, deleteDoc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../firebase.config';
import { signOut } from 'firebase/auth';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PRIMARY_COLOR = '#2D1B4E';
const SECONDARY_COLOR = '#4A2C7A';
const ACCENT_COLOR = '#6B46C1';

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of the Earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function SpotListScreen() {
  const [spots, setSpots] = useState([]);
  const [sortedSpots, setSortedSpots] = useState([]);
  const [userSpots, setUserSpots] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');
  const [editingUsername, setEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [userSpotsCount, setUserSpotsCount] = useState(0);
  const { isAuthenticated, isGuest, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    requestLocation();
    const unsubscribe = subscribeToSpots();
    if (isAuthenticated && user) {
      loadUserProfile();
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isAuthenticated, user]);

  useEffect(() => {
    // Filter user's spots
    if (isAuthenticated && user) {
      const mySpots = spots.filter(spot => spot.userId === user.uid);
      setUserSpots(mySpots);
      setUserSpotsCount(mySpots.length);
    } else {
      setUserSpots([]);
      setUserSpotsCount(0);
    }
  }, [spots, isAuthenticated, user]);

  useEffect(() => {
    // Calculate distances and sort user's spots
    if (userSpots.length > 0 && userLocation) {
      const spotsWithDistance = userSpots.map(spot => ({
        ...spot,
        distance: calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          spot.latitude,
          spot.longitude
        ),
      }));
      spotsWithDistance.sort((a, b) => a.distance - b.distance);
      setSortedSpots(spotsWithDistance);
    } else {
      setSortedSpots(userSpots);
    }
  }, [userSpots, userLocation]);

  const requestLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({});
        setUserLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
      }
    } catch (error) {
      console.error('Location error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUserProfile = async () => {
    const currentUser = auth?.currentUser;
    if (!db || !currentUser) return;

    try {
      console.log('Loading profile for UID:', auth.currentUser?.uid);
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        setUsername(userSnap.data().username || '');
        setNewUsername(userSnap.data().username || '');
      } else {
        // Create user profile if it doesn't exist
        const defaultUsername = currentUser.email?.split('@')[0] || 'User';
        await setDoc(userRef, {
          username: defaultUsername,
          email: currentUser.email || '',
          createdAt: new Date(),
        });
        setUsername(defaultUsername);
        setNewUsername(defaultUsername);
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  };

  const handleUpdateUsername = async () => {
    if (!db || !user) return;
    
    const trimmedUsername = newUsername.trim();
    if (!trimmedUsername) {
      Alert.alert('Error', 'Username cannot be empty');
      return;
    }
    
    if (trimmedUsername.length < 3) {
      Alert.alert('Error', 'Username must be at least 3 characters');
      return;
    }
    
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        username: trimmedUsername,
      });
      setUsername(trimmedUsername);
      setEditingUsername(false);
      Alert.alert('Success', 'Username updated successfully!');
    } catch (error) {
      console.error('Error updating username:', error);
      Alert.alert('Error', 'Failed to update username. Please try again.');
    }
  };

  const subscribeToSpots = () => {
    if (!db) {
      console.warn('Firestore not initialized');
      setLoading(false);
      return () => {};
    }
    try {
      const q = query(collection(db, 'spots'), orderBy('timestamp', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const spotsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        }));
        setSpots(spotsData);
        setLoading(false);
      }, (error) => {
        console.error('Firestore error:', error);
        setLoading(false);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up spots subscription:', error);
      setLoading(false);
      return () => {};
    }
  };

  const handleDeleteSpot = async (spot) => {
    if (!isAuthenticated) {
      Alert.alert('Error', 'You must be signed in to delete spots.');
      return;
    }

    if (spot.userId !== user?.uid) {
      Alert.alert('Error', 'You can only delete your own spots.');
      return;
    }

    Alert.alert(
      'Delete Spot',
      `Are you sure you want to delete "${spot.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              if (!db) {
                Alert.alert('Error', 'Firebase is not configured.');
                return;
              }

              const spotRef = doc(db, 'spots', spot.id);
              await deleteDoc(spotRef);
              Alert.alert('Success', 'Spot deleted successfully!');
            } catch (error) {
              console.error('Delete error:', error);
              Alert.alert('Error', 'Failed to delete spot. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleLogout = async () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            try {
              // If authenticated, sign out from Firebase
              if (isAuthenticated && auth) {
                await signOut(auth);
              }
              
              // Clear user mode from storage
              await AsyncStorage.removeItem('userMode');
              
              // Redirect to welcome page
              router.replace('/welcome');
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert('Error', 'Failed to log out. Please try again.');
            }
          },
        },
      ]
    );
  };

  const renderSpotItem = ({ item }) => {
    const distanceText = item.distance 
      ? `${item.distance.toFixed(1)} km away`
      : 'Distance unknown';
    
    const isOwner = isAuthenticated && item.userId === user?.uid;

    return (
      <View style={styles.spotItem}>
        <View style={styles.spotItemContent}>
          <View style={styles.spotHeader}>
            <Ionicons name="location" size={24} color={ACCENT_COLOR} />
            <View style={styles.spotInfo}>
              <Text style={styles.spotTitle}>{item.title}</Text>
              <Text style={styles.spotDistance}>{distanceText}</Text>
            </View>
            <TouchableOpacity
              style={[styles.deleteButton, !isOwner && styles.deleteButtonDisabled]}
              onPress={() => handleDeleteSpot(item)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.7}
              disabled={!isOwner}
            >
              <Ionicons name="trash" size={20} color={isOwner ? "#FF3B30" : "#ccc"} />
              <Text style={[styles.deleteButtonText, !isOwner && styles.deleteButtonTextDisabled]}>
                Delete
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.spotDescription} numberOfLines={2}>
            {item.description}
          </Text>
          {item.address && (
            <View style={styles.spotAddressContainer}>
              <Ionicons name="location-outline" size={14} color="#999" />
              <Text style={styles.spotAddressText} numberOfLines={1}>
                {item.address}
              </Text>
            </View>
          )}
          {isOwner && (
            <View style={styles.ownerBadge}>
              <Text style={styles.ownerBadgeText}>Your Spot</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={PRIMARY_COLOR} />
        <Text style={styles.loadingText}>Loading spots...</Text>
      </View>
    );
  }

  const renderProfileHeader = () => {
    if (!isAuthenticated) return null;
    
    return (
      <View style={styles.profileHeader}>
        <View style={styles.profileContent}>
          <View style={styles.profileIconContainer}>
            <Ionicons name="person" size={32} color="#fff" />
          </View>
          <View style={styles.profileInfo}>
            <View style={styles.usernameRow}>
              <Text style={styles.profileUsername}>{username || 'Loading...'}</Text>
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => {
                  setNewUsername(username);
                  setEditingUsername(true);
                }}
              >
                <Ionicons name="pencil" size={16} color={ACCENT_COLOR} />
              </TouchableOpacity>
            </View>
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Ionicons name="location" size={20} color={ACCENT_COLOR} />
                <Text style={styles.statText}>{userSpotsCount} Spots</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={sortedSpots}
        renderItem={renderSpotItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={renderProfileHeader}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="map-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No spots saved yet</Text>
            <Text style={styles.emptySubtext}>Add your first spot to see it here!</Text>
          </View>
        }
      />
      
      {/* Edit Username Modal */}
      <Modal
        visible={editingUsername}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setEditingUsername(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setEditingUsername(false)}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Edit Username</Text>
            <TextInput
              style={styles.usernameInput}
              placeholder="Enter username"
              placeholderTextColor="#999"
              value={newUsername}
              onChangeText={setNewUsername}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
            />
            <Text style={styles.usernameHint}>Username must be at least 3 characters</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setEditingUsername(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleUpdateUsername}
              >
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
          <Text style={styles.backButtonText}>Back to Map</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={20} color="#fff" />
          <Text style={styles.logoutButtonText}>
            {isAuthenticated ? 'Log Out' : 'Exit Guest Mode'}
          </Text>
        </TouchableOpacity>
      </View>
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
  listContent: {
    padding: 15,
    paddingBottom: 100,
  },
  spotItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  spotItemContent: {
    padding: 15,
  },
  spotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  spotInfo: {
    flex: 1,
    marginLeft: 10,
  },
  deleteButton: {
    marginLeft: 10,
    backgroundColor: '#FFE5E5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 80,
  },
  deleteButtonDisabled: {
    backgroundColor: '#f0f0f0',
  },
  deleteButtonText: {
    color: '#FF3B30',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  deleteButtonTextDisabled: {
    color: '#999',
  },
  ownerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: ACCENT_COLOR,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  ownerBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  spotTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: PRIMARY_COLOR,
    marginBottom: 4,
  },
  spotDistance: {
    fontSize: 14,
    color: ACCENT_COLOR,
    fontWeight: '600',
  },
  spotDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 8,
  },
  spotAddressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  spotAddressText: {
    fontSize: 12,
    color: '#999',
    marginLeft: 6,
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#999',
    marginTop: 20,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: 'row',
  },
  backButton: {
    flex: 1,
    backgroundColor: PRIMARY_COLOR,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    marginRight: 10,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  logoutButton: {
    backgroundColor: SECONDARY_COLOR,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    minWidth: 120,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    marginLeft: 6,
  },
  profileHeader: {
    backgroundColor: PRIMARY_COLOR,
    padding: 20,
    marginBottom: 15,
    borderRadius: 12,
    marginHorizontal: 15,
    marginTop: 15,
  },
  profileContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profileIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: SECONDARY_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  profileInfo: {
    flex: 1,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  profileUsername: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginRight: 10,
  },
  editButton: {
    padding: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  statText: {
    fontSize: 16,
    color: '#fff',
    marginLeft: 6,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 25,
    width: '85%',
    maxWidth: 400,
  },
  modalCloseButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 35,
    height: 35,
    borderRadius: 17.5,
    backgroundColor: PRIMARY_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: PRIMARY_COLOR,
    marginBottom: 20,
    textAlign: 'center',
  },
  usernameInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    backgroundColor: '#f9f9f9',
    marginBottom: 10,
  },
  usernameHint: {
    fontSize: 12,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalButtons: {
    flexDirection: 'row',
  },
  modalButton: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  cancelButton: {
    backgroundColor: '#f0f0f0',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: ACCENT_COLOR,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

