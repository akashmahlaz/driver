import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Host as ComposeHost,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text as ComposeText,
} from '@expo/ui/jetpack-compose';
import { Image } from 'expo-image';
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { Button, Icon, T } from '@/components/ui';
import { authClient } from '@/lib/auth-client';
import { GOOGLE_WEB_CLIENT_ID } from '@/lib/config';
import { setPendingOtp, usePrefs } from '@/lib/prefs';
import { radius, space, type, usePalette, useResponsive } from '@/theme';

type AuthMode = 'otp' | 'password';

let googleConfigured = false;
function ensureGoogleConfigured() {
  if (googleConfigured) return;
  GoogleSignin.configure({
    ...(GOOGLE_WEB_CLIENT_ID ? { webClientId: GOOGLE_WEB_CLIENT_ID } : {}),
    offlineAccess: false,
  });
  googleConfigured = true;
}

function initialWaitSeconds(sentAt?: number): number {
  if (!sentAt) return 0;
  const elapsed = Math.floor((Date.now() - sentAt) / 1000);
  return Math.max(0, 30 - elapsed);
}

export default function SignIn() {
  const c = usePalette();
  const scheme = useColorScheme();
  const { authWidth } = useResponsive();
  const prefs = usePrefs();
  const pendingOtp = prefs?.pendingOtp ?? null;

  const [mode, setMode] = useState<AuthMode>('otp');
  const [step, setStep] = useState<'email' | 'code'>(pendingOtp ? 'code' : 'email');
  const [email, setEmail] = useState(pendingOtp?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(() => initialWaitSeconds(pendingOtp?.sentAt));
  const codeRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    ensureGoogleConfigured();
  }, []);

  // Restore persisted OTP step if prefs hydrate after initial mount.
  useEffect(() => {
    if (pendingOtp && step !== 'code') {
      setEmail(pendingOtp.email);
      setStep('code');
      setWait(initialWaitSeconds(pendingOtp.sentAt));
    }
  }, [pendingOtp, step]);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function sendCode() {
    const clean = email.trim().toLowerCase();
    if (!clean.includes('@')) {
      setError('Enter the email your dispatcher invited.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.emailOtp.sendVerificationOtp({
      email: clean,
      type: 'sign-in',
    });
    setBusy(false);
    if (err) {
      setError(err.message || "Couldn't send the code. Check your email or try password.");
      return;
    }
    const sentAt = Date.now();
    setEmail(clean);
    setCode('');
    setStep('code');
    setWait(30);
    await setPendingOtp({ email: clean, sentAt });
    setTimeout(() => codeRef.current?.focus(), 100);
  }

  async function verifyOtp(digits: string) {
    if (digits.length !== 6) return;
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.signIn.emailOtp({
      email: email.trim().toLowerCase(),
      otp: digits,
    });
    setBusy(false);
    if (err) {
      setCode('');
      setError(err.message || 'Wrong code. Try again.');
      return;
    }
    await setPendingOtp(null);
  }

  async function signInPassword() {
    const clean = email.trim().toLowerCase();
    if (!clean.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.signIn.email({
      email: clean,
      password,
    });
    setBusy(false);
    if (err) {
      setError(err.message || 'Incorrect email or password.');
      return;
    }
    await setPendingOtp(null);
  }

  async function signInWithGoogle() {
    setGoogleBusy(true);
    setError(null);
    try {
      ensureGoogleConfigured();
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (response.type !== 'success') {
        setGoogleBusy(false);
        return;
      }
      const idToken = response.data.idToken;
      if (!idToken) {
        setGoogleBusy(false);
        setError('Google Sign-In needs the Web Client ID configured for this build.');
        return;
      }
      const { error: err } = await authClient.signIn.social({
        provider: 'google',
        idToken: { token: idToken },
      });
      setGoogleBusy(false);
      if (err) {
        setError(err.message || 'Google sign-in failed. Try email or contact dispatch.');
        return;
      }
      await setPendingOtp(null);
    } catch (e: unknown) {
      setGoogleBusy(false);
      const err = e as { code?: string; message?: string };
      if (err?.code === statusCodes.SIGN_IN_CANCELLED) return;
      if (err?.code === statusCodes.IN_PROGRESS) return;
      if (err?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        setError('Google Play Services is not available on this device.');
        return;
      }
      setError(err?.message || 'Could not complete Google Sign-In.');
    }
  }

  function onCodeChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6) void verifyOtp(digits);
  }

  const inputStyle = {
    height: 54,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: c.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
    color: c.text,
    fontSize: 16,
  } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            padding: space.lg,
            gap: space.xl,
            width: '100%',
            maxWidth: authWidth,
            alignSelf: 'center',
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xs }}>
              <Image
                source={require('../../assets/images/icon.png')}
                style={{ width: 40, height: 40, borderRadius: 11, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}
                contentFit="cover"
              />
              <T variant="small" tone="accent" style={{ fontWeight: '700', letterSpacing: 0.8 }}>
                MUVX DRIVER
              </T>
            </View>
            <T variant="title">
              {step === 'code' ? 'Enter your 6-digit code' : 'Sign in to Muvx'}
            </T>
            <T tone="muted">
              {step === 'code'
                ? `We sent a sign-in code to ${email}. Switching to Gmail will keep this screen ready.`
                : 'Use your fleet email with a one-time code, password, or Google.'}
            </T>
          </View>

          {step === 'email' ? (
            <View style={{ gap: space.md }}>
              {Platform.OS === 'android' ? (
                <ComposeHost matchContents={{ vertical: true }} seedColor={c.accent} colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
                  <SingleChoiceSegmentedButtonRow>
                    {([
                      { key: 'otp', label: 'Email code' },
                      { key: 'password', label: 'Password' },
                    ] as const).map((tab) => (
                      <SegmentedButton
                        key={tab.key}
                        selected={mode === tab.key}
                        onClick={() => {
                          setMode(tab.key);
                          setError(null);
                        }}
                      >
                        <SegmentedButton.Label>
                          <ComposeText>{tab.label}</ComposeText>
                        </SegmentedButton.Label>
                      </SegmentedButton>
                    ))}
                  </SingleChoiceSegmentedButtonRow>
                </ComposeHost>
              ) : (
                <View
                  style={{
                    flexDirection: 'row',
                    padding: 4,
                    borderRadius: radius.pill,
                    backgroundColor: c.cardAlt,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: c.border,
                  }}
                >
                  {([
                    { key: 'otp', label: 'Email code' },
                    { key: 'password', label: 'Password' },
                  ] as const).map((tab) => {
                    const active = mode === tab.key;
                    return (
                      <Pressable
                        key={tab.key}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          setMode(tab.key);
                          setError(null);
                        }}
                        style={{
                          flex: 1,
                          height: 38,
                          borderRadius: radius.pill,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: active ? c.card : 'transparent',
                        }}
                      >
                        <T variant="small" style={{ fontWeight: '600', color: active ? c.text : c.textMuted }}>
                          {tab.label}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="driver@fleet.com"
                placeholderTextColor={c.textSoft}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType={mode === 'password' ? 'next' : 'go'}
                onSubmitEditing={() => {
                  if (mode === 'otp') void sendCode();
                }}
                style={inputStyle}
              />

              {mode === 'password' ? (
                <View style={{ position: 'relative', justifyContent: 'center' }}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor={c.textSoft}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="go"
                    onSubmitEditing={() => void signInPassword()}
                    style={[inputStyle, { paddingRight: 52 }]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={10}
                    style={{ position: 'absolute', right: 16 }}
                  >
                    <Icon
                      ios={showPassword ? 'eye.slash' : 'eye'}
                      android={showPassword ? 'visibility_off' : 'visibility'}
                      size={20}
                      color={c.textMuted}
                    />
                  </Pressable>
                </View>
              ) : null}

              {error ? <T tone="danger" variant="small">{error}</T> : null}

              <Button
                label={mode === 'otp' ? 'Send code' : 'Sign in'}
                loading={busy}
                disabled={googleBusy}
                onPress={() => (mode === 'otp' ? void sendCode() : void signInPassword())}
              />

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.xs }}>
                <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
                <T variant="small" tone="soft">or</T>
                <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
              </View>

              <Button
                variant="secondary"
                label="Continue with Google"
                loading={googleBusy}
                disabled={busy}
                icon={{ ios: 'globe', android: 'account_circle' }}
                onPress={() => void signInWithGoogle()}
              />
            </View>
          ) : (
            <View style={{ gap: space.lg }}>
              <Pressable onPress={() => codeRef.current?.focus()} style={{ flexDirection: 'row', gap: space.sm }}>
                {Array.from({ length: 6 }, (_, i) => {
                  const char = code[i] ?? '';
                  const active = i === code.length;
                  return (
                    <View
                      key={i}
                      style={{
                        flex: 1,
                        height: 62,
                        borderRadius: radius.md,
                        backgroundColor: c.card,
                        borderWidth: active ? 2 : StyleSheet.hairlineWidth,
                        borderColor: active ? c.accent : c.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <T style={[type.title, { fontSize: 24, fontVariant: ['tabular-nums'] }]}>{char}</T>
                    </View>
                  );
                })}
              </Pressable>
              <TextInput
                ref={codeRef}
                value={code}
                onChangeText={onCodeChange}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                autoFocus
                caretHidden
                style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
              />
              {error ? <T tone="danger" variant="small">{error}</T> : null}
              <Button label="Verify & sign in" loading={busy} disabled={code.length !== 6} onPress={() => void verifyOtp(code)} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Button
                  variant="ghost"
                  size="md"
                  label="Change email"
                  onPress={() => {
                    void setPendingOtp(null);
                    setStep('email');
                    setCode('');
                    setError(null);
                  }}
                />
                <Button
                  variant="ghost"
                  size="md"
                  label={wait > 0 ? `Resend in ${wait}s` : 'Resend code'}
                  disabled={wait > 0 || busy}
                  onPress={() => void sendCode()}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
