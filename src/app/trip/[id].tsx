import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';

import { StopCard } from '@/components/stop-card';
import { Button, Card, ErrorCard, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getTripDocuments, getTrips } from '@/lib/api';
import { day, nextStopIndex, STATUS_LABEL, when } from '@/lib/format';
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
  const docsRes = useData(getTripDocuments);
  if (!data && !error) return <Loading />;

  const trip = data?.trips.find((t) => t.id === id);
  const tripDocs = (docsRes.data?.documents ?? []).filter((d) => d.tripId === id);
  const tz = data?.timeZone ?? 'America/Toronto';
  const active = trip ? nextStopIndex(trip.stops) : -1;

  return (
    <Screen
      onRefresh={() => {
        void refresh();
        void docsRes.refresh();
      }}
      refreshing={refreshing || docsRes.refreshing}
    >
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
            <Row style={{ gap: space.sm, marginTop: space.xs }}>
              <View style={{ flex: 1 }}>
                <Button
                  size="md"
                  variant="secondary"
                  label="Scan BOL"
                  icon={{ ios: 'doc.viewfinder', android: 'document_scanner' }}
                  onPress={() => router.push({ pathname: '/upload', params: { mode: 'trip', tripId: trip.id, category: 'bol' } })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  size="md"
                  label="Scan POD"
                  icon={{ ios: 'camera.fill', android: 'photo_camera' }}
                  onPress={() => router.push({ pathname: '/upload', params: { mode: 'trip', tripId: trip.id, category: 'pod' } })}
                />
              </View>
            </Row>
          </Card>

          {tripDocs.length > 0 ? (
            <Card>
              <T variant="label">Trip Paperwork</T>
              {tripDocs.map((doc) => (
                <Row key={doc.id} style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <T variant="small" style={{ fontWeight: '600' }}>
                      {doc.category.toUpperCase()} · {doc.name}
                    </T>
                    <T variant="small" tone="soft">Uploaded {day(doc.uploadedAt)}</T>
                  </View>
                  <Pill label={doc.status === 'verified' ? 'Verified' : doc.status === 'rejected' ? 'Rejected' : 'Pending'} tone={doc.status === 'verified' ? 'success' : doc.status === 'rejected' ? 'danger' : 'neutral'} />
                </Row>
              ))}
            </Card>
          ) : null}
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
