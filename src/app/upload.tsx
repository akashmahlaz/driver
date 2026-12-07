import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Platform, Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { Button, Card, FilterChips, Icon, Row, T } from '@/components/ui';
import {
  DOC_TYPES,
  TRIP_DOC_TYPES,
  getTrips,
  uploadDocument,
  uploadTripDocument,
  type DocType,
  type TripDocCategory,
} from '@/lib/api';
import { day } from '@/lib/format';
import { useData } from '@/lib/use-data';
import { radius, space, usePalette } from '@/theme';

type Picked = { uri: string; name: string; mimeType: string; size: number };
type UploadMode = 'trip' | 'compliance';

const toYmd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Upload one document: Trip paperwork (BOL, POD, lumper/scale) or Driver compliance doc.
 */
export default function Upload() {
  const c = usePalette();
  const params = useLocalSearchParams<{ mode?: string; tripId?: string; category?: string }>();
  const tripsRes = useData(getTrips);
  const trips = tripsRes.data?.trips ?? [];

  const [mode, setMode] = useState<UploadMode>(
    params.mode === 'trip' || params.tripId || params.category ? 'trip' : 'compliance',
  );
  const [tripId, setTripId] = useState<string>(params.tripId ?? '');
  const [tripCategory, setTripCategory] = useState<TripDocCategory>(
    params.category === 'pod' || params.category === 'other' ? params.category : 'bol',
  );
  const [docType, setDocType] = useState<DocType>('cdl');
  const [expiresAt, setExpiresAt] = useState('');
  const [file, setFile] = useState<Picked | null>(null);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!tripId && trips.length > 0) {
      const active = trips.find((t) => t.status === 'in_progress') ?? trips[0];
      if (active) setTripId(active.id);
    }
  }, [tripId, trips]);

  const selected = DOC_TYPES.find((d) => d.value === docType)!;
  const dateOk = mode === 'trip' ? !!tripId : !selected.hasExpiry || /^\d{4}-\d{2}-\d{2}$/.test(expiresAt);
  const expiryDate = expiresAt ? new Date(`${expiresAt}T12:00:00`) : new Date(Date.now() + 365 * 86_400_000);

  async function openCamera() {
    if (!permission?.granted) {
      const p = await requestPermission();
      if (!p.granted) {
        Alert.alert('Camera not allowed', 'Allow camera access in Settings, or choose a file instead.');
        return;
      }
    }
    setCamera(true);
  }

  async function snap() {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const pic = await cam.current?.takePictureAsync({ quality: 0.7 });
    if (!pic) return;
    const blob = await (await fetch(pic.uri)).blob();
    const prefix = mode === 'trip' ? tripCategory : docType;
    setFile({ uri: pic.uri, name: `${prefix}-${Date.now()}.jpg`, mimeType: 'image/jpeg', size: blob.size });
    setCamera(false);
  }

  async function pickFile() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
    if (res.canceled) return;
    const a = res.assets[0];
    let size = a.size ?? 0;
    if (!size) size = (await (await fetch(a.uri)).blob()).size;
    if (size > 25 * 1024 * 1024) {
      Alert.alert('File too large', 'Choose a file under 25 MB.');
      return;
    }
    setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType || 'application/octet-stream', size });
  }

  async function send() {
    if (!file) return;
    setBusy(true);
    try {
      if (mode === 'trip') {
        await uploadTripDocument({ ...file, tripId, category: tripCategory });
      } else {
        await uploadDocument({ ...file, docType, expiresAt: selected.hasExpiry ? expiresAt : null });
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Uploaded', mode === 'trip' ? 'Trip paperwork sent to dispatch.' : 'Your document is with dispatch for review.');
      router.back();
    } catch (err) {
      Alert.alert('Upload failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (camera) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView ref={cam} style={{ flex: 1 }} facing="back" />
        <View style={{ position: 'absolute', bottom: 48, left: 0, right: 0, alignItems: 'center', gap: space.lg }}>
          <T style={{ color: '#fff' }}>Fit the whole document in the frame</T>
          <Row style={{ gap: space.xxl }}>
            <Pressable onPress={() => setCamera(false)} accessibilityRole="button" accessibilityLabel="Cancel">
              <T style={{ color: '#fff' }} variant="label">Cancel</T>
            </Pressable>
            <Pressable
              onPress={() => void snap()}
              accessibilityRole="button"
              accessibilityLabel="Take photo"
              style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.25)' }}
            />
            <View style={{ width: 50 }} />
          </Row>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
      <FilterChips
        value={mode}
        onChange={setMode}
        items={[
          { value: 'trip', label: 'Trip BOL / POD' },
          { value: 'compliance', label: 'Driver Compliance' },
        ]}
      />

      {mode === 'trip' ? (
        <>
          <Card>
            <T variant="label">Which trip?</T>
            {trips.length === 0 ? (
              <T variant="small" tone="muted">No assigned trips found yet.</T>
            ) : (
              <FilterChips
                value={tripId}
                onChange={setTripId}
                items={trips.slice(0, 8).map((t) => ({ value: t.id, label: t.tripNumber }))}
              />
            )}
          </Card>

          <Card>
            <T variant="label">Paperwork type</T>
            {TRIP_DOC_TYPES.map((d) => {
              const on = d.value === tripCategory;
              return (
                <Pressable
                  key={d.value}
                  onPress={() => setTripCategory(d.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    padding: space.md,
                    borderRadius: radius.md,
                    backgroundColor: on ? c.accentSoft : 'transparent',
                  }}
                >
                  <Icon ios={on ? 'largecircle.fill.circle' : 'circle'} android={on ? 'radio_button_checked' : 'radio_button_unchecked'} color={on ? c.accent : c.textSoft} />
                  <T>{d.label}</T>
                </Pressable>
              );
            })}
          </Card>
        </>
      ) : (
        <>
          <Card>
            <T variant="label">What is it?</T>
            {DOC_TYPES.map((d) => {
              const on = d.value === docType;
              return (
                <Pressable
                  key={d.value}
                  onPress={() => setDocType(d.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    padding: space.md,
                    borderRadius: radius.md,
                    backgroundColor: on ? c.accentSoft : 'transparent',
                  }}
                >
                  <Icon ios={on ? 'largecircle.fill.circle' : 'circle'} android={on ? 'radio_button_checked' : 'radio_button_unchecked'} color={on ? c.accent : c.textSoft} />
                  <T>{d.label}</T>
                </Pressable>
              );
            })}
          </Card>

          {selected.hasExpiry && (
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="label">Expiry date</T>
                {Platform.OS === 'ios' ? (
                  <DateTimePicker
                    value={expiryDate}
                    mode="date"
                    display="compact"
                    minimumDate={new Date()}
                    onValueChange={(_e, d) => setExpiresAt(toYmd(d))}
                  />
                ) : (
                  <Pressable
                    onPress={() => setPicking(true)}
                    accessibilityRole="button"
                    style={{ paddingHorizontal: space.lg, height: 40, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.cardAlt }}
                  >
                    <T variant="label">{expiresAt ? day(expiresAt) : 'Choose date'}</T>
                  </Pressable>
                )}
              </Row>
              {picking && Platform.OS === 'android' ? (
                <DateTimePicker
                  value={expiryDate}
                  mode="date"
                  presentation="dialog"
                  minimumDate={new Date()}
                  onValueChange={(_e, d) => {
                    setExpiresAt(toYmd(d));
                    setPicking(false);
                  }}
                  onDismiss={() => setPicking(false)}
                />
              ) : null}
              {!expiresAt ? <T variant="small" tone="soft">The date printed on the document. You&apos;ll get a reminder before it runs out.</T> : null}
            </Card>
          )}
        </>
      )}

      <Card>
        <T variant="label">The document</T>
        {file ? (
          <Row>
            {file.mimeType.startsWith('image/') ? (
              <Image source={{ uri: file.uri }} style={{ width: 64, height: 64, borderRadius: radius.sm }} />
            ) : (
              <Icon ios="doc.richtext.fill" android="picture_as_pdf" size={40} color={c.accent} />
            )}
            <View style={{ flex: 1 }}>
              <T numberOfLines={1}>{file.name}</T>
              <T variant="small" tone="soft">{(file.size / 1024 / 1024).toFixed(1)} MB</T>
            </View>
            <Pressable onPress={() => setFile(null)} accessibilityRole="button" accessibilityLabel="Remove file">
              <Icon ios="xmark.circle.fill" android="cancel" color={c.textSoft} />
            </Pressable>
          </Row>
        ) : (
          <View style={{ gap: space.sm }}>
            <Button label="Take a photo" icon={{ ios: 'camera.fill', android: 'photo_camera' }} onPress={() => void openCamera()} />
            <Button variant="secondary" label="Choose a file" icon={{ ios: 'folder.fill', android: 'folder' }} onPress={() => void pickFile()} />
          </View>
        )}
      </Card>

      <Button label={mode === 'trip' ? 'Upload paperwork' : 'Send for review'} loading={busy} disabled={!file || !dateOk} onPress={() => void send()} />
    </ScrollView>
  );
}
