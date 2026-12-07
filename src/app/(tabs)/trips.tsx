import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { Card, Empty, ErrorCard, FilterChips, Icon, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getTrips, type Trip } from '@/lib/api';
import { STATUS_LABEL, when } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { radius, space, usePalette } from '@/theme';

type Filter = 'all' | 'active' | 'completed';

export default function Trips() {
  const c = usePalette();
  const { data, error, refreshing, refresh, reload } = useData(getTrips);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const trips = data?.trips ?? [];
  const tz = data?.timeZone ?? 'America/Toronto';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips.filter((t) => {
      if (filter === 'active' && t.status === 'completed') return false;
      if (filter === 'completed' && t.status !== 'completed') return false;
      if (!q) return true;
      const inNumber = t.tripNumber.toLowerCase().includes(q);
      const inStops = t.stops.some((s) =>
        [s.name, s.city, s.state].some((v) => v?.toLowerCase().includes(q)),
      );
      return inNumber || inStops;
    });
  }, [trips, filter, query]);

  if (!data && !error) return <Loading />;

  const open = filtered.filter((t) => t.status !== 'completed');
  const done = filtered.filter((t) => t.status === 'completed');

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <T variant="title">Trips</T>

      {trips.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
              height: 46,
              paddingHorizontal: space.md,
              borderRadius: radius.pill,
              backgroundColor: c.card,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: c.border,
            }}
          >
            <Icon ios="magnifyingglass" android="search" size={18} color={c.textSoft} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search trip # or city"
              placeholderTextColor={c.textSoft}
              style={{ flex: 1, color: c.text, fontSize: 15 }}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Icon ios="xmark.circle.fill" android="cancel" size={18} color={c.textSoft} />
              </Pressable>
            ) : null}
          </View>

          <FilterChips
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'completed', label: 'Completed' },
            ]}
          />
        </View>
      ) : null}

      {error && !data ? <ErrorCard message={error} onRetry={reload} /> : null}
      {data && trips.length === 0 ? (
        <Empty title="No trips yet" body="Trips dispatch assigns you show up here." icon={{ ios: 'map', android: 'map' }} />
      ) : data && filtered.length === 0 ? (
        <Empty title="No matching trips" body="Try clearing your search or switching filters." icon={{ ios: 'magnifyingglass', android: 'search' }} />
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
    <Pressable
      onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
      android_ripple={{ color: 'rgba(217,98,43,0.12)', borderless: false }}
      accessibilityRole="button"
    >
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="label">{trip.tripNumber}</T>
          <Pill
            label={STATUS_LABEL[trip.status] ?? trip.status}
            tone={trip.status === 'in_progress' ? 'accent' : trip.status === 'completed' ? 'success' : 'neutral'}
          />
        </Row>
        {first && last ? (
          <Row>
            <T tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {[first.city, first.state].filter(Boolean).join(', ') || first.name}
            </T>
            <Icon ios="arrow.right" android="arrow_forward" size={14} color={c.textSoft} />
            <T tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {[last.city, last.state].filter(Boolean).join(', ') || last.name}
            </T>
          </Row>
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small" tone="soft">{when(trip.pickupAt, tz)}</T>
          <T variant="small" tone="soft">
            {trip.stops.length ? `${doneCount}/${trip.stops.length} stops` : 'No stops yet'}
            {trip.totalMiles ? ` · ${Math.round(trip.totalMiles)} mi` : ''}
          </T>
        </Row>
      </Card>
    </Pressable>
  );
}
