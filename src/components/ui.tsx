import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ContainedLoadingIndicator,
  FilterChip,
  FlowRow,
  Host as ComposeHost,
  Text as ComposeText,
} from '@expo/ui/jetpack-compose';
import { SymbolView } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';
import * as Haptics from 'expo-haptics';
import { useNetworkState } from 'expo-network';

import { radius, space, type, usePalette, useResponsive } from '@/theme';

/** An icon from SF Symbols on iOS and Material Symbols on Android. */
export function Icon({ ios, android, size = 20, color }: { ios: SFSymbol; android: string; size?: number; color?: string }) {
  const c = usePalette();
  return (
    <SymbolView
      name={{ ios, android: android as never, web: android as never }}
      size={size}
      tintColor={color ?? c.text}
      fallback={<View style={{ width: size, height: size }} />}
    />
  );
}

/** A thin bar when the phone has no internet, so a driver knows why nothing updates. */
export function OfflineBar() {
  const c = usePalette();
  const net = useNetworkState();
  if (net.isInternetReachable !== false && net.isConnected !== false) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, backgroundColor: c.warningSoft }}>
      <Icon ios="wifi.slash" android="wifi_off" size={16} color={c.warning} />
      <Text style={[type.small, { color: c.warning, flex: 1 }]}>No internet. Showing what was last loaded.</Text>
    </View>
  );
}

export function Screen({
  children,
  refreshing,
  onRefresh,
  scroll = true,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
}) {
  const c = usePalette();
  const { contentWidth } = useResponsive();
  if (!scroll) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
        <OfflineBar />
        {children}
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <OfflineBar />
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingBottom: 120,
          gap: space.lg,
          width: '100%',
          maxWidth: contentWidth,
          alignSelf: 'center',
        }}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.accent} /> : undefined}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function T({
  children,
  variant = 'body',
  tone = 'text',
  style,
  numberOfLines,
  accessibilityRole,
}: {
  children: ReactNode;
  variant?: keyof typeof type;
  tone?: 'text' | 'muted' | 'soft' | 'accent' | 'success' | 'warning' | 'danger' | 'onAccent';
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  accessibilityRole?: 'header' | 'text';
}) {
  const c = usePalette();
  const color = {
    text: c.text,
    muted: c.textMuted,
    soft: c.textSoft,
    accent: c.accent,
    success: c.success,
    warning: c.warning,
    danger: c.danger,
    onAccent: c.accentText,
  }[tone];
  return (
    <Text
      numberOfLines={numberOfLines}
      accessibilityRole={accessibilityRole ?? (variant === 'title' ? 'header' : undefined)}
      maxFontSizeMultiplier={variant === 'title' ? 1.6 : 2}
      style={[type[variant], { color }, style]}
    >
      {children}
    </Text>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = usePalette();
  return (
    <View style={[{ backgroundColor: c.card, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border, padding: space.lg, gap: space.md }, style]}>
      {children}
    </View>
  );
}

/** Big, thumb-friendly button (56 pt tall for the primary). Light haptic on press. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  size = 'lg',
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: { ios: SFSymbol; android: string };
  loading?: boolean;
  disabled?: boolean;
  size?: 'lg' | 'md';
}) {
  const c = usePalette();
  const bg = { primary: c.accent, secondary: c.cardAlt, ghost: 'transparent', danger: c.dangerSoft }[variant];
  const fg = { primary: c.accentText, secondary: c.text, ghost: c.accent, danger: c.danger }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      android_ripple={{ color: variant === 'primary' ? 'rgba(255,255,255,0.22)' : 'rgba(217,98,43,0.14)', borderless: false }}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => ({
        height: size === 'lg' ? 56 : 44,
        paddingHorizontal: space.lg,
        borderRadius: radius.pill,
        backgroundColor: bg,
        borderWidth: variant === 'secondary' ? StyleSheet.hairlineWidth : 0,
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: space.sm,
        opacity: off ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon {...icon} color={fg} size={18} /> : null}
      <Text style={[type.label, { color: fg, fontSize: size === 'lg' ? 17 : 15 }]}>{label}</Text>
    </Pressable>
  );
}

export function FilterChips<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const c = usePalette();
  const scheme = useColorScheme();
  if (Platform.OS === 'android') {
    return (
      <ComposeHost matchContents={{ vertical: true }} seedColor={c.accent} colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
        <FlowRow horizontalArrangement={{ spacedBy: 8 }} verticalArrangement={{ spacedBy: 8 }}>
          {items.map((item) => (
            <FilterChip
              key={item.value}
              selected={value === item.value}
              onClick={() => onChange(item.value)}
            >
              <FilterChip.Label>
                <ComposeText>{item.label}</ComposeText>
              </FilterChip.Label>
            </FilterChip>
          ))}
        </FlowRow>
      </ComposeHost>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {items.map((item) => {
        const selected = value === item.value;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(item.value)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: radius.pill,
              backgroundColor: selected ? c.accent : c.cardAlt,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: selected ? c.accent : c.border,
            }}
          >
            <T variant="small" style={{ fontWeight: '600', color: selected ? c.accentText : c.text }}>
              {item.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Pill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' }) {
  const c = usePalette();
  const map = {
    neutral: [c.cardAlt, c.textMuted],
    accent: [c.accentSoft, c.accent],
    success: [c.successSoft, c.success],
    warning: [c.warningSoft, c.warning],
    danger: [c.dangerSoft, c.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

export function Loading() {
  const c = usePalette();
  const scheme = useColorScheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
      {Platform.OS === 'android' ? (
        <ComposeHost matchContents seedColor={c.accent} colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
          <ContainedLoadingIndicator color={c.accent} containerColor={c.accentSoft} />
        </ComposeHost>
      ) : (
        <ActivityIndicator color={c.accent} size="large" />
      )}
    </View>
  );
}

export function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card>
      <T variant="label">Couldn&apos;t load this</T>
      <T tone="muted">{message}</T>
      <Button label="Try again" variant="secondary" size="md" onPress={onRetry} />
    </Card>
  );
}

export function Empty({ title, body, icon }: { title: string; body: string; icon: { ios: SFSymbol; android: string } }) {
  const c = usePalette();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xxl }}>
      <Icon {...icon} size={32} color={c.textSoft} />
      <T variant="label">{title}</T>
      <T tone="muted" style={{ textAlign: 'center' }}>{body}</T>
    </Card>
  );
}
