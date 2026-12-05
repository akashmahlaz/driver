import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Button, Card, Icon, Row, T } from '@/components/ui';
import { startSharing, turnOnLocationServices } from '@/lib/location';
import { requestNotifications } from '@/lib/notifications';
import { setPref } from '@/lib/prefs';
import { radius, space, usePalette } from '@/theme';

type State = 'idle' | 'granted' | 'denied';

/**
 * Once, right after the first sign-in: explain why the app wants location
 * and notifications before the system asks, so the driver knows what to pick.
 */
export default function Permissions() {
  const c = usePalette();
  const [loc, setLoc] = useState<State>('idle');
  const [notif, setNotif] = useState<State>('idle');

  async function askLocation() {
    // Phone's Location switch first (Android shows the system "Turn on" dialog), then the app permission.
    await turnOnLocationServices();
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return setLoc('denied');
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') return setLoc('denied');
    setLoc('granted');
    // Allowed: start sharing now instead of leaving the switch off.
    await startSharing(null).catch(() => undefined);
  }

  async function askNotifications() {
    setNotif((await requestNotifications()) ? 'granted' : 'denied');
  }

  const done = () => void setPref('primed', true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.xl, gap: space.xl, justifyContent: 'center' }}>
        <View style={{ gap: space.sm }}>
          <T variant="title">Two quick permissions</T>
          <T tone="muted">You can change both later in Settings.</T>
        </View>

        <Item
          ios="location.fill"
          android="my_location"
          title="Location"
          body={
            Platform.OS === 'ios'
              ? 'Pick "Allow While Using", then "Change to Always Allow", so dispatch can see the truck while you use maps.'
              : 'Pick "While using the app", then "Allow all the time", so dispatch can see the truck while you use maps.'
          }
          state={loc}
          onAllow={() => void askLocation()}
        />
        <Item
          ios="bell.badge.fill"
          android="notifications"
          title="Notifications"
          body="A reminder 30 and 7 days before your CDL, medical card or another document expires."
          state={notif}
          onAllow={() => void askNotifications()}
        />

        <Button label={loc !== 'idle' && notif !== 'idle' ? 'Continue' : 'Not now'} variant={loc !== 'idle' && notif !== 'idle' ? 'primary' : 'ghost'} onPress={done} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Item({ ios, android, title, body, state, onAllow }: { ios: SFSymbol; android: string; title: string; body: string; state: State; onAllow: () => void }) {
  const c = usePalette();
  return (
    <Card>
      <Row style={{ alignItems: 'flex-start', gap: space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: radius.sm, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={ios} android={android} color={c.accent} />
        </View>
        <View style={{ flex: 1, gap: space.xs }}>
          <T variant="label">{title}</T>
          <T variant="small" tone="muted">{body}</T>
        </View>
      </Row>
      {state === 'idle' ? (
        <Button size="md" label={`Allow ${title.toLowerCase()}`} onPress={onAllow} />
      ) : (
        <Row>
          <Icon ios={state === 'granted' ? 'checkmark.circle.fill' : 'xmark.circle'} android={state === 'granted' ? 'check_circle' : 'cancel'} color={state === 'granted' ? c.success : c.textSoft} size={18} />
          <T variant="small" tone={state === 'granted' ? 'success' : 'muted'}>{state === 'granted' ? 'Allowed' : 'Not allowed. You can turn it on in Settings.'}</T>
        </Row>
      )}
    </Card>
  );
}
