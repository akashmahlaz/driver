import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';

/**
 * Small device flags that decide which screen a driver lands on:
 * - onboarded: saw the intro slides once on this phone
 * - primed: went through the permission screen after signing in
 * - pendingOtp: keeps the OTP verification step alive when switching to Gmail
 */
export type PendingOtp = { email: string; sentAt: number };
type Prefs = { onboarded: boolean; primed: boolean; pendingOtp: PendingOtp | null };

const KEYS = {
  onboarded: 'muvx.onboarded',
  primed: 'muvx.primed',
  pendingOtp: 'muvx.pending_otp',
} as const;

const OTP_TTL_MS = 15 * 60 * 1000;

let state: Prefs | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function parsePendingOtp(raw: string | null): PendingOtp | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingOtp>;
    if (typeof parsed.email === 'string' && typeof parsed.sentAt === 'number') {
      if (Date.now() - parsed.sentAt < OTP_TTL_MS) {
        return { email: parsed.email, sentAt: parsed.sentAt };
      }
    }
  } catch {
    // ignore malformed value
  }
  return null;
}

export async function loadPrefs(): Promise<Prefs> {
  if (state) return state;
  const [o, p, otpRaw] = await Promise.all([
    SecureStore.getItemAsync(KEYS.onboarded).catch(() => null),
    SecureStore.getItemAsync(KEYS.primed).catch(() => null),
    SecureStore.getItemAsync(KEYS.pendingOtp).catch(() => null),
  ]);
  state = {
    onboarded: o === '1',
    primed: p === '1',
    pendingOtp: parsePendingOtp(otpRaw),
  };
  emit();
  return state;
}

export async function setPref(key: 'onboarded' | 'primed', value: boolean) {
  state = { ...(state ?? { onboarded: false, primed: false, pendingOtp: null }), [key]: value };
  emit();
  if (value) await SecureStore.setItemAsync(KEYS[key], '1').catch(() => undefined);
  else await SecureStore.deleteItemAsync(KEYS[key]).catch(() => undefined);
}

export async function setPendingOtp(pendingOtp: PendingOtp | null) {
  state = { ...(state ?? { onboarded: false, primed: false, pendingOtp: null }), pendingOtp };
  emit();
  if (pendingOtp) {
    await SecureStore.setItemAsync(KEYS.pendingOtp, JSON.stringify(pendingOtp)).catch(() => undefined);
  } else {
    await SecureStore.deleteItemAsync(KEYS.pendingOtp).catch(() => undefined);
  }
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
