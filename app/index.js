//------------------------------------------------
// ===== FILE PURPOSE =====
// This file is the main map screen: WebView Google Maps, real-time Firestore "spots", category filter + search, spot detail modal + add-spot modal, Expo Location + ImagePicker, Firebase Storage uploads, image likes, guest banner, navigation to profile and spot-details.
//------------------------------------------------

// Import React core library and essential hooks:
// - useState: for managing component state variables
// - useEffect: for side effects like data fetching and subscriptions
// - useRef: for maintaining mutable references that persist across renders
import React, { useState, useEffect, useRef } from 'react';

// Import React Native core UI components and utilities:
// - View: container component for layout
// - StyleSheet: for creating optimized styles
// - TouchableOpacity: touchable button with opacity feedback
// - Text: component for displaying text
// - Modal: component for displaying content over the current view
// - TextInput: component for text input fields
// - Alert: API for displaying native alerts
// - ActivityIndicator: loading spinner component
// - KeyboardAvoidingView: view that moves out of the way of virtual keyboard
// - Platform: utility to detect the operating system (iOS/Android)
// - ScrollView: scrollable container component
// - Keyboard: API for interacting with the keyboard
// - Image: component for displaying images
import { View, StyleSheet, TouchableOpacity, Text, Modal, TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Keyboard, Image } from 'react-native';

// Import WebView component to render web content (Google Maps) inside the app
// WebView is not available on web platform, so we conditionally import it
let WebView;
try {
  if (Platform.OS !== 'web') {
    const WebViewModule = require('react-native-webview');
    WebView = WebViewModule.WebView;
  }
} catch (e) {
  console.warn('WebView not available on this platform');
}

// Import Expo Location API for requesting location permissions and getting GPS coordinates
import * as Location from 'expo-location';

// Import Expo Image Picker for selecting images from gallery or camera
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';

// Import Firebase database, authentication, and storage instances from the configuration file
import { db, auth, storage } from '../firebase.config';
import { getAuth } from 'firebase/auth';

// Import Firestore functions:
// - collection: reference to a Firestore collection
// - addDoc: add a new document to a collection
// - query: create a query for filtering data
// - onSnapshot: listen to real-time updates from Firestore
// - orderBy: order query results by a field
// - serverTimestamp: generate a server-side timestamp
// - updateDoc: update an existing document (used for adding image URLs after upload)
import { collection, addDoc, query, onSnapshot, orderBy, serverTimestamp, doc, getDoc, setDoc, getDocs, updateDoc, arrayUnion, increment } from 'firebase/firestore';

// Import Firebase Storage helpers for uploading images
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

// Import Ionicons icon library from Expo for UI icons
import { Ionicons } from '@expo/vector-icons';

// Import the router hook from Expo Router for navigation between screens
import { useRouter } from 'expo-router';

// Import custom authentication context hook to access user authentication state
import { useAuth } from '../contexts/AuthContext';

// Import AsyncStorage for persisting data locally on the device
import AsyncStorage from '@react-native-async-storage/async-storage';

// Define the app's primary color - dark purple (#4B0082 for modern UI)
const PRIMARY_COLOR = '#4B0082';
// Define the secondary color - medium purple used for secondary UI elements
const SECONDARY_COLOR = '#4A2C7A';
// Define the accent color - lighter purple used for highlights and interactive elements
const ACCENT_COLOR = '#9d4edd';

// Main component for the map screen - this is the default export
// ===== FEATURE: MAP SCREEN (MAIN ENTRY) =====
export default function MapScreen() {
  // ===== STATE MANAGEMENT: useState =====
  // State for storing the user's current location with coordinates and zoom deltas
  const [location, setLocation] = useState(null);
  
  // State for storing all hangout spots fetched from Firebase Firestore
  const [spots, setSpots] = useState([]);
  
  // State for the currently selected spot when user taps a marker
  const [selectedSpot, setSelectedSpot] = useState(null);
  
  // State controlling visibility of the spot detail modal
  const [modalVisible, setModalVisible] = useState(false);
  
  // State controlling visibility of the "Add New Spot" modal
  const [addSpotModalVisible, setAddSpotModalVisible] = useState(false);
  
  // State for the name input field when adding a new spot
  const [newSpotName, setNewSpotName] = useState('');
  
  // State for the description input field when adding a new spot
  const [newSpotDescription, setNewSpotDescription] = useState('');
  
  // State for the selected location coordinates when adding a new spot
  const [selectedLocation, setSelectedLocation] = useState(null);
  
  // State for the human-readable address of the selected location
  const [selectedLocationAddress, setSelectedLocationAddress] = useState('');
  
  // State for images selected while creating a new spot (local URIs before upload)
  const [newSpotImages, setNewSpotImages] = useState([]);

  // ===== CATEGORY SYSTEM: NEW SPOT CATEGORY (STORED ON SPOT DOC) =====
  // Category (required): none | abandoned | nature | water | park
  const [category, setCategory] = useState('none');
  // Opening/closing times: Date (for picker) or null if skipped
  const [openingTimeDate, setOpeningTimeDate] = useState(null);
  const [closingTimeDate, setClosingTimeDate] = useState(null);
  const [showOpeningPicker, setShowOpeningPicker] = useState(false);
  const [showClosingPicker, setShowClosingPicker] = useState(false);
  // ===== CATEGORY SYSTEM: MAP FILTER (WHICH SPOTS TO DRAW) =====
  // Map filter: all | abandoned | nature | water | park
  const [categoryFilter, setCategoryFilter] = useState('all');
  
  // State for the initial loading state while fetching user location
  const [loading, setLoading] = useState(true);
  
  // State for loading state while fetching address from coordinates (reverse geocoding)
  const [loadingAddress, setLoadingAddress] = useState(false);
  
// State for "tap on map" mode - when true, user can tap map to select location
const [tapOnMapMode, setTapOnMapMode] = useState(false);

// State for storing the authenticated user's profile (e.g., username)
const [userProfile, setUserProfile] = useState(null);

// State for search functionality
const [searchQuery, setSearchQuery] = useState('');
const [searchResultsVisible, setSearchResultsVisible] = useState(false);
const [filteredSpots, setFilteredSpots] = useState([]);
const [spotsWithUsernames, setSpotsWithUsernames] = useState([]);
const searchInputRef = useRef(null);

// State for images subcollection of the currently selected spot (real-time)
const [spotImages, setSpotImages] = useState([]);
const [addingImageToSpot, setAddingImageToSpot] = useState(false);
const spotImagesUnsubscribeRef = useRef(null);
  
  // Destructure authentication state from the custom AuthContext:
  // - user: the authenticated user object
  // - isAuthenticated: boolean indicating if user is signed in
  // - isGuest: boolean indicating if user is in guest mode
  // - authLoading: renamed to avoid conflict with local loading state
  const { user, isAuthenticated, isGuest, loading: authLoading } = useAuth();
  
  // Get the router instance for navigation between screens
  const router = useRouter();
  
  // Ref to store the Firestore unsubscribe function for cleanup
  const unsubscribeRef = useRef(null);
  
  // Ref to access the ScrollView component in the add spot modal
  const scrollViewRef = useRef(null);
  
  // Ref to access the name input field for programmatic focus control
  const nameInputRef = useRef(null);
  
  // Ref to access the description input field for programmatic focus control
  const descriptionInputRef = useRef(null);

  // ===== SIDE EFFECT: useEffect =====
  // ===== AUTHENTICATION: ROUTE GUARD (WELCOME IF NO USER MODE) =====
  // ===== FIREBASE READ: SUBSCRIBE SPOTS AFTER USER MODE OK =====
  // useEffect hook runs on component mount and when authLoading or router changes
  // This effect checks if the user has selected a mode (authenticated or guest)
  useEffect(() => {
    // Check if user has selected a mode (authenticated or guest)
    // If not, redirect to welcome page immediately
    // This is an async function that will be called immediately
    const checkUserMode = async () => {
      // If authentication is still loading, don't do anything yet
      if (authLoading) return;
      
      // Retrieve the user mode from AsyncStorage (either 'authenticated' or 'guest')
      const storedMode = await AsyncStorage.getItem('userMode');
      
      // If no mode is stored, user hasn't chosen how to use the app yet
      if (!storedMode) {
        // Redirect to the welcome screen where they can choose
        router.replace('/welcome');
        return;
      }
      
      // User has a mode, proceed with normal initialization
      // Request location permission and get current location
      requestLocationPermission();
      
      // Subscribe to real-time updates from Firestore for all spots
      unsubscribeRef.current = subscribeToSpots();
    };

    // Call the async function immediately
    checkUserMode();
    
    // Cleanup function that runs when component unmounts
    return () => {
      // If there's an active Firestore subscription, unsubscribe to prevent memory leaks
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, [authLoading, router]); // Re-run effect when authLoading or router changes

  // ===== LOCATION SYSTEM: PERMISSION + CURRENT GPS FOR MAP CENTER =====
  // Async function to request location permission and get current user location
  const requestLocationPermission = async () => {
    try {
      // Request foreground location permission from the user
      // This shows a system dialog asking for permission
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      // Check if permission was granted
      if (status !== 'granted') {
        // If permission denied, show alert and exit function
        Alert.alert('Permission Denied', 'Location permission is required to use this app');
        return;
      }

      // Get the current GPS position of the device
      const currentLocation = await Location.getCurrentPositionAsync({});
      
      // Update location state with coordinates and default zoom deltas for the map
      setLocation({
        latitude: currentLocation.coords.latitude, // Latitude coordinate
        longitude: currentLocation.coords.longitude, // Longitude coordinate
        latitudeDelta: 0.01, // Vertical zoom level (smaller = more zoomed in)
        longitudeDelta: 0.01, // Horizontal zoom level (smaller = more zoomed in)
      });
      
      // Location fetched successfully, stop loading spinner
      setLoading(false);
    } catch (error) {
      // Log error to console for debugging
      console.error('Location error:', error);
      
      // Show error alert to user
      Alert.alert('Error', 'Failed to get location');
      
      // Stop loading even if there's an error
      setLoading(false);
    }
  };

  // ===== FIREBASE READ: REAL-TIME ALL SPOTS (ORDER BY TIMESTAMP) =====
  // Collection "spots": onSnapshot returns added/modified/removed docs → setSpots array for map + lists.
  // Function to subscribe to real-time updates from Firestore 'spots' collection
  // Returns an unsubscribe function to stop listening
  const subscribeToSpots = () => {
    // Check if Firestore database is initialized
    if (!db) {
      // Log warning if Firebase isn't configured
      console.warn('Firestore not initialized');
      // Return empty function to prevent errors
      return () => {};
    }
    
    try {
      // Create a Firestore query:
      // - Get all documents from 'spots' collection
      // - Order them by 'timestamp' field in descending order (newest first)
      const q = query(collection(db, 'spots'), orderBy('timestamp', 'desc'));
      
      // Set up real-time listener for the query
      // onSnapshot calls the callback every time data changes
      const unsubscribe = onSnapshot(q, (snapshot) => {
        // Transform Firestore snapshot into array of spot objects
        const spotsData = snapshot.docs.map(doc => ({
          id: doc.id, // Document ID from Firestore
          ...doc.data(), // Spread all document fields (title, description, latitude, etc.)
        }));
        
        // Update spots state with the new data
        setSpots(spotsData);
      }, (error) => {
        // Error callback if snapshot listener fails
        console.error('Firestore error:', error);
      });

      // Return the unsubscribe function for cleanup
      return unsubscribe;
    } catch (error) {
      // Catch any errors during query setup
      console.error('Error setting up spots subscription:', error);
      // Return empty function to prevent errors
      return () => {};
    }
  };

  // Create a ref to access the WebView component instance
  const webViewRef = useRef(null);
  
  // State for storing the generated HTML string for the Google Maps WebView
  const [mapHtml, setMapHtml] = useState('');

  // ===== SIDE EFFECT: useEffect =====
  // ===== GOOGLE MAPS: REGENERATE MAP HTML =====
  // When location, spots, filter, or selection changes, rebuild WebView HTML (markers + listeners).
  // useEffect hook to regenerate map HTML whenever dependencies change
useEffect(() => {
  // Only generate HTML if we have a valid location
  if (location) {
    generateMapHTML();
  }
}, [location, spots, categoryFilter, selectedLocation, addSpotModalVisible, tapOnMapMode, userProfile]); // Re-run when these values change

// ===== SIDE EFFECT: useEffect =====
// ===== PROFILE SYSTEM: LOAD USER PROFILE (USERS COLLECTION) =====
// ===== FIREBASE READ: GET USER DOC =====
// ===== FIREBASE WRITE: CREATE USER IF MISSING =====
// Load the user's profile document (or create default) when authenticated
useEffect(() => {
  const loadUserProfile = async () => {
    const currentUser = auth?.currentUser;
    if (!currentUser || !db) {
      setUserProfile(null);
      return;
    }

    try {
      console.log('Loading profile for UID:', auth.currentUser?.uid);
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        setUserProfile(userSnap.data());
      } else {
        const defaultUsername = currentUser.email?.split('@')[0] || 'User';
        await setDoc(userRef, {
          username: defaultUsername,
          email: currentUser.email || '',
          createdAt: new Date(),
        });
        setUserProfile({ username: defaultUsername, email: currentUser.email || '' });
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  };

  if (isAuthenticated) {
    loadUserProfile();
  } else {
    setUserProfile(null);
  }
}, [user, isAuthenticated]);

// ===== SIDE EFFECT: useEffect =====
// ===== PROFILE SYSTEM: COPY SPOTS TO DISPLAY LIST (USERNAMES ON SPOT DOCS) =====
// Use spots directly for display (username is stored on each spot at create time; no user-doc fetching)
useEffect(() => {
  setSpotsWithUsernames(spots);
}, [spots]);

// ===== CATEGORY SYSTEM: FILTER SPOTS FOR MAP BY CHIP =====
// spotsByCategory: derived list from categoryFilter (all | abandoned | nature | water | park).
// Spots filtered by category (for map and search) - real-time, no refetch
const spotsByCategory =
  categoryFilter === 'all'
    ? spotsWithUsernames
    : spotsWithUsernames.filter((s) => (s.category || 'none') === categoryFilter);

// ===== SIDE EFFECT: useEffect =====
// ===== SEARCH SYSTEM: FILTER SPOTS =====
// Matches query against title, description, address, username within current category filter.
// Filter spots based on search query or show all spots when search bar is focused
useEffect(() => {
  const byCategory =
    categoryFilter === 'all'
      ? spotsWithUsernames
      : spotsWithUsernames.filter((s) => (s.category || 'none') === categoryFilter);

  if (!searchQuery.trim()) {
    if (searchResultsVisible) {
      setFilteredSpots(byCategory);
    } else {
      setFilteredSpots([]);
    }
    return;
  }

  const q = searchQuery.toLowerCase().trim();
  const filtered = byCategory.filter((spot) => {
    const titleMatch = spot.title?.toLowerCase().includes(q);
    const descMatch = spot.description?.toLowerCase().includes(q);
    const addressMatch = spot.address?.toLowerCase().includes(q);
    const usernameMatch = spot.username?.toLowerCase().includes(q);
    return titleMatch || descMatch || addressMatch || usernameMatch;
  });

  setFilteredSpots(filtered);
  setSearchResultsVisible(true);
}, [searchQuery, spotsWithUsernames, categoryFilter, searchResultsVisible]);

// ===== SIDE EFFECT: useEffect =====
// ===== MODAL SYSTEM: HIDE SEARCH WHEN MODAL OPENS =====
// Hide search results when modal or add spot modal is visible
useEffect(() => {
  if (modalVisible || addSpotModalVisible) {
    setSearchResultsVisible(false);
  }
}, [modalVisible, addSpotModalVisible]);

// ===== SIDE EFFECT: useEffect =====
// ===== FIREBASE READ: REAL-TIME SPOT IMAGES (DETAIL MODAL OPEN) =====
// Subcollection spots/{selectedSpot.id}/images for horizontal gallery + likes in modal.
// Real-time subscription to images subcollection when spot detail modal is open
useEffect(() => {
  if (!modalVisible || !selectedSpot?.id || !db) {
    setSpotImages([]);
    if (spotImagesUnsubscribeRef.current) {
      spotImagesUnsubscribeRef.current();
      spotImagesUnsubscribeRef.current = null;
    }
    return;
  }

  const imagesRef = collection(db, 'spots', selectedSpot.id, 'images');
  const q = query(imagesRef, orderBy('uploadedAt', 'desc'));

  spotImagesUnsubscribeRef.current = onSnapshot(q, (snapshot) => {
    const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    setSpotImages(list);
  }, (err) => {
    console.error('Spot images snapshot error:', err);
    setSpotImages([]);
  });

  return () => {
    if (spotImagesUnsubscribeRef.current) {
      spotImagesUnsubscribeRef.current();
      spotImagesUnsubscribeRef.current = null;
    }
    setSpotImages([]);
  };
}, [modalVisible, selectedSpot?.id, db]);

  // ===== OPEN/CLOSED STATUS SYSTEM =====
  // Opening/closing stored as "HH:mm" strings on spot; handles overnight (close before open next day).
  // Compute spot status from opening/closing times (recalculated on each render).
  // Returns "no-hours" | "open" | "closed".
  const getSpotStatus = (spot) => {
    const open = spot?.openingTime ?? null;
    const close = spot?.closingTime ?? null;
    if (open == null && close == null) return 'no-hours';
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const parseHHmm = (s) => {
      if (!s || typeof s !== 'string') return null;
      const m = s.trim().match(/^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/);
      return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
    };
    const openMins = parseHHmm(open);
    const closeMins = parseHHmm(close);
    if (openMins == null && closeMins == null) return 'no-hours';
    const o = openMins ?? 0;
    const c = closeMins ?? 24 * 60 - 1;
    if (o <= c) {
      return currentMins >= o && currentMins <= c ? 'open' : 'closed';
    }
    return currentMins >= o || currentMins <= c ? 'open' : 'closed';
  };

  // ===== CATEGORY SYSTEM: MARKER LETTER (A N W P) =====
  // Category label for map marker (icon by category)
  const getCategoryLabel = (cat) => {
    const c = cat || 'none';
    if (c === 'abandoned') return 'A';
    if (c === 'nature') return 'N';
    if (c === 'water') return 'W';
    if (c === 'park') return 'P';
    return '–';
  };

  // ===== GOOGLE MAPS: BUILD HTML + EMBED MAPS JS API =====
  // ===== MAP MARKERS: DISPLAY SPOTS ON MAP =====
  // ===== MAP MARKERS: MARKER COLOR BY OPEN/CLOSED (GREEN RED PURPLE) =====
  // Marker fillColor: open=#22c55e, closed=#ef4444, no-hours=#6B46C1; label text from category.
  // Function to generate the complete HTML string for Google Maps in WebView
  const generateMapHTML = () => {
    if (!location) return '';

    const forMap = categoryFilter === 'all' ? spots : spots.filter((s) => (s.category || 'none') === categoryFilter);

    const spotsMarkers = forMap.map((spot) => {
      const status = getSpotStatus(spot);
      const color = status === 'open' ? '#22c55e' : status === 'closed' ? '#ef4444' : '#6B46C1';
      const label = getCategoryLabel(spot.category);
      return `{lat: ${spot.latitude}, lng: ${spot.longitude}, title: "${(spot.title || '').replace(/"/g, '\\"')}", id: "${spot.id}", color: "${color}", label: "${label}"}`;
    }).join(',');

    // Create a marker for the new spot location being added (if modal is open)
    // This marker appears in red when user is adding a new spot
    const selectedMarker = selectedLocation && addSpotModalVisible
      ? `{lat: ${selectedLocation.latitude}, lng: ${selectedLocation.longitude}, title: "New Spot", color: "#FF6B6B"}`
      : 'null'; // null if not adding a spot

    // Construct the complete HTML document as a string
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <!-- Set viewport for proper mobile rendering -->
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <!-- Load Google Maps JavaScript API with API key -->
          <script src="https://maps.googleapis.com/maps/api/js?key=AIzaSyDVmN6ZI6UDx4J2vzyyixC-qLicHmo4q2o"></script>
          <style>
            /* Remove default margins and padding, set full height */
            body, html { margin: 0; padding: 0; height: 100%; }
            /* Make map container fill entire viewport */
            #map { height: 100%; width: 100%; }
          </style>
        </head>
        <body>
          <!-- Container div where Google Map will be rendered -->
          <div id="map"></div>
          <script>
            // Initialize Google Map
            const map = new google.maps.Map(document.getElementById('map'), {
              center: { lat: ${location.latitude}, lng: ${location.longitude} }, // Center map on user's location
              zoom: 15, // Initial zoom level (15 is street-level view)
              disableDefaultUI: false, // Keep default UI controls
              zoomControl: true, // Show zoom buttons
              mapId: 'cb8ec0abd46443b95643f79b', // Custom map ID for styling
            });
            
            // Store map instance globally so we can access it from injected JavaScript
            window.map = map;

            // Array of all spot data from Firestore
            const spots = [${spotsMarkers}];
            // Array to store marker instances
            const markers = [];

            // Markers: color by status (open/closed/no-hours), label by category (A/N/W/P/–)
            spots.forEach(spot => {
              const fillColor = spot.color || '#6B46C1';
              const label = spot.label || '–';
              const marker = new google.maps.Marker({
                position: { lat: spot.lat, lng: spot.lng },
                map: map,
                title: spot.title,
                icon: {
                  path: google.maps.SymbolPath.CIRCLE,
                  scale: 9,
                  fillColor: fillColor,
                  fillOpacity: 1,
                  strokeColor: '#fff',
                  strokeWeight: 2,
                  labelOrigin: new google.maps.Point(0, 0),
                },
                label: {
                  text: label,
                  color: '#fff',
                  fontSize: '10px',
                  fontWeight: 'bold',
                }
              });

              // Add click event listener to marker
              marker.addListener('click', () => {
                // Send message to React Native when marker is clicked
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'markerClick', // Message type
                  spotId: spot.id // Which spot was clicked
                }));
              });

              // Store marker in array for later reference
              markers.push(marker);
            });

            // Conditionally add a marker for new spot location (only if adding a spot)
            ${selectedLocation && addSpotModalVisible ? `
              // Create draggable marker for new spot location
              const selectedMarker = new google.maps.Marker({
                position: { lat: ${selectedLocation.latitude}, lng: ${selectedLocation.longitude} },
                map: map,
                title: "New Spot Location",
                icon: {
                  path: google.maps.SymbolPath.CIRCLE,
                  scale: 10, // Slightly larger than regular markers
                  fillColor: '#FF6B6B', // Red color to distinguish from existing spots
                  fillOpacity: 1,
                  strokeColor: '#fff',
                  strokeWeight: 3,
                },
                draggable: true // User can drag this marker to adjust position
              });

              // Listen for when user finishes dragging the marker
              selectedMarker.addListener('dragend', (e) => {
                // Send new coordinates to React Native
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'locationSelected',
                  lat: e.latLng.lat(), // New latitude
                  lng: e.latLng.lng() // New longitude
                }));
              });
            ` : ''} // Empty string if not adding a spot

            // Add click listener to the map itself
            map.addListener('click', (e) => {
              // Only respond to clicks if in add spot mode or tap on map mode
              if (${addSpotModalVisible ? 'true' : 'false'} || ${tapOnMapMode ? 'true' : 'false'}) {
                // Send click coordinates to React Native
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'mapClick',
                  lat: e.latLng.lat(), // Clicked latitude
                  lng: e.latLng.lng() // Clicked longitude
                }));
              }
            });

            // Create marker for user's current location
            const userMarker = new google.maps.Marker({
              position: { lat: ${location.latitude}, lng: ${location.longitude} },
              map: map,
              title: "Your Location",
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: 6, // Smaller than spot markers
                fillColor: '#4285F4', // Blue color (Google Maps blue)
                fillOpacity: 1,
                strokeColor: '#fff',
                strokeWeight: 2,
              }
            });
          </script>
        </body>
      </html>
    `;
    
    // Update state with generated HTML
    setMapHtml(html);
  };

  // ===== LOCATION SYSTEM: REVERSE GEOCODE (COORDS TO ADDRESS) =====
  // Async function to convert GPS coordinates to a human-readable address
  // This process is called "reverse geocoding"
  const getAddressFromCoordinates = async (latitude, longitude) => {
    try {
      // Set loading state to show spinner while fetching address
      setLoadingAddress(true);
      
      // Call Expo Location API to reverse geocode coordinates
      const addresses = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });
      
      // Check if we got any results back
      if (addresses && addresses.length > 0) {
        // Get the first (most accurate) address result
        const addr = addresses[0];
        
        // Build address string from available components
        const addressParts = [];
        if (addr.street) addressParts.push(addr.street); // Street name
        if (addr.streetNumber) addressParts.push(addr.streetNumber); // Street number
        if (addr.city) addressParts.push(addr.city); // City name
        if (addr.region) addressParts.push(addr.region); // State/region
        if (addr.country) addressParts.push(addr.country); // Country
        
        // Join parts with commas, or fallback to coordinates if no parts
        return addressParts.join(', ') || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
      }
      
      // If no address found, return formatted coordinates as fallback
      return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    } catch (error) {
      // Log error for debugging
      console.error('Error getting address:', error);
      
      // Return coordinates as fallback if geocoding fails
      return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    } finally {
      // Always stop loading spinner, whether successful or not
      setLoadingAddress(false);
    }
  };

  // ===== GOOGLE MAPS: CENTER MAP ON CHOSEN SPOT (RN STATE + INJECT JS) =====
  // Function to center map on a specific spot location
  const centerMapOnSpot = (spot) => {
    if (!spot.latitude || !spot.longitude) return;
    
    // Update location state to center map on the spot - this will regenerate the map HTML
    setLocation({
      latitude: spot.latitude,
      longitude: spot.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
    
    // Also inject JavaScript to center the map immediately if WebView is ready
    if (webViewRef.current) {
      const jsCode = `
        (function() {
          if (window.map) {
            const newCenter = new google.maps.LatLng(${spot.latitude}, ${spot.longitude});
            window.map.setCenter(newCenter);
            window.map.setZoom(15);
          }
        })();
        true; // Note: this is required for iOS
      `;
      webViewRef.current.injectJavaScript(jsCode);
    }
  };

  // ===== GOOGLE MAPS: WEBVIEW MESSAGE BRIDGE (MARKER CLICK / MAP CLICK) =====
  // Incoming JSON: type markerClick | mapClick | locationSelected + lat/lng from embedded Google Maps.
  // Function to handle messages sent from the WebView (Google Maps)
  // Messages are sent when user interacts with the map
  const handleWebViewMessage = async (event) => {
    try {
      // Parse the JSON message data sent from the WebView
      const data = JSON.parse(event.nativeEvent.data);
      
      // Handle marker click events (when user taps an existing spot marker)
      if (data.type === 'markerClick') {
        // Find the spot object that matches the clicked marker's ID
        const spot = spots.find(s => s.id === data.spotId);
        
        // If spot found, display its details in a modal
        if (spot) {
          setSelectedSpot(spot); // Set the spot data
          setModalVisible(true); // Open the detail modal
        }
      } 
      // Handle map click or location drag events (when adding a new spot)
      else if (data.type === 'mapClick' || data.type === 'locationSelected') {
        // Only process if user is in add spot mode AND is authenticated
        if ((addSpotModalVisible || tapOnMapMode) && isAuthenticated) {
          // Convert the clicked coordinates to a readable address
          const address = await getAddressFromCoordinates(data.lat, data.lng);
          
          // Update selected location state with the new coordinates
          setSelectedLocation({
            latitude: data.lat,
            longitude: data.lng,
          });
          
          // Update the address display
          setSelectedLocationAddress(address);
          
          // If user was in "tap on map" mode, switch to the add spot modal
          if (tapOnMapMode) {
            setTapOnMapMode(false); // Exit tap mode
            setAddSpotModalVisible(true); // Show the add spot form
          }
        }
      }
    } catch (error) {
      // ===== ERROR HANDLING: try catch =====
      // Log any errors in parsing or processing the message
      console.error('Error parsing WebView message:', error);
    }
  };

  // ===== MODAL SYSTEM: ADD SPOT (OPEN FORM) =====
  // ===== AUTHENTICATION: ADD SPOT REQUIRES SIGN IN =====
  // Function to initiate the process of adding a new spot
  // Called when user presses the floating "Add" button
  const handleAddSpot = () => {
    // Check if user is authenticated (not in guest mode)
    if (!isAuthenticated) {
      // If not authenticated, show alert prompting them to sign in
      Alert.alert(
        'Sign In Required', // Alert title
        'You need to sign in to add locations. Would you like to sign in or create an account?', // Message
        [
          { text: 'Cancel', style: 'cancel' }, // Cancel button
          { 
            text: 'Go to Sign In', // Sign in button
            onPress: () => router.push('/welcome') // Navigate to welcome/sign in screen
          }
        ]
      );
      return; // Exit function
    }
    
    // User is authenticated, reset all form fields to empty/default state
    setSelectedLocation(null); // Clear any previously selected location
    setSelectedLocationAddress(''); // Clear address display
    setNewSpotName(''); // Clear name input
    setNewSpotDescription('');
    setNewSpotImages([]);
    setCategory('none');
    setOpeningTimeDate(null);
    setClosingTimeDate(null);
    setTapOnMapMode(false);
    setAddSpotModalVisible(true); // Open the add spot modal
  };

  // ===== MODAL SYSTEM: TAP ON MAP TO PICK COORDINATES =====
  // Function to enable "tap on map" mode for selecting a location
  // This is an alternative way to select location instead of using current GPS
  const handleTapOnMap = () => {
    // Check if user is authenticated (not in guest mode)
    if (!isAuthenticated) {
      // If not authenticated, show alert prompting them to sign in
      Alert.alert(
        'Sign In Required', // Alert title
        'You need to sign in to add locations. Would you like to sign in or create an account?', // Message
        [
          { text: 'Cancel', style: 'cancel' }, // Cancel button
          { 
            text: 'Go to Sign In', // Sign in button
            onPress: () => router.push('/welcome') // Navigate to welcome/sign in screen
          }
        ]
      );
      return; // Exit function
    }
    
    // Enable tap on map mode
    setTapOnMapMode(true);
    
    // Close the add spot modal so user can see and interact with the map
    setAddSpotModalVisible(false);
    
    // Show instructional alert to guide the user
    Alert.alert('Tap on Map', 'Tap anywhere on the map to select a location for your spot.');
  };

  // ===== LOCATION SYSTEM: USE DEVICE GPS INSIDE ADD-SPOT FLOW =====
  // Async function to get and use the device's current GPS location
  // Called when user presses "Use Current Location" button in add spot modal
  const handleUseCurrentLocation = async () => {
    try {
      // Get current GPS position from the device
      const currentLocation = await Location.getCurrentPositionAsync({});
      
      // Convert the coordinates to a human-readable address
      const address = await getAddressFromCoordinates(
        currentLocation.coords.latitude,
        currentLocation.coords.longitude
      );
      
      // Update selected location state with current coordinates
      setSelectedLocation({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      });
      
      // Update the address display
      setSelectedLocationAddress(address);
    } catch (error) {
      // Show error alert if getting location fails
      Alert.alert('Error', 'Failed to get current location');
    }
  };

  // ===== IMAGE PICKER: PERMISSIONS (MEDIA LIBRARY) =====
  // Helper to request media library permission (for gallery access)
  const requestMediaLibraryPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Media library permission is required to select images.'
      );
      return false;
    }
    return true;
  };

  // ===== IMAGE PICKER: PERMISSIONS (CAMERA) =====
  // Helper to request camera permission (for taking photos)
  const requestCameraPermission = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Camera permission is required to take photos.'
      );
      return false;
    }
    return true;
  };

  // ===== IMAGE PICKER: LAUNCH GALLERY (MULTI SELECT) =====
  // Allow user to pick one or more images from gallery
  const handlePickImagesFromGallery = async () => {
    const hasPermission = await requestMediaLibraryPermission();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.7,
      });

      if (result.canceled) return;

      const assets = result.assets || [];
      const uris = assets.map((asset) => asset.uri).filter(Boolean);
      if (uris.length === 0) return;

      // Append new images to existing selection
      setNewSpotImages((prev) => [...prev, ...uris]);
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Error', 'Failed to select images.');
    }
  };

  // ===== IMAGE PICKER: LAUNCH CAMERA =====
  // Allow user to take a photo with the camera
  const handleTakePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.7,
      });

      if (result.canceled) return;

      const asset = (result.assets && result.assets[0]) || null;
      if (!asset?.uri) return;

      setNewSpotImages((prev) => [...prev, asset.uri]);
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Error', 'Failed to take photo.');
    }
  };

  // ===== FIREBASE STORAGE: UPLOAD IMAGE (BINARY TO STORAGE REF) =====
  // Path spots/{uid}/{timestamp_index.ext}; returns download URLs for Firestore image docs.
  // Upload all selected images for a spot to Firebase Storage and return their download URLs.
  // Storage path must be spots/{auth.currentUser.uid}/{fileName} per Security Rules.
  const uploadImagesForSpot = async (spotId, imageUris) => {
    const currentUser = auth?.currentUser;
    if (!currentUser) {
      console.error('Upload aborted: no authenticated user');
      return [];
    }
    if (!storage || !spotId || !Array.isArray(imageUris) || imageUris.length === 0) {
      return [];
    }

    try {
      const uploadedUrls = [];

      for (let index = 0; index < imageUris.length; index++) {
        const uri = imageUris[index];
        if (!uri) continue;

        try {
          const response = await fetch(uri);
          if (!response.ok) {
            console.error('Image fetch failed before upload', {
              spotId,
              uri,
              index,
              status: response.status,
              statusText: response.statusText,
            });
            continue;
          }

          const blob = await response.blob();
          const uriParts = uri.split('?')[0].split('.');
          const ext = uriParts.length > 1 ? uriParts[uriParts.length - 1] : 'jpg';
          const fileName = `${Date.now()}_${index}.${ext}`;

          const storageRef = ref(
            storage,
            `spots/${currentUser.uid}/${fileName}`
          );

          const metadata = {
            contentType: blob.type || 'image/jpeg',
          };

          await uploadBytes(storageRef, blob, metadata);
          const downloadURL = await getDownloadURL(storageRef);
          uploadedUrls.push(downloadURL);
        } catch (error) {
          console.error('Error uploading single image to Firebase Storage', {
            spotId,
            uri,
            index,
            code: error?.code,
            message: error?.message,
            name: error?.name,
            stack: error?.stack,
          });
        }
      }

      return uploadedUrls;
    } catch (error) {
      console.error('Error uploading images batch:', {
        spotId,
        imageCount: Array.isArray(imageUris) ? imageUris.length : 0,
        code: error?.code,
        message: error?.message,
        name: error?.name,
        stack: error?.stack,
      });
      Alert.alert('Error', 'Failed to upload some images.');
      return [];
    }
  };

  // ===== FIREBASE WRITE: ADD IMAGE METADATA DOC (SUBCOLLECTION) =====
  // Add one image document to a spot's images subcollection (spots/{spotId}/images)
  const addImageDocToSpot = async (spotId, imageUrl, uploadedBy, uploadedByName) => {
    if (!db || !spotId || !imageUrl) return null;
    const imagesRef = collection(db, 'spots', spotId, 'images');
    const newRef = await addDoc(imagesRef, {
      imageUrl,
      uploadedBy,
      uploadedByName: uploadedByName || 'User',
      uploadedAt: serverTimestamp(),
      likes: 0,
      likedBy: [],
    });
    return newRef.id;
  };

  // ===== FIREBASE STORAGE: UPLOAD ONE PHOTO TO EXISTING SPOT =====
  // ===== FIREBASE WRITE: IMAGE DOC AFTER UPLOAD =====
  // Upload one image to an existing spot (any authenticated user). Used from spot detail modal.
  const addImageToSpot = async (spotId, imageUri) => {
    const currentUser = auth?.currentUser;
    if (!currentUser || !isAuthenticated) {
      Alert.alert('Sign In Required', 'You must be signed in to add photos.');
      return;
    }
    if (!db || !storage || !spotId || !imageUri) return;

    setAddingImageToSpot(true);
    try {
      const urls = await uploadImagesForSpot(spotId, [imageUri]);
      if (urls.length === 0) throw new Error('Upload failed');
      const username = userProfile?.username || currentUser.email?.split('@')[0] || 'User';
      await addImageDocToSpot(spotId, urls[0], currentUser.uid, username);
    } catch (error) {
      console.error('Add image to spot error:', error);
      Alert.alert('Error', 'Failed to add photo. Please try again.');
    } finally {
      setAddingImageToSpot(false);
    }
  };

  // ===== FIREBASE UPDATE: LIKE IMAGE (ARRAYUNION + INCREMENT) =====
  // Toggle like on an image. Prevents duplicate likes from same user.
  const handleLikeImage = async (imageId) => {
    const currentUser = auth?.currentUser;
    if (!currentUser || !selectedSpot?.id || !db) return;

    const image = spotImages.find((img) => img.id === imageId);
    if (!image) return;
    const likedBy = Array.isArray(image.likedBy) ? image.likedBy : [];
    if (likedBy.includes(currentUser.uid)) return;

    const imageRef = doc(db, 'spots', selectedSpot.id, 'images', imageId);
    try {
      await updateDoc(imageRef, {
        likedBy: arrayUnion(currentUser.uid),
        likes: increment(1),
      });
    } catch (error) {
      console.error('Like image error:', error);
      Alert.alert('Error', 'Could not add like.');
    }
  };

  // ===== FIREBASE WRITE: ADD NEW SPOT + OPTIONAL IMAGES =====
  // ===== CATEGORY SYSTEM: SAVE CATEGORY ON SPOT DOC =====
  // ===== OPEN/CLOSED STATUS SYSTEM: SAVE HOURS AS HH:MM STRINGS =====
  // Async function to save a new spot to Firestore database
  // Validates inputs and handles authentication before saving
  const handleSaveSpot = async () => {
    // Double-check authentication status
    if (!isAuthenticated) {
      // Show alert if user somehow got here without being authenticated
      Alert.alert(
        'Sign In Required', // Alert title
        'You need to sign in to add locations. Would you like to sign in or create an account?', // Message
        [
          { text: 'Cancel', style: 'cancel' }, // Cancel button
          { 
            text: 'Go to Sign In', // Sign in button
            onPress: () => {
              setAddSpotModalVisible(false); // Close modal
              router.replace('/welcome'); // Navigate to welcome screen
            }
          }
        ]
      );
      setAddSpotModalVisible(false); // Close modal
      return; // Exit function
    }

    // Check if Firebase database is configured and available
    if (!db) {
      Alert.alert('Error', 'Firebase is not configured. Please set up Firebase to add spots.');
      return;
    }

    // Validate that both name and description fields are filled
    // .trim() removes whitespace from beginning and end
    if (!newSpotName.trim() || !newSpotDescription.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    // Validate that a location has been selected
    if (!selectedLocation) {
      Alert.alert('Error', 'Please select a location on the map or use your current location');
      return;
    }

    const currentUser = auth?.currentUser;
    if (!currentUser) {
      Alert.alert('Error', 'You must be signed in to add a spot.');
      return;
    }

    const allowedCategories = ['none', 'abandoned', 'nature', 'water', 'park'];
    if (!allowedCategories.includes(category)) {
      Alert.alert('Select category', 'Please choose a category (None, Abandoned, Nature, Water, or Park).');
      return;
    }

    try {
      const username = userProfile?.username || currentUser.email?.split('@')[0] || 'User';
      const formatTime = (d) =>
        d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : null;

      // ===== FIREBASE WRITE: CREATE SPOT DOCUMENT =====
      // Fields sent: title, description, lat/lng, address, userId, username, timestamp, category, openingTime, closingTime.
      const spotRef = await addDoc(collection(db, 'spots'), {
        title: newSpotName.trim(),
        description: newSpotDescription.trim(),
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        address: selectedLocationAddress || `${selectedLocation.latitude.toFixed(4)}, ${selectedLocation.longitude.toFixed(4)}`,
        userId: currentUser.uid,
        username,
        timestamp: serverTimestamp(),
        category: category || 'none',
        openingTime: formatTime(openingTimeDate) || null,
        closingTime: formatTime(closingTimeDate) || null,
      });

      // ===== FIREBASE STORAGE: UPLOAD NEW SPOT IMAGES THEN IMAGE DOCS =====
      // Upload selected images to Storage and create docs in spots/{spotId}/images subcollection
      if (newSpotImages.length > 0) {
        const imageUrls = await uploadImagesForSpot(spotRef.id, newSpotImages);
        for (const imageUrl of imageUrls) {
          await addImageDocToSpot(spotRef.id, imageUrl, currentUser.uid, username);
        }
      }

      // Successfully saved - close modal and reset form
      setAddSpotModalVisible(false); // Close the modal
      setNewSpotName(''); // Clear name field
      setNewSpotDescription(''); // Clear description field
      setSelectedLocation(null); // Clear selected location
      setSelectedLocationAddress(''); // Clear address
      setNewSpotImages([]);
      setCategory('none');
      setOpeningTimeDate(null);
      setClosingTimeDate(null);
      setTapOnMapMode(false);
      
      Alert.alert('Success', 'Spot added successfully!');
    } catch (error) {
      // ===== ERROR HANDLING: try catch =====
      // Log error for debugging
      console.error('Error adding spot:', error);
      
      // Show error message to user
      Alert.alert('Error', 'Failed to add spot. Please check your Firebase configuration.');
    }
  };

  // Show loading screen while fetching initial location or if location is not yet available
  if (loading || !location) {
    return (
      // Container that centers the loading indicator
      <View style={styles.loadingContainer}>
        {/* Circular loading spinner in primary purple color */}
        <ActivityIndicator size="large" color={PRIMARY_COLOR} />
        {/* Loading text below the spinner */}
        <Text style={styles.loadingText}>Loading map...</Text>
      </View>
    );
  }

  // Main render - the actual map screen UI
  return (
    // Main container that fills the entire screen
    <View style={styles.container}>
      {/* ===== GOOGLE MAPS: DISPLAY MAP (WEBVIEW OR WEB PLACEHOLDER) ===== */}
      {/* Conditional rendering: if HTML is ready, show WebView; otherwise show placeholder */}
      {Platform.OS === 'web' ? (
        // Web platform doesn't support WebView - show message
        <View style={styles.mapPlaceholder}>
          <Ionicons name="map" size={64} color={PRIMARY_COLOR} />
          <Text style={styles.loadingText}>Map view is not available on web</Text>
          <Text style={styles.loadingText}>Please use the mobile app for full functionality</Text>
        </View>
      ) : mapHtml ? (
        // WebView component displays the Google Maps HTML
        WebView && (
          <WebView
            ref={webViewRef} // Ref to access WebView instance
            source={{ html: mapHtml }} // HTML content to display
            style={styles.map} // Styling (fills the screen)
            onMessage={handleWebViewMessage} // Handler for messages from WebView
            javaScriptEnabled={true} // Enable JavaScript execution (required for Google Maps)
            domStorageEnabled={true} // Enable DOM storage for the WebView
          />
        )
      ) : (
        // Placeholder shown while map HTML is being generated
        <View style={styles.mapPlaceholder}>
          <ActivityIndicator size="large" color={PRIMARY_COLOR} />
          <Text style={styles.loadingText}>Loading map...</Text>
        </View>
      )}

      {/* ===== MODAL SYSTEM: ADD SPOT FAB ===== */}
      {/* Add Spot Button - Only show if authenticated */}
      {/* Floating action button in bottom right corner */}
      {isAuthenticated && (
        <TouchableOpacity style={styles.addButton} onPress={handleAddSpot}>
          {/* Plus icon inside the button */}
          <Ionicons name="add" size={32} color="#fff" />
        </TouchableOpacity>
      )}
      
      {/* ===== CATEGORY SYSTEM: FILTER CHIPS + SEARCH SYSTEM: SEARCH BAR ===== */}
      {/* Category filter buttons + Search bar */}
      <View style={styles.topControlsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.filterScroll}
        >
          {[
            { key: 'all', label: 'All' },
            { key: 'abandoned', label: 'Abandoned' },
            { key: 'nature', label: 'Nature' },
            { key: 'water', label: 'Water' },
            { key: 'park', label: 'Park' },
          ].map(({ key, label }) => (
            <TouchableOpacity
              key={key}
              style={[styles.filterChip, categoryFilter === key && styles.filterChipSelected]}
              onPress={() => setCategoryFilter(key)}
            >
              <Text style={[styles.filterChipText, categoryFilter === key && styles.filterChipTextSelected]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={22} color={ACCENT_COLOR} style={styles.searchIcon} />
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder="Tap to see all spots..."
            placeholderTextColor="rgba(255, 255, 255, 0.7)"
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => {
              // Show all spots when search bar is focused/tapped
              setSearchResultsVisible(true);
            }}
            onBlur={() => {
              // Hide results if nothing is typed
              if (!searchQuery.trim()) {
                setSearchResultsVisible(false);
              }
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setSearchResultsVisible(false);
                // Dismiss keyboard and blur input
                Keyboard.dismiss();
                searchInputRef.current?.blur();
              }}
              style={styles.clearSearchButton}
            >
              <Ionicons name="close-circle" size={22} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ===== SEARCH SYSTEM: RESULTS DROPDOWN ===== */}
      {/* Search Results Modal */}
      {searchResultsVisible && filteredSpots.length > 0 && (
        <View style={styles.searchResultsContainer}>
          <View style={styles.searchResultsHeader}>
            <Text style={styles.searchResultsTitle}>
              {searchQuery.trim() 
                ? `Found ${filteredSpots.length} ${filteredSpots.length === 1 ? 'spot' : 'spots'}`
                : `All ${filteredSpots.length} ${filteredSpots.length === 1 ? 'spot' : 'spots'}`}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setSearchResultsVisible(false);
              }}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.searchResultsList} keyboardShouldPersistTaps="handled">
            {filteredSpots.map((spot) => (
              <TouchableOpacity
                key={spot.id}
                style={styles.searchResultItem}
                onPress={() => {
                  // ===== GOOGLE MAPS: CENTER ON SEARCH RESULT =====
                  // Center map on the selected spot
                  centerMapOnSpot(spot);
                  // ===== MODAL SYSTEM: SPOT DETAIL MODAL =====
                  // Show spot details modal
                  setSelectedSpot(spot);
                  setModalVisible(true);
                  // Close search results
                  setSearchResultsVisible(false);
                  setSearchQuery('');
                  // Hide keyboard
                  Keyboard.dismiss();
                }}
              >
                <Ionicons name="location" size={20} color={ACCENT_COLOR} />
                <View style={styles.searchResultContent}>
                  <Text style={styles.searchResultTitle}>{spot.title}</Text>
                  {spot.address && (
                    <Text style={styles.searchResultAddress} numberOfLines={1}>
                      {spot.address}
                    </Text>
                  )}
                  {spot.username && (
                    <View style={styles.searchResultUserRow}>
                      <Ionicons name="person-outline" size={12} color="#ccc" />
                      <Text style={styles.searchResultUser}>Posted by: {spot.username}</Text>
                    </View>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color="#999" />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Empty Search Results Message */}
      {searchResultsVisible && searchQuery.trim() && filteredSpots.length === 0 && (
        <View style={styles.searchResultsContainer}>
          <View style={styles.searchResultsHeader}>
            <Text style={styles.searchResultsTitle}>No results found</Text>
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setSearchResultsVisible(false);
              }}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <View style={styles.emptySearchResults}>
            <Ionicons name="search" size={48} color="#999" />
            <Text style={styles.emptySearchText}>No spots match your search</Text>
            <Text style={styles.emptySearchSubtext}>Try a different keyword</Text>
          </View>
        </View>
      )}

      {/* ===== AUTHENTICATION: GUEST MODE BANNER ===== */}
      {/* Guest Mode Indicator */}
      {/* Banner at top showing user is in view-only guest mode */}
      {isGuest && (
        <View style={styles.guestBanner}>
          {/* Information icon */}
          <Ionicons name="information-circle" size={20} color="#fff" />
          {/* Banner text explaining guest mode */}
          <Text style={styles.guestBannerText}>Guest Mode - View Only</Text>
          {/* Link to sign in */}
          <TouchableOpacity onPress={() => router.push('/welcome')}>
            <Text style={styles.guestBannerLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ===== MODAL SYSTEM: TAP ON MAP MODE BANNER ===== */}
      {/* Tap on Map Mode Indicator */}
      {/* Banner shown when user is in "tap on map" mode to select a location */}
      {tapOnMapMode && !searchResultsVisible && (
        <View style={styles.tapOnMapBanner}>
          {/* Map icon */}
          <Ionicons name="map" size={20} color="#fff" />
          {/* Instruction text */}
          <Text style={styles.tapOnMapBannerText}>Tap anywhere on the map to select location</Text>
          {/* Close button to exit tap mode */}
          <TouchableOpacity onPress={() => setTapOnMapMode(false)}>
            <Ionicons name="close" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      )}

      {/* ===== NAVIGATION: MOVE TO SCREEN (PROFILE / SPOT LIST) ===== */}
      {/* List Button */}
      {/* Floating button in bottom left to switch to list view */}
      <TouchableOpacity 
        style={styles.listButton} 
        onPress={() => router.push('/spot-list')} // Navigate to spot list screen
      >
        {/* List icon */}
        <Ionicons name="list" size={24} color="#fff" />
      </TouchableOpacity>

      {/* ===== MODAL SYSTEM: SPOT DETAIL (MARKER TAP) ===== */}
      {/* Spot Detail Modal */}
      {/* Modal that displays full details of a selected spot when user taps a marker */}
      <Modal
        animationType="slide" // Slides up from bottom
        transparent={true} // Allows seeing the darkened background
        visible={modalVisible} // Controls visibility based on state
        onRequestClose={() => setModalVisible(false)} // Handle Android back button
      >
        {/* Semi-transparent dark overlay that covers the entire screen */}
        <View style={styles.modalOverlay}>
          {/* White content container at the bottom */}
          <View style={styles.modalContent}>
            {/* Close button in top-right corner */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setModalVisible(false)} // Close modal when pressed
            >
              {/* X icon for closing */}
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            {/* Conditionally render spot details if a spot is selected */}
            {selectedSpot && (
              <>
                {/* Spot title/name */}
                <Text style={styles.modalTitle}>{selectedSpot.title}</Text>
                {/* Show address if available */}
                {selectedSpot.address && (
                  <View style={styles.modalAddressContainer}>
                    {/* Location pin icon */}
                    <Ionicons name="location" size={16} color={ACCENT_COLOR} />
                    {/* Address text */}
                    <Text style={styles.modalAddressText}>{selectedSpot.address}</Text>
                  </View>
                )}
                {/* Spot description */}
                <Text style={styles.modalDescription}>{selectedSpot.description}</Text>
                {/* Show user info if the spot was created by a registered user (not anonymous) */}
                {selectedSpot.username && (
                  <Text style={styles.modalUser}>Posted by: {selectedSpot.username}</Text>
                )}

                <TouchableOpacity
                  style={styles.reviewsDetailsButton}
                  onPress={() => {
                    setModalVisible(false);
                    // ===== NAVIGATION: MOVE TO SCREEN =====
                    router.push({ pathname: '/spot-details', params: { spotId: selectedSpot.id } });
                  }}
                >
                  <Ionicons name="star" size={18} color="#fff" />
                  <Text style={styles.reviewsDetailsButtonText}>Reviews & full details</Text>
                </TouchableOpacity>

                {/* ===== IMAGE GALLERY SYSTEM: PHOTOS IN MODAL + ADD PHOTO ===== */}
                {/* Spot images from subcollection (real-time) with uploader and like */}
                <View style={styles.modalImagesSection}>
                  <View style={styles.modalImagesSectionHeader}>
                    <Text style={styles.modalImagesTitle}>Photos</Text>
                    {isAuthenticated && (
                      <TouchableOpacity
                        style={styles.addPhotoButton}
                        onPress={async () => {
                          const currentUser = auth?.currentUser;
                          if (!currentUser || !selectedSpot?.id) return;
                          try {
                            // ===== IMAGE PICKER: SINGLE IMAGE FOR EXISTING SPOT =====
                            const result = await ImagePicker.launchImageLibraryAsync({
                              mediaTypes: ImagePicker.MediaTypeOptions.Images,
                              allowsMultipleSelection: false,
                              quality: 0.7,
                            });
                            if (!result.canceled && result.assets?.[0]?.uri) {
                              await addImageToSpot(selectedSpot.id, result.assets[0].uri);
                            }
                          } catch (e) {
                            console.error(e);
                          }
                        }}
                        disabled={addingImageToSpot}
                      >
                        {addingImageToSpot ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <>
                            <Ionicons name="add" size={18} color="#fff" />
                            <Text style={styles.addPhotoButtonText}>Add photo</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                  {spotImages.length === 0 ? (
                    <Text style={styles.modalImagesEmpty}>No photos yet. Be the first to add one!</Text>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.modalImagesContainer}
                    >
                      {spotImages.map((img) => {
                        const likedBy = Array.isArray(img.likedBy) ? img.likedBy : [];
                        const isLiked = auth?.currentUser?.uid && likedBy.includes(auth.currentUser.uid);
                        return (
                          <View key={img.id} style={styles.modalImageCard}>
                            <Image source={{ uri: img.imageUrl }} style={styles.modalImage} />
                            <Text style={styles.modalImageUploader}>By {img.uploadedByName || 'User'}</Text>
                            <View style={styles.modalImageLikesRow}>
                              <TouchableOpacity
                                style={styles.modalLikeButton}
                                onPress={() => handleLikeImage(img.id)}
                                disabled={!auth?.currentUser}
                              >
                                <Ionicons
                                  name={isLiked ? 'heart' : 'heart-outline'}
                                  size={20}
                                  color={isLiked ? '#e74c3c' : '#666'}
                                />
                                <Text style={styles.modalLikeCount}>{img.likes ?? 0}</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ===== MODAL SYSTEM: ADD SPOT (FORM + TIME PICKERS + IMAGES) ===== */}
      {/* Add Spot Modal */}
      {/* Complex modal for creating a new spot with form inputs and location selection */}
      <Modal
        animationType="slide" // Slides up from bottom
        transparent={true} // Semi-transparent background
        visible={addSpotModalVisible} // Controls visibility
        onRequestClose={() => { // Handle back button or swipe down
          setAddSpotModalVisible(false); // Close modal
          setTapOnMapMode(false); // Exit tap mode if active
        }}
      >
        {/* KeyboardAvoidingView ensures the keyboard doesn't cover input fields */}
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined} // iOS needs padding behavior
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0} // Offset adjustment
        >
          {/* Wrapper for modal content */}
          <View style={styles.modalOverlayContent}>
            {/* Main modal content container */}
            <View style={styles.modalContent}>
              {/* Close button in top-right corner */}
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => { // Close modal and reset states
                  setAddSpotModalVisible(false);
                  setTapOnMapMode(false);
                }}
              >
                {/* X icon */}
                <Ionicons name="close" size={28} color="#fff" />
              </TouchableOpacity>
              {/* Modal title */}
              <Text style={styles.modalTitle}>Add New Spot</Text>
              
              {/* Scrollable area for form inputs (handles keyboard and long content) */}
              <ScrollView 
                ref={scrollViewRef} // Ref for programmatic scrolling
                style={styles.modalScrollView}
                contentContainerStyle={styles.modalScrollContent}
                keyboardShouldPersistTaps="handled" // Allow tapping buttons while keyboard is open
                showsVerticalScrollIndicator={true} // Show scroll indicator
                bounces={false} // Disable bounce effect on iOS
              >
                {/* Spot Name input field */}
                <TextInput
                  ref={nameInputRef} // Ref for programmatic focus
                  style={styles.input}
                  placeholder="Spot Name" // Placeholder text
                  placeholderTextColor="#999" // Gray placeholder color
                  value={newSpotName} // Controlled input value
                  onChangeText={setNewSpotName} // Update state on text change
                  onFocus={() => { // When input is focused
                    setTimeout(() => {
                      // Scroll to top to ensure input is visible
                      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
                    }, 300); // Small delay to let keyboard animate
                  }}
                  returnKeyType="next" // Show "Next" button on keyboard
                  onSubmitEditing={() => descriptionInputRef.current?.focus()} // Focus description on submit
                  blurOnSubmit={false} // Don't blur when pressing "Next"
                />
                
                {/* Spot Description input field (multiline text area) */}
                <TextInput
                  ref={descriptionInputRef} // Ref for programmatic focus
                  style={[styles.input, styles.textArea]} // Combined styles for text area
                  placeholder="Description (1-2 sentences)" // Placeholder
                  placeholderTextColor="#999" // Gray placeholder
                  value={newSpotDescription} // Controlled value
                  onChangeText={setNewSpotDescription} // Update state
                  multiline // Allow multiple lines
                  numberOfLines={4} // Initial height (4 lines)
                  onFocus={() => { // When focused
                    setTimeout(() => {
                      // Scroll down to keep input visible above keyboard
                      scrollViewRef.current?.scrollTo({ y: 100, animated: true });
                    }, 300);
                  }}
                />

                {/* Category (required) */}
                <Text style={styles.categoryLabel}>Category (required)</Text>
                <View style={styles.categoryRow}>
                  {['none', 'abandoned', 'nature', 'water', 'park'].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.categoryChip, category === cat && styles.categoryChipSelected]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.categoryChipText, category === cat && styles.categoryChipTextSelected]}>
                        {cat === 'none' ? 'None' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Opening/closing hours: time picker (optional, skip → null) */}
                <Text style={styles.hoursLabel}>Opening hours (optional)</Text>
                <View style={styles.hoursRow}>
                  <TouchableOpacity
                    style={styles.timePickerButton}
                    onPress={() => setShowOpeningPicker(true)}
                  >
                    <Ionicons name="time-outline" size={18} color={ACCENT_COLOR} />
                    <Text style={styles.timePickerButtonText}>
                      {openingTimeDate
                        ? `${String(openingTimeDate.getHours()).padStart(2, '0')}:${String(openingTimeDate.getMinutes()).padStart(2, '0')}`
                        : 'Open time'}
                    </Text>
                  </TouchableOpacity>
                  <Text style={styles.hoursSeparator}>–</Text>
                  <TouchableOpacity
                    style={styles.timePickerButton}
                    onPress={() => setShowClosingPicker(true)}
                  >
                    <Ionicons name="time-outline" size={18} color={ACCENT_COLOR} />
                    <Text style={styles.timePickerButtonText}>
                      {closingTimeDate
                        ? `${String(closingTimeDate.getHours()).padStart(2, '0')}:${String(closingTimeDate.getMinutes()).padStart(2, '0')}`
                        : 'Close time'}
                    </Text>
                  </TouchableOpacity>
                </View>
                {showOpeningPicker && (
                  <DateTimePicker
                    value={openingTimeDate || new Date()}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'spinner'}
                    onChange={(e, date) => {
                      setShowOpeningPicker(Platform.OS === 'ios');
                      if (e.type === 'set' && date) setOpeningTimeDate(date);
                    }}
                  />
                )}
                {showClosingPicker && (
                  <DateTimePicker
                    value={closingTimeDate || new Date()}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'spinner'}
                    onChange={(e, date) => {
                      setShowClosingPicker(Platform.OS === 'ios');
                      if (e.type === 'set' && date) setClosingTimeDate(date);
                    }}
                  />
                )}
                <Text style={styles.hoursHint}>Tap to set. Skip to leave no hours.</Text>

                {/* Image selection buttons */}
                <View style={styles.imageButtonsContainer}>
                  <TouchableOpacity
                    style={[styles.imageButton, styles.imageButtonGallery]}
                    onPress={handlePickImagesFromGallery}
                  >
                    <Ionicons name="images" size={18} color="#fff" />
                    <Text style={styles.imageButtonText}>Add from Gallery</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.imageButton, styles.imageButtonCamera]}
                    onPress={handleTakePhoto}
                  >
                    <Ionicons name="camera" size={18} color="#fff" />
                    <Text style={styles.imageButtonText}>Take Photo</Text>
                  </TouchableOpacity>
                </View>

                {/* Selected images preview */}
                {newSpotImages.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.imagesPreviewScroll}
                    contentContainerStyle={styles.imagesPreviewContainer}
                  >
                    {newSpotImages.map((uri, index) => (
                      <View key={`${uri}-${index}`} style={styles.imagePreviewWrapper}>
                        <Image source={{ uri }} style={styles.imagePreview} />
                      </View>
                    ))}
                  </ScrollView>
                )}

                {/* Location selection buttons container */}
                <View style={styles.locationButtonsContainer}>
                  {/* "Use Current Location" button */}
                  <TouchableOpacity
                    style={[styles.locationButton, styles.locationButtonHalf]} // Half width
                    onPress={handleUseCurrentLocation} // Get GPS location
                  >
                    {/* GPS/locate icon */}
                    <Ionicons name="locate" size={18} color="#fff" />
                    {/* Button text */}
                    <Text style={styles.locationButtonText}>Use Current Location</Text>
                  </TouchableOpacity>
                  
                  {/* "Tap on Map" button */}
                  <TouchableOpacity
                    style={[styles.locationButton, styles.tapOnMapButton]} // Half width, different color
                    onPress={handleTapOnMap} // Enable tap on map mode
                  >
                    {/* Map icon */}
                    <Ionicons name="map" size={18} color="#fff" />
                    {/* Button text */}
                    <Text style={styles.locationButtonText}>Tap on Map</Text>
                  </TouchableOpacity>
                </View>

                {/* Display selected location address (only shown when location is selected) */}
                {selectedLocation && (
                  <View style={styles.addressContainer}>
                    {/* Location pin icon */}
                    <Ionicons name="location" size={16} color={ACCENT_COLOR} />
                    {/* Address text or loading indicator */}
                    <Text style={styles.addressText}>
                      {loadingAddress ? 'Loading address...' : (selectedLocationAddress || `${selectedLocation.latitude.toFixed(4)}, ${selectedLocation.longitude.toFixed(4)}`)}
                    </Text>
                  </View>
                )}
                {/* Hint text to guide the user */}
                <Text style={styles.hintText}>
                  {selectedLocation 
                    ? 'Location selected! You can drag the marker or tap elsewhere to change it.' 
                    : 'Use "Tap on Map" button to select location on map, or use current location'}
                </Text>

                {/* Save button (disabled until location is selected) */}
                <TouchableOpacity
                  style={[styles.saveButton, !selectedLocation && styles.saveButtonDisabled]} // Gray when disabled
                  onPress={handleSaveSpot} // Save the new spot
                  disabled={!selectedLocation} // Disable if no location selected
                >
                  {/* Button text */}
                  <Text style={styles.saveButtonText}>Save Spot</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* End of main container */}
    </View>
  );
}
// End of MapScreen component

// StyleSheet for all component styles
// Using StyleSheet.create optimizes performance vs inline styles
const styles = StyleSheet.create({
  // Main container - fills the entire screen
  container: {
    flex: 1, // Take up all available space
  },
  
  // WebView map container - fills the screen
  map: {
    flex: 1, // Fill all available space
  },
  
  // Placeholder shown while map HTML is being generated
  mapPlaceholder: {
    flex: 1, // Fill screen
    justifyContent: 'center', // Center vertically
    alignItems: 'center', // Center horizontally
    backgroundColor: '#f0f0f0', // Light gray background
  },
  
  // Loading screen shown while fetching location
  loadingContainer: {
    flex: 1, // Fill screen
    justifyContent: 'center', // Center vertically
    alignItems: 'center', // Center horizontally
    backgroundColor: PRIMARY_COLOR, // Dark purple background
  },
  
  // Loading text below spinner
  loadingText: {
    color: '#fff', // White text
    marginTop: 10, // Space above text
    fontSize: 16, // Medium font size
  },
  
  // Floating "Add" button in bottom right
  addButton: {
    position: 'absolute', // Float over map
    bottom: 30, // Distance from bottom
    right: 20, // Distance from right edge
    width: 60, // Button width
    height: 60, // Button height
    borderRadius: 30, // Make it circular (half of width/height)
    backgroundColor: PRIMARY_COLOR, // Dark purple
    justifyContent: 'center', // Center icon vertically
    alignItems: 'center', // Center icon horizontally
    elevation: 5, // Android shadow
    shadowColor: '#000', // iOS shadow color
    shadowOffset: { width: 0, height: 2 }, // iOS shadow offset
    shadowOpacity: 0.25, // iOS shadow opacity
    shadowRadius: 3.84, // iOS shadow blur
  },
  
  // Floating "List" button in bottom left
  listButton: {
    position: 'absolute', // Float over map
    bottom: 30, // Distance from bottom
    left: 20, // Distance from left edge
    width: 50, // Button width (smaller than add button)
    height: 50, // Button height
    borderRadius: 25, // Make it circular
    backgroundColor: SECONDARY_COLOR, // Medium purple
    justifyContent: 'center', // Center icon vertically
    alignItems: 'center', // Center icon horizontally
    elevation: 5, // Android shadow
    shadowColor: '#000', // iOS shadow color
    shadowOffset: { width: 0, height: 2 }, // iOS shadow offset
    shadowOpacity: 0.25, // iOS shadow opacity
    shadowRadius: 3.84, // iOS shadow blur
  },
  // Modal overlay - dark semi-transparent background behind modals
  modalOverlay: {
    flex: 1, // Fill screen
    backgroundColor: 'rgba(0, 0, 0, 0.5)', // Semi-transparent black (50% opacity)
    justifyContent: 'flex-end', // Align content to bottom (modal slides up)
  },
  
  // Wrapper for modal content
  modalOverlayContent: {
    width: '100%', // Full width
  },
  
  // Main modal content container (the white rounded box)
  modalContent: {
    backgroundColor: '#fff', // White background
    borderTopLeftRadius: 20, // Rounded top-left corner
    borderTopRightRadius: 20, // Rounded top-right corner
    padding: 20, // Inner spacing
    paddingTop: 40, // Extra top padding for close button
    paddingBottom: 20, // Bottom padding
    maxHeight: '85%', // Max 85% of screen height
    width: '100%', // Full width
  },
  
  // ScrollView inside modal for scrollable content
  modalScrollView: {
    maxHeight: '100%', // Don't exceed container height
  },
  
  // Content container inside ScrollView
  modalScrollContent: {
    paddingBottom: 20, // Extra padding at bottom for last item
  },
  
  // Close button (X) in top-right of modals
  closeButton: {
    position: 'absolute', // Float in top-right
    top: 10, // Distance from top
    right: 10, // Distance from right
    width: 40, // Button width
    height: 40, // Button height
    borderRadius: 20, // Make it circular
    backgroundColor: PRIMARY_COLOR, // Dark purple
    justifyContent: 'center', // Center icon vertically
    alignItems: 'center', // Center icon horizontally
    zIndex: 1, // Ensure it's above other content
  },
  
  // Modal title text
  modalTitle: {
    fontSize: 24, // Large font
    fontWeight: 'bold', // Bold text
    color: PRIMARY_COLOR, // Dark purple
    marginBottom: 10, // Space below title
  },
  
  // Spot description text in detail modal
  modalDescription: {
    fontSize: 16, // Medium font
    color: '#333', // Dark gray
    marginBottom: 10, // Space below
    lineHeight: 22, // Space between lines for readability
  },
  
  // "Posted by" user text
  modalUser: {
    fontSize: 14, // Small font
    color: '#666', // Medium gray
    fontStyle: 'italic', // Italic style
  },

  reviewsDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ACCENT_COLOR,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 12,
    marginBottom: 8,
    gap: 8,
  },

  reviewsDetailsButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },

  // Images section in spot detail modal
  modalImagesSection: {
    marginTop: 16,
  },

  modalImagesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: PRIMARY_COLOR,
    marginBottom: 8,
  },

  modalImagesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  modalImagesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  addPhotoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ACCENT_COLOR,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },

  addPhotoButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },

  modalImagesEmpty: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    marginBottom: 8,
  },

  modalImageCard: {
    marginRight: 14,
    alignItems: 'center',
  },

  modalImage: {
    width: 120,
    height: 120,
    borderRadius: 12,
    backgroundColor: '#eee',
  },

  modalImageUploader: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },

  modalImageLikesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },

  modalLikeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  modalLikeCount: {
    fontSize: 12,
    color: '#666',
  },

  // Text input field styling (used for name and description)
  input: {
    borderWidth: 1, // 1px border
    borderColor: '#ddd', // Light gray border
    borderRadius: 10, // Rounded corners
    padding: 15, // Inner padding for text
    marginBottom: 15, // Space below input
    fontSize: 16, // Medium font size
    backgroundColor: '#f9f9f9', // Very light gray background
  },
  
  // Additional styling for multiline text area (description field)
  textArea: {
    height: 100, // Fixed height for text area
    textAlignVertical: 'top', // Align text to top (Android)
  },

  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: PRIMARY_COLOR,
    marginBottom: 8,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#eee',
  },
  categoryChipSelected: {
    backgroundColor: ACCENT_COLOR,
  },
  categoryChipText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  categoryChipTextSelected: {
    color: '#fff',
  },
  hoursLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: PRIMARY_COLOR,
    marginBottom: 8,
  },
  hoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  timePickerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#f9f9f9',
  },
  timePickerButtonText: {
    fontSize: 15,
    color: '#333',
  },
  hoursSeparator: {
    marginHorizontal: 10,
    color: '#666',
    fontSize: 16,
  },
  hoursHint: {
    fontSize: 12,
    color: '#666',
    marginBottom: 12,
  },

  // Container for image selection buttons
  imageButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  // Base style for image buttons
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    padding: 10,
    borderRadius: 10,
    marginHorizontal: 4,
  },

  // Gallery button style
  imageButtonGallery: {
    backgroundColor: SECONDARY_COLOR,
  },

  // Camera button style
  imageButtonCamera: {
    backgroundColor: ACCENT_COLOR,
  },

  // Text inside image buttons
  imageButtonText: {
    color: '#fff',
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
  },

  // Horizontal scroll for selected image previews
  imagesPreviewScroll: {
    marginBottom: 12,
  },

  imagesPreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  imagePreviewWrapper: {
    marginRight: 8,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ddd',
  },

  imagePreview: {
    width: 80,
    height: 80,
  },
  
  // Container for the two location buttons (horizontal layout)
  locationButtonsContainer: {
    flexDirection: 'row', // Arrange buttons side by side
    marginBottom: 10, // Space below buttons
  },
  
  // Base style for location buttons
  locationButton: {
    flexDirection: 'row', // Icon and text side by side
    alignItems: 'center', // Center items vertically
    justifyContent: 'center', // Center items horizontally
    backgroundColor: ACCENT_COLOR, // Light purple background
    padding: 12, // Inner padding
    borderRadius: 10, // Rounded corners
    flex: 1, // Take equal space
  },
  
  // Style for the "Use Current Location" button (left button)
  locationButtonHalf: {
    flex: 1, // Take up half the width
    marginRight: 10, // Space between buttons
  },
  
  // Style for the "Tap on Map" button (right button)
  tapOnMapButton: {
    backgroundColor: SECONDARY_COLOR, // Medium purple (different from left button)
  },
  
  // Text inside location buttons
  locationButtonText: {
    color: '#fff', // White text
    marginLeft: 6, // Space between icon and text
    fontSize: 14, // Small font
    fontWeight: '600', // Semi-bold
  },
  
  // Container showing selected address
  addressContainer: {
    flexDirection: 'row', // Icon and text side by side
    alignItems: 'center', // Center vertically
    backgroundColor: '#f0f0f0', // Light gray background
    padding: 12, // Inner padding
    borderRadius: 8, // Rounded corners
    marginBottom: 10, // Space below
  },
  
  // Address text
  addressText: {
    fontSize: 14, // Small font
    color: '#333', // Dark gray
    marginLeft: 8, // Space after icon
    flex: 1, // Take remaining space (allows text wrapping)
  },
  
  // Hint/instruction text
  hintText: {
    fontSize: 12, // Small font
    color: '#666', // Medium gray
    textAlign: 'center', // Center aligned
    marginBottom: 15, // Space below
  },
  
  // Address container in spot detail modal
  modalAddressContainer: {
    flexDirection: 'row', // Icon and text side by side
    alignItems: 'center', // Center vertically
    marginBottom: 10, // Space below
    paddingVertical: 8, // Vertical padding
  },
  
  // Address text in modal
  modalAddressText: {
    fontSize: 14, // Small font
    color: '#666', // Medium gray
    marginLeft: 8, // Space after icon
    flex: 1, // Take remaining space
  },
  // "Save Spot" button
  saveButton: {
    backgroundColor: PRIMARY_COLOR, // Dark purple background
    padding: 15, // Inner padding
    borderRadius: 10, // Rounded corners
    alignItems: 'center', // Center text horizontally
  },
  
  // Disabled state for save button (when no location selected)
  saveButtonDisabled: {
    backgroundColor: '#ccc', // Gray background when disabled
  },
  
  // Text inside save button
  saveButtonText: {
    color: '#fff', // White text
    fontSize: 18, // Large font
    fontWeight: 'bold', // Bold text
  },
  
  // Guest mode banner at top of screen
  guestBanner: {
    position: 'absolute', // Float over map
    top: 60, // Distance from top (below status bar)
    left: 20, // Distance from left
    right: 20, // Distance from right
    backgroundColor: SECONDARY_COLOR, // Medium purple
    flexDirection: 'row', // Icon and text side by side
    alignItems: 'center', // Center items vertically
    padding: 12, // Inner padding
    borderRadius: 10, // Rounded corners
    elevation: 5, // Android shadow
    shadowColor: '#000', // iOS shadow color
    shadowOffset: { width: 0, height: 2 }, // iOS shadow offset
    shadowOpacity: 0.25, // iOS shadow opacity
    shadowRadius: 3.84, // iOS shadow blur
  },
  
  // Text in guest banner
  guestBannerText: {
    color: '#fff', // White text
    fontSize: 14, // Small font
    marginLeft: 8, // Space after icon
    flex: 1, // Take remaining space
  },
  
  // "Sign In" link in guest banner
  guestBannerLink: {
    color: ACCENT_COLOR, // Light purple
    fontSize: 14, // Small font
    fontWeight: '600', // Semi-bold
    textDecorationLine: 'underline', // Underline text
  },
  
  // Top controls: filter chips + search bar
  topControlsContainer: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    zIndex: 10,
  },
  filterScroll: {
    marginBottom: 10,
    maxHeight: 44,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: 'rgba(75, 0, 130, 0.85)',
  },
  filterChipSelected: {
    backgroundColor: ACCENT_COLOR,
  },
  filterChipText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '600',
  },
  filterChipTextSelected: {
    color: '#fff',
  },
  searchBar: {
    flexDirection: 'row', // Icon, input, and clear button side by side
    alignItems: 'center', // Center items vertically
    backgroundColor: PRIMARY_COLOR, // Dark purple background
    paddingHorizontal: 15, // Inner horizontal padding
    paddingVertical: 12, // Inner vertical padding
    borderRadius: 15, // Rounded corners
    elevation: 8, // Android shadow
    shadowColor: '#000', // iOS shadow color
    shadowOffset: { width: 0, height: 4 }, // iOS shadow offset
    shadowOpacity: 0.3, // iOS shadow opacity
    shadowRadius: 5, // iOS shadow blur
    borderWidth: 2, // Border width
    borderColor: ACCENT_COLOR, // Purple border
  },
  
  // Search icon inside search bar
  searchIcon: {
    marginRight: 10, // Space after icon
  },
  
  // Search input text field
  searchInput: {
    flex: 1, // Take remaining space
    fontSize: 16, // Medium font size
    color: '#fff', // White text
    padding: 0, // No padding
  },
  
  // Clear search button
  clearSearchButton: {
    marginLeft: 10, // Space before button
    padding: 4, // Small padding for touch area
  },
  
  // Search results container (modal overlay)
  searchResultsContainer: {
    position: 'absolute',
    top: 175, // Below filter row + search bar
    left: 20, // Distance from left
    right: 20, // Distance from right
    maxHeight: 400, // Maximum height
    backgroundColor: PRIMARY_COLOR, // Dark purple background
    borderRadius: 15, // Rounded corners
    elevation: 10, // Android shadow
    shadowColor: '#000', // iOS shadow color
    shadowOffset: { width: 0, height: 4 }, // iOS shadow offset
    shadowOpacity: 0.4, // iOS shadow opacity
    shadowRadius: 8, // iOS shadow blur
    zIndex: 11, // Above search bar
    borderWidth: 2, // Border width
    borderColor: ACCENT_COLOR, // Purple border
    overflow: 'hidden', // Clip content to rounded corners
  },
  
  // Search results header
  searchResultsHeader: {
    flexDirection: 'row', // Title and close button side by side
    justifyContent: 'space-between', // Space between elements
    alignItems: 'center', // Center vertically
    padding: 15, // Inner padding
    borderBottomWidth: 1, // Bottom border
    borderBottomColor: SECONDARY_COLOR, // Medium purple border
  },
  
  // Search results title text
  searchResultsTitle: {
    fontSize: 16, // Medium font
    fontWeight: 'bold', // Bold text
    color: '#fff', // White text
  },
  
  // Search results list scrollable container
  searchResultsList: {
    maxHeight: 350, // Maximum scrollable height
  },
  
  // Individual search result item
  searchResultItem: {
    flexDirection: 'row', // Icon, content, and arrow side by side
    alignItems: 'center', // Center vertically
    padding: 15, // Inner padding
    borderBottomWidth: 1, // Bottom border
    borderBottomColor: SECONDARY_COLOR, // Medium purple border
  },
  
  // Search result content container
  searchResultContent: {
    flex: 1, // Take remaining space
    marginLeft: 12, // Space after icon
    marginRight: 8, // Space before arrow
  },
  
  // Search result title text
  searchResultTitle: {
    fontSize: 16, // Medium font
    fontWeight: '600', // Semi-bold
    color: '#fff', // White text
    marginBottom: 4, // Space below title
  },
  
  // Search result address text
  searchResultAddress: {
    fontSize: 13, // Small font
    color: '#ccc', // Light gray text
    marginTop: 2, // Space above address
  },
  
  // Search result user row
  searchResultUserRow: {
    flexDirection: 'row', // Icon and text side by side
    alignItems: 'center', // Center vertically
    marginTop: 4, // Space above user row
  },
  
  // Search result user text
  searchResultUser: {
    fontSize: 12, // Small font
    color: '#ccc', // Light gray text
    marginLeft: 4, // Space after icon
    fontStyle: 'italic', // Italic style
  },
  
  // Empty search results container
  emptySearchResults: {
    padding: 40, // Inner padding
    alignItems: 'center', // Center horizontally
    justifyContent: 'center', // Center vertically
  },
  
  // Empty search results text
  emptySearchText: {
    fontSize: 16, // Medium font
    color: '#fff', // White text
    marginTop: 15, // Space above text
    fontWeight: '600', // Semi-bold
  },
  
  // Empty search results subtext
  emptySearchSubtext: {
    fontSize: 14, // Small font
    color: '#ccc', // Light gray text
    marginTop: 5, // Space above subtext
  },
  
  // "Tap on map" mode banner at top of screen
  tapOnMapBanner: {
    position: 'absolute', // Float over map
    top: 60, // Distance from top (below status bar)
    left: 20, // Distance from left
    right: 20, // Distance from right
    backgroundColor: ACCENT_COLOR, // Light purple (different from guest banner)
    flexDirection: 'row', // Icon, text, and close button side by side
    alignItems: 'center', // Center items vertically
    padding: 12, // Inner padding
    borderRadius: 10, // Rounded corners
    elevation: 5, // Android shadow
    shadowColor: '#000', // iOS shadow color
    shadowOffset: { width: 0, height: 2 }, // iOS shadow offset
    shadowOpacity: 0.25, // iOS shadow opacity
    shadowRadius: 3.84, // iOS shadow blur
    zIndex: 10, // Ensure it's above other elements
  },
  
  // Text in tap on map banner
  tapOnMapBannerText: {
    color: '#fff', // White text
    fontSize: 14, // Small font
    marginLeft: 8, // Space after icon
    flex: 1, // Take remaining space
    fontWeight: '600', // Semi-bold
  },
  
  // Spot info container (currently unused, but defined for future use)
  spotInfo: {
    position: 'absolute', // Float over map
    top: 50, // Distance from top
    left: 20, // Distance from left
    right: 20, // Distance from right
    backgroundColor: '#fff', // White background
    borderRadius: 10, // Rounded corners
    padding: 15, // Inner padding
    elevation: 5, // Android shadow
    shadowColor: '#000', // iOS shadow color
    shadowOffset: { width: 0, height: 2 }, // iOS shadow offset
    shadowOpacity: 0.25, // iOS shadow opacity
    shadowRadius: 3.84, // iOS shadow blur
  },
  
  // Spot info title text (currently unused)
  spotInfoTitle: {
    fontSize: 18, // Medium-large font
    fontWeight: 'bold', // Bold text
    color: PRIMARY_COLOR, // Dark purple
    marginBottom: 8, // Space below
  },
  
  // "View Details" button (currently unused)
  viewDetailsButton: {
    backgroundColor: ACCENT_COLOR, // Light purple
    padding: 10, // Inner padding
    borderRadius: 8, // Rounded corners
    alignItems: 'center', // Center text horizontally
  },
  
  // Text inside view details button (currently unused)
  viewDetailsText: {
    color: '#fff', // White text
    fontWeight: '600', // Semi-bold
  },
}); // End of StyleSheet

// End of file - this component handles the main map screen with interactive Google Maps,
// spot markers, and the ability to add new spots with location selection

