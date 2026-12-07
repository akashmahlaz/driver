import { View } from 'react-native';

import { Card, Empty, ErrorCard, Loading, Row, Screen, T } from '@/components/ui';
import { getPay } from '@/lib/api';
import { day, money } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { space } from '@/theme';

export default function PayTab() {
  const { data, error, refreshing, refresh, reload } = useData(getPay);
  if (!data && !error) return <Loading />;

  const stubs = data?.stubs ?? [];
  const cur = data?.currency ?? 'USD';

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <T variant="title">Pay Stubs</T>
      {error && !data ? <ErrorCard message={error} onRetry={reload} /> : null}
      {data ? (
        <Card style={{ gap: space.xs }}>
          <T variant="small" tone="soft">YEAR TO DATE</T>
          <T variant="title" style={{ fontVariant: ['tabular-nums'] }}>{money(data.yearToDate, cur)}</T>
        </Card>
      ) : null}

      {data && stubs.length === 0 ? (
        <Empty
          title="No pay stubs yet"
          body="Your settled pay statements will appear here once approved and paid."
          icon={{ ios: 'banknote', android: 'payments' }}
        />
      ) : (
        <View style={{ gap: space.sm }}>
          {stubs.map((s) => (
            <Card key={s.id} style={{ gap: space.xs }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <T variant="label">
                  {day(s.periodStart)} – {day(s.periodEnd)}
                </T>
                <T variant="mono" style={{ fontWeight: '700' }}>{money(s.net, cur)}</T>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="small" tone="muted">
                  Gross {money(s.gross, cur)} · Ded {money(s.deductions, cur)}
                  {s.miles != null ? ` · ${Math.round(s.miles)} mi` : ''}
                </T>
                <T variant="small" tone="soft">{s.paidDate ? `Paid ${day(s.paidDate)}` : 'Processed'}</T>
              </Row>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
