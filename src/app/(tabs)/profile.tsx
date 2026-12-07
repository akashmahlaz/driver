import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { Button, Card, ErrorCard, Icon, Loading, Pill, Row, Screen, T } from '@/components/ui';
import { getMe, getPay, updateMe } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { day, money } from '@/lib/format';
import { stopSharing } from '@/lib/location';
import { setPendingOtp } from '@/lib/prefs';
import { useData } from '@/lib/use-data';
import { radius, space, usePalette } from '@/theme';

const DAY = 86_400_000;

/** Me: driver identity, editable contact & emergency info, compliance dates, and sign out. */
export default function Profile() {
  const c = usePalette();
  const me = useData(getMe);
  const pay = useData(getPay);

  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [saving, setSaving] = useState(false);

  if (!me.data && !me.error) return <Loading />;
  if (!me.data) {
    return (
      <Screen>
        <ErrorCard message={me.error!} onRetry={me.reload} />
      </Screen>
    );
  }
  const d = me.data.driver;
  const initials = `${d.firstName?.[0] ?? ''}${d.lastName?.[0] ?? ''}`.toUpperCase() || 'DR';

  function startEdit() {
    setPhone(d.phone ?? '');
    setEmergencyContact(d.emergencyContact ?? '');
    setEmergencyPhone(d.emergencyPhone ?? '');
    setEditing(true);
  }

  async function saveContact() {
    setSaving(true);
    try {
      await updateMe({
        phone: phone.trim() || null,
        emergencyContact: emergencyContact.trim() || null,
        emergencyPhone: emergencyPhone.trim() || null,
      });
      setEditing(false);
      await me.reload();
    } catch (err) {
      Alert.alert('Could not save', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  }

  function expiry(label: string, iso: string | null) {
    const t = iso ? new Date(iso).getTime() : null;
    const tone = t == null ? 'soft' : t < Date.now() ? 'danger' : t < Date.now() + 30 * DAY ? 'warning' : 'text';
    return (
      <Row style={{ justifyContent: 'space-between' }}>
        <T tone="muted">{label}</T>
        <T tone={tone} variant="mono">{t == null ? 'Not on file' : day(iso)}</T>
      </Row>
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
    <Screen
      onRefresh={() => {
        void me.refresh();
        void pay.refresh();
      }}
      refreshing={me.refreshing || pay.refreshing}
    >
      <Row style={{ gap: space.md, alignItems: 'center' }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: c.accentSoft,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: c.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T variant="h2" tone="accent">{initials}</T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <T variant="title" style={{ fontSize: 24 }}>
              {d.firstName} {d.lastName}
            </T>
            <Pill
              label={d.status.replace(/_/g, ' ').toUpperCase()}
              tone={d.status === 'active' ? 'success' : 'neutral'}
            />
          </Row>
          <T tone="muted" numberOfLines={1}>{me.data.user.email}</T>
        </View>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="label">Fleet & Equipment</T>
          <T variant="small" tone="soft">{me.data.workspace.name}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T tone="muted">Assigned truck</T>
          <T variant="mono">
            {me.data.truck
              ? [me.data.truck.unitNumber, me.data.truck.make, me.data.truck.model].filter(Boolean).join(' · ')
              : 'Not assigned'}
          </T>
        </Row>
        {d.cdlNumber ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T tone="muted">CDL</T>
            <T variant="mono">
              {d.cdlNumber}
              {d.cdlState ? ` · ${d.cdlState}` : ''}
            </T>
          </Row>
        ) : null}
        {expiry('CDL expires', d.cdlExpiry)}
        {expiry('Medical card expires', d.medicalCertExpiry)}
        {(me.data.documents.expired > 0 || me.data.documents.expiringSoon > 0) ? (
          <Button
            size="md"
            variant="secondary"
            label="Update compliance docs"
            icon={{ ios: 'doc.badge.plus', android: 'upload_file' }}
            onPress={() => router.push('/upload')}
          />
        ) : null}
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <T variant="label">Contact & Emergency</T>
          {!editing ? (
            <Pressable onPress={startEdit} hitSlop={10} accessibilityRole="button">
              <T variant="small" tone="accent" style={{ fontWeight: '600' }}>Edit</T>
            </Pressable>
          ) : null}
        </Row>

        {editing ? (
          <View style={{ gap: space.sm }}>
            <TextInput
              placeholder="Phone number"
              placeholderTextColor={c.textSoft}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              style={inputStyle}
            />
            <TextInput
              placeholder="Emergency contact name"
              placeholderTextColor={c.textSoft}
              value={emergencyContact}
              onChangeText={setEmergencyContact}
              style={inputStyle}
            />
            <TextInput
              placeholder="Emergency contact phone"
              placeholderTextColor={c.textSoft}
              keyboardType="phone-pad"
              value={emergencyPhone}
              onChangeText={setEmergencyPhone}
              style={inputStyle}
            />
            <Row style={{ gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button size="md" variant="secondary" label="Cancel" onPress={() => setEditing(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button size="md" label="Save" loading={saving} onPress={() => void saveContact()} />
              </View>
            </Row>
          </View>
        ) : (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <T tone="muted">Phone</T>
              <T variant="mono" tone={d.phone ? 'text' : 'soft'}>{d.phone || 'Not set'}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <T tone="muted">Emergency contact</T>
              <T tone={d.emergencyContact ? 'text' : 'soft'}>{d.emergencyContact || 'Not set'}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <T tone="muted">Emergency phone</T>
              <T variant="mono" tone={d.emergencyPhone ? 'text' : 'soft'}>{d.emergencyPhone || 'Not set'}</T>
            </Row>
          </>
        )}
      </Card>

      <Pressable
        onPress={() => router.navigate('/pay')}
        android_ripple={{ color: 'rgba(217,98,43,0.12)', borderless: false }}
        accessibilityRole="button"
      >
        <Card>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Row>
              <Icon ios="banknote.fill" android="payments" color={c.accent} />
              <View>
                <T variant="label">Pay & Settlements</T>
                <T variant="small" tone="muted">
                  {pay.data ? `YTD ${money(pay.data.yearToDate, pay.data.currency)}` : 'View pay stubs'}
                </T>
              </View>
            </Row>
            <Icon ios="chevron.right" android="chevron_right" color={c.textSoft} size={18} />
          </Row>
        </Card>
      </Pressable>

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
                await GoogleSignin.signOut().catch(() => undefined);
                await setPendingOtp(null);
                await authClient.signOut();
              },
            },
          ])
        }
      />
    </Screen>
  );
}
