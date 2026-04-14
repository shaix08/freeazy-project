# How to Set Up Your Own Google Maps API Key

This guide will help you get your own Google Maps API key so you can use your own map instead of the default one.

## Step 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Sign in with your Google account
3. Click on the project dropdown at the top
4. Click **"New Project"**
5. Enter a project name (e.g., "HangOut Map")
6. Click **"Create"**

## Step 2: Enable Google Maps JavaScript API

1. In your Google Cloud project, go to **"APIs & Services"** > **"Library"**
2. Search for **"Maps JavaScript API"**
3. Click on it and click **"Enable"**
4. Wait for it to enable (may take a minute)

## Step 3: Enable Geocoding API (for addresses)

1. Still in **"APIs & Services"** > **"Library"**
2. Search for **"Geocoding API"**
3. Click on it and click **"Enable"**
4. This is needed for reverse geocoding (getting addresses from coordinates)

## Step 4: Create API Key

1. Go to **"APIs & Services"** > **"Credentials"**
2. Click **"+ CREATE CREDENTIALS"** at the top
3. Select **"API key"**
4. Your API key will be created and displayed
5. **Copy this key** - you'll need it in the next step

## Step 5: Restrict Your API Key (Recommended for Security)

1. Click on your newly created API key to edit it
2. Under **"API restrictions"**, select **"Restrict key"**
3. Check the boxes for:
   - ✅ **Maps JavaScript API**
   - ✅ **Geocoding API**
4. Under **"Application restrictions"**, you can optionally:
   - Select **"HTTP referrers"** for web apps
   - Add your domain (e.g., `localhost:*` for development)
5. Click **"Save"**

## Step 6: Update Your App

1. Open `app/index.js` in your project
2. Find this line (around line 134):
   ```javascript
   <script src="https://maps.googleapis.com/maps/api/js?key=AIzaSyCppJ8dO0dxqQ3jnW-lW3NgCGnEJWl-xa0"></script>
   ```
3. Replace `AIzaSyCppJ8dO0dxqQ3jnW-lW3NgCGnEJWl-xa0` with your own API key:
   ```javascript
   <script src="https://maps.googleapis.com/maps/api/js?key=YOUR_API_KEY_HERE"></script>
   ```

## Step 7: Set Up Billing (Required for Production)

⚠️ **Important**: Google Maps requires a billing account, but they provide $200 in free credits per month, which is usually enough for most apps.

1. Go to **"Billing"** in Google Cloud Console
2. Click **"Link a billing account"**
3. Follow the prompts to add a payment method
4. Don't worry - you won't be charged unless you exceed the free tier

## Free Tier Limits

- **$200 free credit per month**
- This typically covers:
  - ~28,000 map loads
  - ~40,000 geocoding requests
  - For most small to medium apps, this is plenty!

## Security Best Practices

1. **Always restrict your API key** (Step 5 above)
2. **Never commit your API key to public repositories**
3. **Use environment variables** for production apps
4. **Monitor your usage** in Google Cloud Console

## Troubleshooting

**"This API key is not authorized"**
- Make sure you enabled both Maps JavaScript API and Geocoding API
- Check that your API key restrictions allow the APIs

**"Billing required"**
- You need to set up billing even for the free tier
- Google requires a payment method but won't charge you unless you exceed free limits

**Map not loading**
- Check your internet connection
- Verify the API key is correct
- Check browser console for errors

## Alternative: Use Environment Variables (Advanced)

For better security, you can use environment variables:

1. Create a `.env` file in your project root:
   ```
   GOOGLE_MAPS_API_KEY=your_api_key_here
   ```
2. Install `react-native-dotenv` or use Expo's built-in environment variables
3. Update the code to use the environment variable

---

That's it! Your app will now use your own Google Maps API key. 🗺️

