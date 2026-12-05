import { Alert, View } from 'react-native';

import { Button, Card, ErrorCard, Icon, Loading, Row, Screen, T } from '@/components/ui';
import { getMe, getPay } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { day, money } from '@/lib/format';
import { stopSharing } from '@/lib/location';
import { useData } from '@/lib/use-data';
import { space, usePalette } from '@/theme';

const DAY = 86_400_000;

/** Me: who I am, my licence dates, my pay, sign out. */
export default function Profile() {
  const c = usePalette();
  const me = useData(getMe);
  const pay = useData(getPay);

  if (!me.data && !me.error) return <Loading />;
  if (!me.data) {
    return (
      <Screen>
        <ErrorCard message={me.error!} onRetry={me.reload} />
      </Screen>
    );
  }
  const d = me.data.driver;

  function expiry(label: string, iso: string | null) {
    const t = iso ? new Date(iso).getTime() : null;
    const tone = t == null ? 'soft' : t < Date.now() ? 'danger' : t < Date.now() + 30 * DAY ? 'warning' : 'text';
    return (
      <Row style={{ justifyContent: 'space-between' }}>
        <T tone="muted">{label}</T>
        <T tone={tone}>{t == null ? 'Not on file' : day(iso)}</T>
      </Row>
    );
  }

  return (
    <Screen
      onRefresh={() => {
        void me.refresh();
        void pay.refresh();
      }}
      refreshing={me.refreshing || pay.refreshing}
    >
      <View style={{ gap: space.xs }}>
        <T variant="title">
          {d.firstName} {d.lastName}
        </T>
        <T tone="muted">{me.data.user.email}</T>
      </View>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T tone="muted">Workspace</T>
          <T>{me.data.workspace.name}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T tone="muted">Truck</T>
          <T>{me.data.truck ? me.data.truck.unitNumber : 'Not assigned'}</T>
        </Row>
        {d.cdlNumber ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T tone="muted">CDL</T>
            <T>
              {d.cdlNumber}
              {d.cdlState ? ` · ${d.cdlState}` : ''}
            </T>
          </Row>
        ) : null}
        {expiry('CDL expires', d.cdlExpiry)}
        {expiry('Medical card expires', d.medicalCertExpiry)}
      </Card>

      <Card>
        <Row>
          <Icon ios="dollarsign.circle.fill" android="payments" color={c.accent} />
          <T variant="label" style={{ flex: 1 }}>My pay</T>
        </Row>
        {pay.data ? (
          <>
            <View>
              <T variant="small" tone="soft">Paid this year</T>
              <T variant="title">{money(pay.data.yearToDate, pay.data.currency)}</T>
            </View>
            {pay.data.stubs.length === 0 ? (
              <T tone="muted">No paid stubs yet.</T>
            ) : (
              pay.data.stubs.slice(0, 6).map((s) => (
                <Row key={s.id} style={{ justifyContent: 'space-between', paddingVertical: space.xs }}>
                  <View>
                    <T>
                      {day(s.periodStart)} – {day(s.periodEnd)}
                    </T>
                    <T variant="small" tone="soft">
                      {s.miles ? `${Math.round(s.miles)} mi · ` : ''}Gross {money(s.gross, pay.data!.currency)}
                    </T>
                  </View>
                  <T variant="label">{money(s.net, pay.data!.currency)}</T>
                </Row>
              ))
            )}
          </>
        ) : pay.error ? (
          <T tone="muted">{pay.error}</T>
        ) : (
          <T tone="soft">Loading…</T>
        )}
      </Card>

      <Button
        variant="danger"
        label="Sign out"
        icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout' }}
        onPress={() =>
          Alert.alert('Sign out?', 'Location sharing stops when you sign out.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Sign out',
              style: 'destructive',
              onPress: async () => {
                await stopSharing({ byDriver: false }).catch(() => undefined);
                await authClient.signOut();
              },
            },
          ])
        }
      />
    </Screen>
  );
}
