import { Pressable, View } from 'react-native';
import { router } from 'expo-router';

import { Card, Empty, ErrorCard, Icon, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getTrips, type Trip } from '@/lib/api';
import { STATUS_LABEL, when } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { space, usePalette } from '@/theme';

export default function Trips() {
  const { data, error, refreshing, refresh, reload } = useData(getTrips);
  if (!data && !error) return <Loading />;

  const trips = data?.trips ?? [];
  const tz = data?.timeZone ?? 'America/Toronto';
  const open = trips.filter((t) => t.status !== 'completed');
  const done = trips.filter((t) => t.status === 'completed');

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <T variant="title">Trips</T>
      {error && !data ? <ErrorCard message={error} onRetry={reload} /> : null}
      {data && trips.length === 0 ? (
        <Empty title="No trips yet" body="Trips dispatch assigns you show up here." icon={{ ios: 'map', android: 'map' }} />
      ) : null}
      {open.length > 0 && (
        <View style={{ gap: space.sm }}>
          <T variant="small" tone="soft">CURRENT AND UPCOMING</T>
          {open.map((t) => <TripRow key={t.id} trip={t} tz={tz} />)}
        </View>
      )}
      {done.length > 0 && (
        <View style={{ gap: space.sm }}>
          <T variant="small" tone="soft">COMPLETED</T>
          {done.map((t) => <TripRow key={t.id} trip={t} tz={tz} />)}
        </View>
      )}
    </Screen>
  );
}

function TripRow({ trip, tz }: { trip: Trip; tz: string }) {
  const c = usePalette();
  const first = trip.stops[0];
  const last = trip.stops[trip.stops.length - 1];
  const doneCount = trip.stops.filter((s) => s.departedAt).length;
  return (
    <Pressable onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })} accessibilityRole="button">
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="label">{trip.tripNumber}</T>
          <Pill label={STATUS_LABEL[trip.status] ?? trip.status} tone={trip.status === 'in_progress' ? 'accent' : trip.status === 'completed' ? 'success' : 'neutral'} />
        </Row>
        {first && last ? (
          <Row>
            <T tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{[first.city, first.state].filter(Boolean).join(', ') || first.name}</T>
            <Icon ios="arrow.right" android="arrow_forward" size={14} color={c.textSoft} />
            <T tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{[last.city, last.state].filter(Boolean).join(', ') || last.name}</T>
          </Row>
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small" tone="soft">{when(trip.pickupAt, tz)}</T>
          <T variant="small" tone="soft">
            {trip.stops.length ? `${doneCount}/${trip.stops.length} stops` : 'No stops yet'}
          </T>
        </Row>
      </Card>
    </Pressable>
  );
}
