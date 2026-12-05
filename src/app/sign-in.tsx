import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { Button, Icon, T } from '@/components/ui';
import { authClient } from '@/lib/auth-client';
import { radius, space, usePalette } from '@/theme';

const RESEND_AFTER = 30;

/**
 * Sign in with a 6-digit code sent to the email the dispatcher invited.
 * No password: nothing to remember or reset on the road.
 */
export default function SignIn() {
  const c = usePalette();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<ComponentRef<typeof TextInput>>(null);

  const cleanEmail = email.trim().toLowerCase();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      const res = await authClient.emailOtp.sendVerificationOtp({ email: cleanEmail, type: 'sign-in' });
      if (res.error) {
        setError(res.error.message || "We couldn't send a code. Try again.");
        return;
      }
      setStep('code');
      setCode('');
      setWait(RESEND_AFTER);
      setTimeout(() => codeRef.current?.focus(), 300);
    } catch {
      setError("Can't reach Muvx. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(otp: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await authClient.signIn.emailOtp({ email: cleanEmail, otp });
      if (res.error) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(res.error.message || 'That code is wrong or expired.');
        setCode('');
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setError("Can't reach Muvx. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  function onCode(v: string) {
    const digits = v.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !busy) void verify(digits);
  }

  const input = {
    height: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    paddingHorizontal: space.lg,
    fontSize: 17,
    color: c.text,
  } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.xl }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.sm }}>
            <View style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios={step === 'email' ? 'envelope.fill' : 'lock.fill'} android={step === 'email' ? 'mail' : 'lock'} size={26} color={c.accentText} />
            </View>
            <T variant="title" accessibilityRole="header">{step === 'email' ? 'Sign in' : 'Enter your code'}</T>
            <T tone="muted">
              {step === 'email'
                ? "Use the email your dispatcher invited. We'll send you a 6-digit code."
                : `We sent a 6-digit code to ${cleanEmail}. It works for 10 minutes.`}
            </T>
          </View>

          {step === 'email' ? (
            <View style={{ gap: space.md }}>
              <TextInput
                style={input}
                placeholder="you@company.com"
                placeholderTextColor={c.textSoft}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="send"
                accessibilityLabel="Email"
                autoFocus
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={() => emailOk && void sendCode()}
              />
              {error ? <T tone="danger">{error}</T> : null}
              <Button label="Send code" loading={busy} disabled={!emailOk} onPress={() => void sendCode()} />
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              <Pressable onPress={() => codeRef.current?.focus()} accessibilityLabel="Code" style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'center' }}>
                {Array.from({ length: 6 }).map((_, i) => {
                  const active = i === code.length && !busy;
                  return (
                    <View
                      key={i}
                      style={{
                        flex: 1,
                        maxWidth: 52,
                        height: 60,
                        borderRadius: radius.sm,
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? c.accent : error ? c.danger : c.border,
                        backgroundColor: c.card,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <T variant="h2" style={{ fontVariant: ['tabular-nums'] }}>{code[i] ?? ''}</T>
                    </View>
                  );
                })}
              </Pressable>
              {/* One hidden field drives the six boxes, so iOS and Android can autofill the code from the email or SMS bar. */}
              <TextInput
                ref={codeRef}
                value={code}
                onChangeText={onCode}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                autoFocus
                caretHidden
                style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
              />
              {error ? <T tone="danger">{error}</T> : null}
              <Button label="Sign in" loading={busy} disabled={code.length !== 6} onPress={() => void verify(code)} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Button
                  variant="ghost"
                  size="md"
                  label="Change email"
                  onPress={() => {
                    setStep('email');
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
