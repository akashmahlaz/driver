import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';
import { expoClient } from '@better-auth/expo/client';
import * as SecureStore from 'expo-secure-store';

import { API_URL, APP_SCHEME } from './config';

/**
 * Better Auth for the driver app. The session cookie is kept in the device's
 * secure store (Keychain / Keystore) by the Expo plugin, and sent with every
 * request — including from the background location task.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: APP_SCHEME,
      storagePrefix: APP_SCHEME,
      storage: SecureStore,
    }),
    emailOTPClient(),
  ],
});
