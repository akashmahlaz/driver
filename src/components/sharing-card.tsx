import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { Host, Switch } from '@expo/ui';
import { useNetworkState } from 'expo-network';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';

import { Button, Card, Icon, Row, T } from '@/components/ui';
import type { LocationState } from '@/lib/api';
import { ago } from '@/lib/format';
import { readHealth, resumeSharingIfAllowed, startSharing, stopSharing, turnOnLocationServices, type Health } from '@/lib/location';
import { space, usePalette } from '@/theme';

type Fix = { title: string; body: string; action: string; run: () => Promise<void> };

/**
 * Location sharing, read straight from the phone: whether Location is on,
 * what permission Muvx has, whether there's internet, and when dispatch last
 * got a fix. It turns itself on when everything is allowed, and when
 * something is missing it shows the one step that fixes it.
 */
export function SharingCard({ state, tripId, onChanged }: { state: LocationState | null; tripId: string | null; onChanged: () => void }) {
  const c = usePalette();
  const net = useNetworkState();
  const [health, setHealth] = useState<Health | null>(null);
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => setHealth(await readHealth()), []);

  useEffect(() => {
    // Start by itself if the driver already allowed location and didn't pause it.
    void resumeSharingIfAllowed(tripId).then((started) => {
      if (started) onChanged();
      void check();
    });
    const t = setInterval(() => void check(), 10_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      // Back from Settings or the system dialog: pick up the new state and start if now allowed.
      void resumeSharingIfAllowed(tripId).then(() => check());
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      onChanged();
    } finally {
      await check();
      setBusy(false);
    }
  }

  const toggle = (next: boolean) =>
    act(async () => {
      void Haptics.selectionAsync();
      if (next) await startSharing(tripId);
      else await stopSharing();
    });

  const online = net.isInternetReachable !== false && net.isConnected !== false;
  const on = !!health?.running;
  const fix = health ? nextFix(health, tripId) : null;

  const lastSent = health?.lastSentAt ?? state?.lastLocationAt ?? null;
  const headline = !health
    ? 'Checking location…'
    : on && online
      ? 'Sharing location'
      : on
        ? 'Sharing paused: no internet'
        : health.pausedByDriver
          ? 'Location sharing is off'
          : 'Location sharing needs one step';
  const sub = !health
    ? ' '
    : on
      ? online
        ? lastSent
          ? `Dispatch got your position ${ago(lastSent)}`
          : 'Dispatch will see your truck in a moment'
        : `${health.queued} position${health.queued === 1 ? '' : 's'} saved on the phone. They send when you're back online.`
      : health.pausedByDriver
        ? 'Turn on so dispatch can follow the truck'
        : (fix?.title ?? 'Turn on so dispatch can follow the truck');

  const tone = on ? (online ? 'success' : 'warning') : 'neutral';
  const ring = tone === 'success' ? c.success : tone === 'warning' ? c.warning : c.border;
  const soft = tone === 'success' ? c.successSoft : tone === 'warning' ? c.warningSoft : c.cardAlt;
  const ink = tone === 'success' ? c.success : tone === 'warning' ? c.warning : c.textMuted;

  return (
    <Card style={{ borderColor: ring, borderWidth: on ? 1.5 : undefined }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Row style={{ flex: 1 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios={on ? 'location.fill' : 'location.slash.fill'} android={on ? 'my_location' : 'location_disabled'} color={ink} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="label">{headline}</T>
            <T variant="small" tone="muted">{sub}</T>
          </View>
        </Row>
        {/* The platform's own switch: SwiftUI Toggle on iOS, Material 3 Switch on Android. */}
        <Host matchContents seedColor={c.success}>
          <Switch value={on} disabled={busy || !health} onValueChange={(v) => void toggle(v)} testID="share-location" />
        </Host>
      </Row>

      {health ? (
        <View style={{ gap: space.sm, paddingTop: space.xs }}>
          <Status ok={health.servicesOn} label="Location on this phone" value={health.servicesOn ? (health.gps === false ? 'On, GPS off' : 'On') : 'Off'} warn={health.gps === false} />
          <Status
            ok={health.permission === 'always'}
            warn={health.permission === 'while_using'}
            label="Muvx can use location"
            value={{ always: Platform.OS === 'ios' ? 'Always' : 'All the time', while_using: 'Only while open', denied: 'Not allowed', undetermined: 'Not asked yet' }[health.permission]}
          />
          <Status ok={online} label="Internet" value={online ? (net.type ? String(net.type).toLowerCase().replace('cellular', 'mobile data') : 'Connected') : 'No connection'} />
          {health.queued > 0 ? <Status ok={false} warn label="Waiting to send" value={`${health.queued}`} /> : null}
        </View>
      ) : null}

      {fix && !on && !health?.pausedByDriver ? (
        <View style={{ gap: space.sm }}>
          <T variant="small" tone="muted">{fix.body}</T>
          <Button size="md" label={fix.action} loading={busy} onPress={() => void act(fix.run)} />
        </View>
      ) : null}
    </Card>
  );
}

function Status({ ok, warn, label, value }: { ok: boolean; warn?: boolean; label: string; value: string }) {
  const c = usePalette();
  const color = ok && !warn ? c.success : warn ? c.warning : c.danger;
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row style={{ flex: 1 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
        <T variant="small" tone="muted">{label}</T>
      </Row>
      <T variant="small" style={{ fontVariant: ['tabular-nums'] }}>{value}</T>
    </Row>
  );
}

/** The first thing stopping sharing, and the button that fixes it. */
function nextFix(h: Health, tripId: string | null): Fix | null {
  if (!h.servicesOn) {
    return {
      title: 'Location is off on this phone',
      body: Platform.OS === 'android' ? 'Tap below and choose Turn on.' : 'Open Settings › Privacy & Security › Location Services and turn it on.',
      action: Platform.OS === 'android' ? 'Turn on location' : 'Open Settings',
      run: async () => {
        if (Platform.OS === 'android') {
          if (await turnOnLocationServices()) await startSharing(tripId);
        } else await Linking.openURL('App-Prefs:Privacy&path=LOCATION').catch(() => Linking.openSettings());
      },
    };
  }
  if (h.permission === 'undetermined' || (h.permission === 'denied' && h.canAskAgain)) {
    return {
      title: 'Muvx needs your location',
      body: 'Allow location so dispatch can see the truck.',
      action: 'Allow location',
      run: async () => void (await startSharing(tripId)),
    };
  }
  if (h.permission === 'denied') {
    return {
      title: 'Location is blocked for Muvx',
      body: 'Open Settings › Permissions › Location and choose "Allow all the time".',
      action: 'Open Settings',
      run: () => Linking.openSettings(),
    };
  }
  if (h.permission === 'while_using') {
    return {
      title: 'Allow location all the time',
      body:
        Platform.OS === 'android'
          ? 'So sharing keeps going while you use maps or the screen is off. Choose "Allow all the time".'
          : 'So sharing keeps going while you use maps or the phone is locked. Choose "Change to Always Allow".',
      action: h.canAskAgain ? (Platform.OS === 'android' ? 'Allow all the time' : 'Allow Always') : 'Open Settings',
      run: async () => {
        if (!h.canAskAgain) return Linking.openSettings();
        const bg = await Location.requestBackgroundPermissionsAsync();
        if (bg.status === 'granted') await startSharing(tripId);
      },
    };
  }
  return {
    title: 'Ready to share',
    body: 'Everything is allowed. Turn sharing on.',
    action: 'Start sharing',
    run: async () => void (await startSharing(tripId)),
  };
}
