import { useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';

import { Button, Card, Empty, ErrorCard, FilterChips, Icon, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getExpenses, getTrips, submitExpense, uploadExpenseReceipt } from '@/lib/api';
import { day, money } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { radius, space, usePalette } from '@/theme';

const EXPENSE_TYPES = ['Fuel', 'Tolls', 'Lumper', 'Scale', 'Parking', 'Repair', 'Other'];

type PickedReceipt = { uri: string; name: string; mimeType: string; size: number };

function statusTone(status: string): 'neutral' | 'success' | 'warning' | 'danger' {
  const s = status.toLowerCase();
  if (s === 'approved' || s === 'paid' || s === 'reimbursed') return 'success';
  if (s === 'rejected' || s === 'denied') return 'danger';
  return 'warning';
}

export default function ExpensesTab() {
  const c = usePalette();
  const { data, error, refreshing, refresh, reload } = useData(getExpenses);
  const tripsRes = useData(getTrips);
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState('Fuel');
  const [tripId, setTripId] = useState<string | null>(null);
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [receipt, setReceipt] = useState<PickedReceipt | null>(null);
  const [camera, setCamera] = useState(false);
  const [saving, setSaving] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const cam = useRef<CameraView>(null);

  if (!data && !error) return <Loading />;
  const expenses = data?.expenses ?? [];
  const recentTrips = (tripsRes.data?.trips ?? []).slice(0, 8);

  async function openCamera() {
    if (!permission?.granted) {
      const p = await requestPermission();
      if (!p.granted) {
        Alert.alert('Camera not allowed', 'Allow camera access in Settings, or choose a receipt file.');
        return;
      }
    }
    setCamera(true);
  }

  async function snapReceipt() {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const pic = await cam.current?.takePictureAsync({ quality: 0.7 });
    if (!pic) return;
    const blob = await (await fetch(pic.uri)).blob();
    setReceipt({ uri: pic.uri, name: `receipt-${Date.now()}.jpg`, mimeType: 'image/jpeg', size: blob.size });
    setCamera(false);
  }

  async function pickReceiptFile() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
    if (res.canceled) return;
    const a = res.assets[0];
    let size = a.size ?? 0;
    if (!size) size = (await (await fetch(a.uri)).blob()).size;
    if (size > 25 * 1024 * 1024) {
      Alert.alert('File too large', 'Choose a receipt under 25 MB.');
      return;
    }
    setReceipt({ uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/octet-stream', size });
  }

  async function handleSubmit() {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      Alert.alert('Invalid amount', 'Enter an expense amount greater than 0.');
      return;
    }
    setSaving(true);
    try {
      const receiptKey = receipt ? await uploadExpenseReceipt(receipt) : null;
      await submitExpense({
        tripId,
        type: type.trim() || 'Other',
        vendor: vendor.trim() || null,
        amount: num,
        notes: notes.trim() || null,
        receipt: receiptKey,
        isReimbursement: true,
      });
      setVendor('');
      setAmount('');
      setNotes('');
      setReceipt(null);
      setTripId(null);
      setShowForm(false);
      await reload();
    } catch (err) {
      Alert.alert('Failed', err instanceof Error ? err.message : 'Could not submit expense.');
    } finally {
      setSaving(false);
    }
  }

  if (camera) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView ref={cam} style={{ flex: 1 }} facing="back" />
        <View style={{ position: 'absolute', bottom: 48, left: 0, right: 0, alignItems: 'center', gap: space.lg }}>
          <T style={{ color: '#fff' }}>Fit the receipt inside the frame</T>
          <Row style={{ gap: space.xxl }}>
            <Pressable onPress={() => setCamera(false)} accessibilityRole="button">
              <T style={{ color: '#fff' }} variant="label">Cancel</T>
            </Pressable>
            <Pressable
              onPress={() => void snapReceipt()}
              accessibilityRole="button"
              style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.25)' }}
            />
            <View style={{ width: 50 }} />
          </Row>
        </View>
      </View>
    );
  }

  const inputStyle = {
    height: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: c.cardAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
    color: c.text,
    fontSize: 16,
  } as const;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <T variant="title">Expenses</T>
        <Button
          size="md"
          label={showForm ? 'Cancel' : 'Claim'}
          icon={showForm ? undefined : { ios: 'plus', android: 'add' }}
          variant={showForm ? 'secondary' : 'primary'}
          onPress={() => setShowForm((v) => !v)}
        />
      </Row>

      {showForm ? (
        <Card style={{ gap: space.md }}>
          <T variant="h2">Submit trip expense</T>
          <FilterChips
            value={type}
            onChange={setType}
            items={EXPENSE_TYPES.map((t) => ({ value: t, label: t }))}
          />

          {recentTrips.length > 0 ? (
            <View style={{ gap: space.xs }}>
              <T variant="small" tone="soft">LINK TO TRIP (OPTIONAL)</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
                <Pressable
                  onPress={() => setTripId(null)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: radius.pill,
                    backgroundColor: tripId === null ? c.accent : c.cardAlt,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: tripId === null ? c.accent : c.border,
                  }}
                >
                  <T variant="small" style={{ fontWeight: '600', color: tripId === null ? c.accentText : c.text }}>
                    General
                  </T>
                </Pressable>
                {recentTrips.map((tr) => {
                  const selected = tripId === tr.id;
                  return (
                    <Pressable
                      key={tr.id}
                      onPress={() => setTripId(tr.id)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: radius.pill,
                        backgroundColor: selected ? c.accent : c.cardAlt,
                        borderWidth: StyleSheet.hairlineWidth,
                        borderColor: selected ? c.accent : c.border,
                      }}
                    >
                      <T variant="small" style={{ fontWeight: '600', color: selected ? c.accentText : c.text }}>
                        {tr.tripNumber}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <TextInput
            placeholder="Vendor (e.g. Pilot, Love's)"
            placeholderTextColor={c.textSoft}
            value={vendor}
            onChangeText={setVendor}
            style={inputStyle}
          />
          <TextInput
            placeholder="Amount (e.g. 85.50)"
            placeholderTextColor={c.textSoft}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            style={inputStyle}
          />
          <TextInput
            placeholder="Notes / Reference"
            placeholderTextColor={c.textSoft}
            value={notes}
            onChangeText={setNotes}
            style={inputStyle}
          />

          <View style={{ gap: space.xs }}>
            <T variant="small" tone="soft">RECEIPT PHOTO (OPTIONAL)</T>
            {receipt ? (
              <Row style={{ justifyContent: 'space-between', alignItems: 'center', padding: space.sm, borderRadius: radius.md, backgroundColor: c.cardAlt }}>
                <Row style={{ flex: 1 }}>
                  {receipt.mimeType.startsWith('image/') ? (
                    <Image source={{ uri: receipt.uri }} style={{ width: 44, height: 44, borderRadius: radius.sm }} />
                  ) : (
                    <Icon ios="doc.richtext.fill" android="picture_as_pdf" color={c.accent} size={28} />
                  )}
                  <View style={{ flex: 1 }}>
                    <T variant="small" numberOfLines={1}>{receipt.name}</T>
                    <T variant="small" tone="soft">{(receipt.size / 1024 / 1024).toFixed(1)} MB</T>
                  </View>
                </Row>
                <Pressable onPress={() => setReceipt(null)} hitSlop={8}>
                  <Icon ios="xmark.circle.fill" android="cancel" color={c.textSoft} />
                </Pressable>
              </Row>
            ) : (
              <Row style={{ gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Button size="md" variant="secondary" label="Snap receipt" icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => void openCamera()} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button size="md" variant="secondary" label="Attach file" icon={{ ios: 'folder.fill', android: 'folder' }} onPress={() => void pickReceiptFile()} />
                </View>
              </Row>
            )}
          </View>

          <Button label={saving ? 'Submitting…' : 'Submit for review'} loading={saving} onPress={() => void handleSubmit()} />
        </Card>
      ) : null}

      {error && !data ? <ErrorCard message={error} onRetry={reload} /> : null}
      {data && expenses.length === 0 ? (
        <Empty
          title="No expenses yet"
          body="Tap Claim to submit fuel, tolls, lumpers, or receipts for reimbursement."
          icon={{ ios: 'creditcard', android: 'receipt_long' }}
        />
      ) : (
        <View style={{ gap: space.sm }}>
          {expenses.map((e) => (
            <Card key={e.id} style={{ gap: space.xs }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <T variant="label">{e.type}</T>
                <Pill label={e.status.toUpperCase()} tone={statusTone(e.status)} />
              </Row>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <T variant="small" tone="muted" style={{ flex: 1 }} numberOfLines={1}>
                  {day(e.date)}
                  {e.vendor ? ` · ${e.vendor}` : ''}
                  {e.tripNumber ? ` · #${e.tripNumber}` : ''}
                </T>
                <T variant="mono" style={{ fontWeight: '700' }}>{money(e.amount, e.currency)}</T>
              </Row>
              {e.notes ? <T variant="small" tone="soft">{e.notes}</T> : null}
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
