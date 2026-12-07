import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, type ImageSource } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { PagerView, type PagerViewRef } from '@expo/ui/community/pager-view';

import { Button, T } from '@/components/ui';
import { setPref } from '@/lib/prefs';
import { radius, space, usePalette, useResponsive } from '@/theme';

const SLIDES: { image: ImageSource; eyebrow: string; title: string; body: string }[] = [
  {
    image: require('../../assets/images/onboarding-trips.png'),
    eyebrow: 'DISPATCH & STOPS',
    title: 'Your next stop, clear from the cab',
    body: 'See pickup and delivery windows, site contacts, and route miles — then check in or out with one tap.',
  },
  {
    image: require('../../assets/images/onboarding-docs.png'),
    eyebrow: 'BOL & POD SCANNER',
    title: 'Scan paperwork in seconds',
    body: 'Snap a photo of your signed BOL, POD, or CDL right from the cab so dispatch and billing never wait.',
  },
  {
    image: require('../../assets/images/onboarding-expenses.png'),
    eyebrow: 'TRIP EXPENSES',
    title: 'Log fuel, tolls, and lumpers',
    body: 'Attach receipts and claim trip expenses on the spot so nothing gets lost between runs.',
  },
  {
    image: require('../../assets/images/onboarding-pay.png'),
    eyebrow: 'SETTLEMENTS',
    title: 'Every mile and paystub, itemized',
    body: 'Track completed loads, approved reimbursements, and weekly driver settlements in one place.',
  },
];

export default function Onboarding() {
  const c = usePalette();
  const { height, isCompactHeight, isTablet } = useResponsive();
  const pager = useRef<PagerViewRef>(null);
  const [page, setPage] = useState(0);
  const last = page === SLIDES.length - 1;
  const maxWidth = isTablet ? 520 : undefined;
  const maxImageHeight = Math.round(height * (isCompactHeight ? 0.34 : 0.42));

  const done = () => void setPref('onboarded', true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, paddingHorizontal: space.lg, paddingVertical: space.md }}>
      <View style={{ flex: 1, width: '100%', maxWidth, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Image
            source={require('../../assets/images/icon.png')}
            style={{ width: 32, height: 32, borderRadius: 9, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}
            contentFit="cover"
          />
          <T variant="label" style={{ letterSpacing: -0.2 }}>Muvx Driver</T>
        </View>
        {!last ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void Haptics.selectionAsync();
              done();
            }}
            hitSlop={12}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: radius.pill,
              backgroundColor: c.cardAlt,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: c.border,
            }}
          >
            <T variant="small" tone="muted" style={{ fontWeight: '600' }}>Skip</T>
          </Pressable>
        ) : (
          <View style={{ width: 56 }} />
        )}
      </View>

      <PagerView
        ref={pager}
        style={{ flex: 1 }}
        initialPage={0}
        onPageSelected={(e) => setPage(e.nativeEvent.position)}
      >
        {SLIDES.map((s) => (
          <View key={s.eyebrow} style={{ flex: 1, justifyContent: 'center', gap: isCompactHeight ? space.md : space.xl, paddingVertical: space.xs }}>
            <View
              style={{
                width: '100%',
                aspectRatio: 4 / 3,
                maxHeight: maxImageHeight,
                alignSelf: 'center',
                borderRadius: radius.lg,
                overflow: 'hidden',
                backgroundColor: '#101114',
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: c.border,
              }}
            >
              <Image source={s.image} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} />
            </View>

            <View style={{ gap: space.sm }}>
              <T variant="small" tone="accent" style={{ fontWeight: '700', letterSpacing: 1 }}>
                {s.eyebrow}
              </T>
              <T variant="title">{s.title}</T>
              <T tone="muted" style={{ lineHeight: 24 }}>{s.body}</T>
            </View>
          </View>
        ))}
      </PagerView>

      <View style={{ gap: space.lg, paddingBottom: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {SLIDES.map((_, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Slide ${i + 1}`}
                onPress={() => pager.current?.setPage(i)}
                hitSlop={8}
                style={{
                  width: i === page ? 28 : 8,
                  height: 8,
                  borderRadius: radius.pill,
                  backgroundColor: i === page ? c.accent : c.border,
                }}
              />
            ))}
          </View>
          <T variant="mono" tone="soft" style={{ fontSize: 13 }}>
            0{page + 1} / 0{SLIDES.length}
          </T>
        </View>

        <Button
          label={last ? 'Get started' : 'Continue'}
          onPress={() => (last ? done() : pager.current?.setPage(page + 1))}
        />
      </View>
      </View>
    </SafeAreaView>
  );
}
