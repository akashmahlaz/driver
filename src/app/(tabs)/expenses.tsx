import { useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { Button, Card, Empty, ErrorCard, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getExpenses, submitExpense } from '@/lib/api';
import { useData } from '@/lib/use-data';
import { space, usePalette } from '@/theme';

const EXPENSE_TYPES = ['Fuel', 'Tolls', 'Lumper', 'Scale', 'Parking Charges', 'Truck Repair', 'Other'];

export default function ExpensesTab() {
  const c = usePalette();
  const { data, error, refreshing, refresh, reload } = useData(getExpenses);
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState('Fuel');
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  if (!data && !error) return <Loading />;
  const expenses = data?.expenses ?? [];

  async function handleSubmit() {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      Alert.alert('Invalid amount', 'Enter an expense amount greater than 0.');
      return;
    }
    setSaving(true);
    try {
      await submitExpense({
        type: type.trim() || 'Other',
        vendor: vendor.trim() || null,
        amount: num,
        notes: notes.trim() || null,
        isReimbursement: true,
      });
      setVendor('');
      setAmount('');
      setNotes('');
      setShowForm(false);
      await reload();
    } catch (err) {
      Alert.alert('Failed', err instanceof Error ? err.message : 'Could not submit expense.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <T variant="title">Expenses</T>
        <Button label={showForm ? 'Cancel' : '+ Claim'} variant={showForm ? 'secondary' : 'primary'} onPress={() => setShowForm((v) => !v)} />
      </Row>

      {showForm ? (
        <Card style={{ gap: space.sm }}>
          <T variant="h2">Submit Trip Expense</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {EXPENSE_TYPES.map((t) => (
              <Button key={t} label={t} variant={type === t ? 'primary' : 'secondary'} onPress={() => setType(t)} />
            ))}
          </View>
          <TextInput
            placeholder="Vendor (e.g. Pilot, Love's)"
            placeholderTextColor={c.textMuted}
            value={vendor}
            onChangeText={setVendor}
            style={{ borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: space.sm, color: c.text }}
          />
          <TextInput
            placeholder="Amount (e.g. 85.50)"
            placeholderTextColor={c.textMuted}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            style={{ borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: space.sm, color: c.text }}
          />
          <TextInput
            placeholder="Notes / Trip #"
            placeholderTextColor={c.textMuted}
            value={notes}
            onChangeText={setNotes}
            style={{ borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: space.sm, color: c.text }}
          />
          <Button label={saving ? 'Submitting...' : 'Submit for Review'} disabled={saving} onPress={() => void handleSubmit()} />
        </Card>
      ) : null}

      {error && !data ? <ErrorCard message={error} onRetry={reload} /> : null}
      {data && expenses.length === 0 ? (
        <Empty title="No expenses yet" body="Tap + Claim to submit fuel, tolls, lumpers, or receipts for reimbursement." icon={{ ios: 'receipt', android: 'receipt_long' }} />
      ) : (
        <View style={{ gap: space.sm }}>
          {expenses.map((e) => (
            <Card key={e.id} style={{ gap: space.xs }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <T variant="h2">{e.type}</T>
                <Pill label={e.status.toUpperCase()} />
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <T tone="muted">{e.date}{e.vendor ? ` · ${e.vendor}` : ''}{e.tripNumber ? ` · #${e.tripNumber}` : ''}</T>
                <T style={{ fontWeight: '600' }}>{e.currency} {e.amount.toFixed(2)}</T>
              </Row>
              {e.notes ? <T variant="small" tone="soft">{e.notes}</T> : null}
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
