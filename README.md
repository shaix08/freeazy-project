# HangOut Map

A React Native app for discovering and sharing cool local hangout spots through an interactive map interface.

## Features

- 🗺️ Interactive map with real-time location tracking
- 📍 Add new hangout spots with custom locations
- 📋 List view of all spots sorted by distance
- 🔥 Real-time updates using Firebase Firestore
- 👤 Anonymous authentication
- 🎨 Beautiful dark purple theme

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- iOS Simulator or physical iPhone
- Firebase account (for backend)

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Firebase Configuration

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project (or use existing)
3. Enable **Firestore Database** (start in test mode for MVP)
4. Enable **Anonymous Authentication**:
   - Go to Authentication > Sign-in method
   - Enable "Anonymous" provider
5. Get your Firebase config:
   - Go to Project Settings > General
   - Scroll down to "Your apps"
   - Click on the web app icon (</>) or add a web app
   - Copy the config object

6. Update `firebase.config.js` with your Firebase credentials:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 3. Firestore Security Rules (for MVP)

In Firebase Console > Firestore Database > Rules, use:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /spots/{document=**} {
      allow read: if true;
      allow write: if request.auth != null;
    }
  }
}
```

### 4. Create Assets (Optional)

Create placeholder images in the `assets` folder:
- `icon.png` (1024x1024)
- `splash.png` (1242x2436)
- `adaptive-icon.png` (1024x1024)
- `favicon.png` (48x48)

Or the app will use default Expo assets.

### 5. Run the App

```bash
# Start Expo
npm start

# Or run directly on iOS
npm run ios
```

## Project Structure

```
hangout-map/
├── app/
│   ├── _layout.js      # Root layout with navigation
│   ├── index.js        # Main map screen
│   └── spot-list.js    # List view of spots
├── assets/             # Images and icons
├── firebase.config.js  # Firebase configuration
├── app.json           # Expo configuration
├── package.json       # Dependencies
└── README.md         # This file
```

## Tech Stack

- **React Native** 0.76.5
- **Expo SDK** 54
- **React Native Maps** - For map functionality
- **Firebase** - Backend (Firestore + Auth)
- **Expo Location** - GPS location services
- **Expo Router** - Navigation

## Color Scheme

- Primary: `#2D1B4E` (Dark Purple)
- Secondary: `#4A2C7A` (Medium Purple)
- Accent: `#6B46C1` (Light Purple)

## Troubleshooting

### Location Permission Issues
- Make sure location permissions are granted in iOS Settings
- Check `app.json` has proper location permissions configured

### Firebase Connection Issues
- Verify Firebase config is correct
- Check Firestore is enabled
- Ensure Anonymous Auth is enabled

### Map Not Showing
- Verify Google Maps API key (if required for Android)
- Check internet connection
- Ensure location services are enabled

## Next Steps (Stretch Features)

- [ ] Spot categories (café, viewpoint, park, etc.)
- [ ] Upvotes/likes system
- [ ] Comments on spots
- [ ] User profiles
- [ ] Photo uploads
- [ ] Dark mode toggle
- [ ] Route directions to spots

## License

MIT

