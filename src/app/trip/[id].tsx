import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';

import { StopCard } from '@/components/stop-card';
import { Card, ErrorCard, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getTrips } from '@/lib/api';
import { nextStopIndex, STATUS_LABEL, when } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { space } from '@/theme';

/** Keeps the screen on while a running trip is open, so the next stop stays readable in the cab mount. */
function StayAwake() {
  useKeepAwake('trip');
  return null;
}

/** Every stop on one trip, in order, with check-in on the stop to work now. */
export default function TripDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, refreshing, refresh, reload } = useData(getTrips);
  if (!data && !error) return <Loading />;

  const trip = data?.trips.find((t) => t.id === id);
  const tz = data?.timeZone ?? 'America/Toronto';
  const active = trip ? nextStopIndex(trip.stops) : -1;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Stack.Screen options={{ title: trip?.tripNumber ?? 'Trip' }} />
      {trip?.status === 'in_progress' ? <StayAwake /> : null}
      {!trip ? (
        <ErrorCard message={error ?? 'This trip is no longer assigned to you.'} onRetry={reload} />
      ) : (
        <>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="h2">{trip.tripNumber}</T>
              <Pill label={STATUS_LABEL[trip.status] ?? trip.status} tone={trip.status === 'in_progress' ? 'accent' : trip.status === 'completed' ? 'success' : 'neutral'} />
            </Row>
            <T tone="muted">
              {[trip.truckNumber && `Truck ${trip.truckNumber}`, trip.trailerNumber && `Trailer ${trip.trailerNumber}`, trip.totalMiles ? `${Math.round(trip.totalMiles)} mi` : null]
                .filter(Boolean)
                .join(' · ') || 'No equipment set'}
            </T>
            <T variant="small" tone="soft">
              {when(trip.pickupAt, tz)} → {when(trip.deliveryAt, tz)}
            </T>
            {trip.loadNumbers.length ? <T variant="small" tone="soft">Loads {trip.loadNumbers.join(', ')}</T> : null}
          </Card>
          <View style={{ gap: space.xs }}>
            {trip.stops.length === 0 ? (
              <T tone="muted">Dispatch hasn&apos;t added stops yet.</T>
            ) : (
              trip.stops.map((s, i) => (
                <StopCard key={s.id} trip={trip} stop={s} index={i} timeZone={tz} active={i === active} onChanged={reload} />
              ))
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
