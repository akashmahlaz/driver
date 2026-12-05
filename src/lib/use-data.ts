import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { ApiError } from './api';
import { authClient } from './auth-client';

/**
 * Load-on-mount with pull-to-refresh and refresh when the app comes back to
 * the foreground (a driver returns from maps and sees the current state).
 * A 401 signs the driver out so they land on the sign-in screen.
 */
export function useData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await authClient.signOut().catch(() => undefined);
        return;
      }
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh(true);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh(true);
    });
    return () => sub.remove();
  }, [refresh]);

  return { data, error, refreshing, refresh: () => refresh(false), reload: () => refresh(true) };
}
