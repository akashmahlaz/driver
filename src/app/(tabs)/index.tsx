import { Pressable, View } from 'react-native';
import { router } from 'expo-router';

import { SharingCard } from '@/components/sharing-card';
import { StopCard } from '@/components/stop-card';
import { Card, Empty, ErrorCard, Icon, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getMe } from '@/lib/api';
import { nextStopIndex, STATUS_LABEL, when } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { space, usePalette } from '@/theme';

/**
 * Today: the one screen a driver needs mid-shift. Location sharing, the
 * stop to drive to now with check-in, and anything that needs attention.
 */
export default function Today() {
  const c = usePalette();
  const { data: me, error, refreshing, refresh, reload } = useData(getMe);

  if (!me && !error) return <Loading />;
  if (!me) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <ErrorCard message={error!} onRetry={reload} />
      </Screen>
    );
  }

  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const trip = me.currentTrip;
  const nextIdx = trip ? nextStopIndex(trip.stops) : -1;
  const next = trip && nextIdx >= 0 ? trip.stops[nextIdx] : null;
  const docIssues = me.documents.expired + me.documents.expiringSoon;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <View style={{ gap: space.xs }}>
        <T variant="small" tone="soft">{today}</T>
        <T variant="title">Today</T>
        <T tone="muted">
          {me.driver.firstName} · {me.workspace.name}
          {me.truck ? ` · Truck ${me.truck.unitNumber}` : ''}
        </T>
      </View>

      <SharingCard state={me.location} tripId={trip?.id ?? null} onChanged={reload} />

      {docIssues > 0 && (
        <Pressable onPress={() => router.navigate('/documents')} accessibilityRole="button">
          <Card style={{ backgroundColor: me.documents.expired ? c.dangerSoft : c.warningSoft, borderColor: 'transparent' }}>
            <Row>
              <Icon ios="exclamationmark.triangle.fill" android="warning" color={me.documents.expired ? c.danger : c.warning} />
              <View style={{ flex: 1 }}>
                <T variant="label">
                  {me.documents.expired ? `${me.documents.expired} document${me.documents.expired > 1 ? 's' : ''} expired` : `${me.documents.expiringSoon} expiring within 30 days`}
                </T>
                <T variant="small" tone="muted">Upload a new copy so you stay cleared to drive</T>
              </View>
              <Icon ios="chevron.right" android="chevron_right" color={c.textSoft} size={16} />
            </Row>
          </Card>
        </Pressable>
      )}

      {trip ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <T variant="small" tone="soft">{trip.status === 'in_progress' ? 'Current trip' : 'Next trip'}</T>
              <T variant="h2">{trip.tripNumber}</T>
            </View>
            <Pill label={STATUS_LABEL[trip.status] ?? trip.status} tone={trip.status === 'in_progress' ? 'accent' : 'neutral'} />
          </Row>
          <T variant="small" tone="muted">
            {[trip.truckNumber && `Truck ${trip.truckNumber}`, trip.trailerNumber && `Trailer ${trip.trailerNumber}`, trip.totalMiles ? `${Math.round(trip.totalMiles)} mi` : null]
              .filter(Boolean)
              .join(' · ') || `Starts ${when(trip.pickupAt, me.workspace.timeZone)}`}
          </T>

          {trip.status === 'planned' && (
            <T variant="small" tone="warning">Dispatch hasn&apos;t confirmed this trip yet. Check-in opens once it&apos;s confirmed.</T>
          )}

          {next ? (
            <View style={{ gap: space.sm, marginTop: space.sm }}>
              <T variant="small" tone="soft">
                Stop {nextIdx + 1} of {trip.stops.length}
              </T>
              <StopCard trip={trip} stop={next} index={nextIdx} timeZone={me.workspace.timeZone} active onChanged={reload} />
            </View>
          ) : trip.stops.length === 0 ? (
            <T tone="muted">Dispatch hasn&apos;t added stops yet.</T>
          ) : (
            <T tone="success" variant="label">All stops done. Nice work.</T>
          )}

          <Pressable onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })} accessibilityRole="button">
            <Row style={{ justifyContent: 'center', paddingVertical: space.sm }}>
              <T tone="accent" variant="label">See all stops</T>
              <Icon ios="chevron.right" android="chevron_right" color={c.accent} size={14} />
            </Row>
          </Pressable>
        </Card>
      ) : (
        <Empty title="No trip right now" body="When dispatch assigns you a trip it shows up here with every stop." icon={{ ios: 'truck.box', android: 'local_shipping' }} />
      )}

      {me.upcomingCount > (trip && trip.status !== 'in_progress' ? 1 : 0) && (
        <Pressable onPress={() => router.navigate('/trips')} accessibilityRole="button">
          <Card>
            <Row>
              <Icon ios="calendar" android="event" color={c.accent} />
              <T variant="label" style={{ flex: 1 }}>
                {me.upcomingCount} upcoming trip{me.upcomingCount > 1 ? 's' : ''}
              </T>
              <Icon ios="chevron.right" android="chevron_right" color={c.textSoft} size={16} />
            </Row>
          </Card>
        </Pressable>
      )}
    </Screen>
  );
}
