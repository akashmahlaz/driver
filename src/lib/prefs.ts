import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';

/**
 * Small device flags that decide which screen a driver lands on:
 * - onboarded: saw the intro slides once on this phone
 * - primed: went through the permission screen after signing in
 */
type Prefs = { onboarded: boolean; primed: boolean };
const KEYS: Record<keyof Prefs, string> = { onboarded: 'muvx.onboarded', primed: 'muvx.primed' };

let state: Prefs | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function loadPrefs(): Promise<Prefs> {
  if (state) return state;
  const [o, p] = await Promise.all([
    SecureStore.getItemAsync(KEYS.onboarded).catch(() => null),
    SecureStore.getItemAsync(KEYS.primed).catch(() => null),
  ]);
  state = { onboarded: o === '1', primed: p === '1' };
  emit();
  return state;
}

export async function setPref(key: keyof Prefs, value: boolean) {
  state = { ...(state ?? { onboarded: false, primed: false }), [key]: value };
  emit();
  if (value) await SecureStore.setItemAsync(KEYS[key], '1').catch(() => undefined);
  else await SecureStore.deleteItemAsync(KEYS[key]).catch(() => undefined);
}

export function usePrefs(): Prefs | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
