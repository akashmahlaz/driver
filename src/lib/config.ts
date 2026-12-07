import Constants from 'expo-constants';

/**
 * Where the Muvx server lives. Override with EXPO_PUBLIC_API_URL for local dev
 * (for example http://192.168.1.40:3000 on a phone) or extra.apiUrl in app.json.
 */
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ||
  'https://muvxtms.com'
).replace(/\/$/, '');

/** Web OAuth Client ID (matches backend GOOGLE_CLIENT_ID) for native Google Sign-In idToken exchange. */
export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  (Constants.expoConfig?.extra?.googleWebClientId as string | undefined) ||
  '313703645182-h1iufm6l9o1r7c17tc7pn0vemji9t7ek.apps.googleusercontent.com';

/** Android OAuth Client ID registered in Google Cloud Console for com.muvxtms.driver. */
export const GOOGLE_ANDROID_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ||
  (Constants.expoConfig?.extra?.googleAndroidClientId as string | undefined) ||
  '313703645182-m52a5n4vn7scph6t8p8eps890rcl92qv.apps.googleusercontent.com';

/** Must match "scheme" in app.json and the trusted origin on the server. */
export const APP_SCHEME = 'muvxdriver';
