# Quick Setup Guide for HangOut Map

## ⚡ Quick Start (5 minutes)

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Set Up Firebase (Required)

1. **Create Firebase Project**
   - Go to https://console.firebase.google.com/
   - Click "Add project"
   - Name it "HangOut Map" (or any name)
   - Disable Google Analytics (optional for MVP)
   - Click "Create project"

2. **Enable Firestore**
   - In Firebase Console, click "Firestore Database" in left menu
   - Click "Create database"
   - Start in **test mode** (for MVP)
   - Choose a location (closest to you)
   - Click "Enable"

3. **Enable Anonymous Authentication**
   - Click "Authentication" in left menu
   - Click "Get started"
   - Go to "Sign-in method" tab
   - Click "Anonymous"
   - Toggle "Enable"
   - Click "Save"

4. **Get Your Firebase Config**
   - Click the gear icon ⚙️ next to "Project Overview"
   - Select "Project settings"
   - Scroll down to "Your apps"
   - Click the web icon `</>` (or "Add app" > Web)
   - Register app with nickname "HangOut Map Web"
   - Copy the `firebaseConfig` object

5. **Update firebase.config.js**
   - Open `firebase.config.js` in your project
   - Replace the placeholder values with your actual Firebase config:
   ```javascript
   const firebaseConfig = {
     apiKey: "AIza...", // Your actual API key
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project-id",
     storageBucket: "your-project.appspot.com",
     messagingSenderId: "123456789",
     appId: "1:123456789:web:abcdef"
   };
   ```

6. **Set Firestore Security Rules** (Important!)
   - In Firebase Console, go to Firestore Database > Rules
   - Replace with:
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
   - Click "Publish"

### Step 3: Run the App

```bash
# Start Expo
npm start

# Then press 'i' for iOS simulator
# Or scan QR code with Expo Go app on your iPhone
```

## 📱 Running on Physical iPhone

1. Install **Expo Go** app from App Store
2. Make sure your iPhone and computer are on the same WiFi
3. Run `npm start`
4. Scan the QR code with your iPhone camera
5. Open in Expo Go app

## ✅ Verification Checklist

- [ ] Firebase project created
- [ ] Firestore enabled
- [ ] Anonymous auth enabled
- [ ] Firebase config updated in `firebase.config.js`
- [ ] Firestore security rules published
- [ ] Dependencies installed (`npm install`)
- [ ] App runs without errors

## 🐛 Common Issues

**"Firebase is not configured" error**
- Make sure you updated `firebase.config.js` with your actual Firebase credentials
- Check that all fields are filled (no "YOUR_API_KEY" placeholders)

**Location permission denied**
- Go to iPhone Settings > Privacy & Security > Location Services
- Enable location for Expo Go (or your app)

**Map not showing**
- Check internet connection
- For iOS, maps should work out of the box
- If issues persist, you may need a Google Maps API key (usually not needed for iOS)

**"Failed to initialize app"**
- Check Firebase Anonymous Auth is enabled
- Verify Firestore is enabled
- Check your internet connection

## 🎉 You're Ready!

Once Firebase is configured, the app will:
- ✅ Sign you in anonymously
- ✅ Show your location on the map
- ✅ Display all hangout spots
- ✅ Let you add new spots
- ✅ Update in real-time

Enjoy exploring and sharing cool spots! 🗺️

