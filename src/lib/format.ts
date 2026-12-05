import { Linking, Platform } from 'react-native';

import type { TripStop } from './api';

/** "Tue, Dec 2, 8:30 AM" in the workspace's time zone (where the freight is planned). */
export function when(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return 'No time set';
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function day(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
}

/** "just now", "4 min ago", "2 h ago", or the date for anything older than a day. */
export function ago(iso: string | null | undefined): string {
  if (!iso) return '';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  return day(iso);
}

export function money(n: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
}

export function place(s: TripStop): string {
  return [s.address, [s.city, s.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || s.name || 'Address not set';
}

/** Opens turn-by-turn directions in the phone's maps app (Apple Maps / Google Maps). */
export function openDirections(s: TripStop) {
  const q = encodeURIComponent([s.address, s.city, s.state, s.zip].filter(Boolean).join(', ') || s.name || '');
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${q}&dirflg=d`
      : `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving`;
  void Linking.openURL(url);
}

export function call(phone: string) {
  void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`);
}

export const STATUS_LABEL: Record<string, string> = {
  planned: 'Planned',
  pending: 'Upcoming',
  in_progress: 'On the road',
  completed: 'Completed',
};

/** The stop the driver works on next: the first one not checked out. */
export function nextStopIndex(stops: TripStop[]): number {
  return stops.findIndex((s) => !s.departedAt);
}
