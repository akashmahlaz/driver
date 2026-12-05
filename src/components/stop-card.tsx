import { useState } from 'react';
import { Alert, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { Button, Icon, Pill, Row, T } from '@/components/ui';
import { checkStop, type Trip, type TripStop } from '@/lib/api';
import { call, openDirections, place, when } from '@/lib/format';
import { isSharingRunning, startSharing } from '@/lib/location';
import { space, usePalette } from '@/theme';

/**
 * One stop with what a driver does there: get directions, call the site,
 * check in on arrival and out on departure. `active` = this is the stop to
 * work now (stops go in order).
 */
export function StopCard({
  trip,
  stop,
  index,
  timeZone,
  active,
  onChanged,
}: {
  trip: Trip;
  stop: TripStop;
  index: number;
  timeZone: string;
  active: boolean;
  onChanged: () => void;
}) {
  const c = usePalette();
  const [busy, setBusy] = useState(false);
  const done = !!stop.departedAt;
  const here = !!stop.arrivedAt && !done;
  const kind = stop.type === 'pickup' ? 'Pickup' : stop.type === 'delivery' ? 'Delivery' : 'Stop';

  async function act(action: 'arrive' | 'depart') {
    setBusy(true);
    try {
      await checkStop(trip.id, stop.id, action);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onChanged();
      // First check-in of a trip: offer to share location so dispatch can follow the truck.
      if (action === 'arrive' && !(await isSharingRunning())) {
        Alert.alert('Share your location?', 'Dispatch can see where the truck is while you run this trip.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Share', onPress: () => void startSharing(trip.id) },
        ]);
      }
    } catch (err) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Not saved', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <View style={{ alignItems: 'center', width: 28 }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: done ? c.success : active ? c.accent : c.cardAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {done ? (
            <Icon ios="checkmark" android="check" size={14} color="#fff" />
          ) : (
            <T variant="small" style={{ color: active ? c.accentText : c.textMuted, fontWeight: '700' }}>
              {index + 1}
            </T>
          )}
        </View>
      </View>
      <View style={{ flex: 1, gap: space.xs, paddingBottom: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="label">{kind}{stop.name ? ` · ${stop.name}` : ''}</T>
          {here && <Pill label="On site" tone="accent" />}
          {done && <Pill label="Done" tone="success" />}
        </Row>
        <T tone="muted">{place(stop)}</T>
        <T variant="small" tone="soft">Appointment {when(stop.appointmentStart, timeZone)}</T>
        {stop.referenceNumber ? <T variant="small" tone="soft">Ref {stop.referenceNumber}</T> : null}
        {stop.instructions ? (
          <View style={{ backgroundColor: c.cardAlt, borderRadius: 10, padding: space.sm }}>
            <T variant="small">{stop.instructions}</T>
          </View>
        ) : null}
        {stop.arrivedAt ? (
          <T variant="small" tone="soft">
            Arrived {when(stop.arrivedAt, timeZone)}
            {stop.departedAt ? ` · Left ${when(stop.departedAt, timeZone)}` : ''}
          </T>
        ) : null}

        {!done && (
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            <Row>
              <View style={{ flex: 1 }}>
                <Button size="md" variant="secondary" label="Directions" icon={{ ios: 'arrow.triangle.turn.up.right.diamond.fill', android: 'directions' }} onPress={() => openDirections(stop)} />
              </View>
              {stop.contactPhone ? (
                <View style={{ flex: 1 }}>
                  <Button size="md" variant="secondary" label="Call site" icon={{ ios: 'phone.fill', android: 'call' }} onPress={() => call(stop.contactPhone!)} />
                </View>
              ) : null}
            </Row>
            {active && trip.status !== 'planned' ? (
              here ? (
                <Button label="Check out" icon={{ ios: 'arrow.right.circle.fill', android: 'logout' }} loading={busy} onPress={() => void act('depart')} />
              ) : (
                <Button label="I've arrived — check in" icon={{ ios: 'mappin.circle.fill', android: 'where_to_vote' }} loading={busy} onPress={() => void act('arrive')} />
              )
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}
