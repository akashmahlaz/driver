import Constants from 'expo-constants';

/**
 * Where the Muvx web app (and its API) lives. Set EXPO_PUBLIC_API_URL in
 * apps/.env for local work — a phone can't reach "localhost" on your Mac, so
 * use the Mac's LAN address, e.g. http://192.168.1.20:3000.
 */
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ||
  'https://app.muvxtms.com'
).replace(/\/$/, '');

/** Must match "scheme" in app.json and the trusted origin on the server. */
export const APP_SCHEME = 'muvxdriver';
