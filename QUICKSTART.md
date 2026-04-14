# 🚀 Quick Start - HangOut Map

## Before You Run

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Firebase** (5 minutes):
   - Follow `SETUP.md` for detailed instructions
   - Or quick version:
     1. Create Firebase project at https://console.firebase.google.com
     2. Enable Firestore Database (test mode)
     3. Enable Anonymous Authentication
     4. Copy your Firebase config to `firebase.config.js`

3. **Run the app:**
   ```bash
   npm start
   ```
   Then press `i` for iOS simulator, or scan QR code with Expo Go on your iPhone.

## ✅ Pre-Flight Checklist

- [ ] `npm install` completed successfully
- [ ] Firebase project created
- [ ] Firestore enabled
- [ ] Anonymous Auth enabled  
- [ ] `firebase.config.js` updated with your credentials
- [ ] Firestore security rules published (see SETUP.md)

## 🎯 Expected Behavior

When you run the app:
1. ✅ App loads without errors
2. ✅ Requests location permission
3. ✅ Shows map centered on your location
4. ✅ Displays any existing spots as purple pins
5. ✅ "+" button allows adding new spots
6. ✅ List button shows all spots sorted by distance

## 🆘 If Something Goes Wrong

**"Firebase is not configured"**
→ Update `firebase.config.js` with your Firebase credentials

**"Location permission denied"**
→ Go to iPhone Settings > Privacy > Location Services > Enable for Expo Go

**"Failed to initialize app"**
→ Check Firebase Anonymous Auth is enabled in Firebase Console

**Map not showing**
→ Check internet connection (maps need internet)

**App crashes on startup**
→ Check console for errors, verify all dependencies installed

## 📱 Testing on iPhone

1. Install **Expo Go** from App Store
2. Make sure iPhone and computer on same WiFi
3. Run `npm start`
4. Scan QR code with iPhone camera
5. Open in Expo Go

## 🎨 Color Scheme

- Primary: `#2D1B4E` (Dark Purple) ✅
- Secondary: `#4A2C7A` (Medium Purple) ✅
- Accent: `#6B46C1` (Light Purple) ✅

---

**You're all set! The app is ready to launch on your iPhone! 🎉**

