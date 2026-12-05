import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PagerView, type PagerViewRef } from '@expo/ui/community/pager-view';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Button, Icon, T } from '@/components/ui';
import { setPref } from '@/lib/prefs';
import { radius, space, usePalette } from '@/theme';

const SLIDES: { ios: SFSymbol; android: string; title: string; body: string }[] = [
  {
    ios: 'mappin.and.ellipse',
    android: 'pin_drop',
    title: 'Your next stop, first',
    body: 'Today shows where to drive now, with directions, the site phone and the pickup or delivery number.',
  },
  {
    ios: 'checkmark.circle.fill',
    android: 'task_alt',
    title: 'Check in with one tap',
    body: 'Tap Check in when you arrive and Check out when you leave. Dispatch sees it straight away, no calls needed.',
  },
  {
    ios: 'location.fill',
    android: 'my_location',
    title: 'Share where the truck is',
    body: 'Turn on location sharing and dispatch can follow the load. You can switch it off any time.',
  },
  {
    ios: 'doc.viewfinder.fill',
    android: 'document_scanner',
    title: 'Documents and pay in your pocket',
    body: 'Photograph your licence or medical card to send it for review, and see your pay stubs.',
  },
];

/** First launch only: four short slides, then sign in. */
export default function Onboarding() {
  const c = usePalette();
  const pager = useRef<PagerViewRef>(null);
  const [page, setPage] = useState(0);
  const last = page === SLIDES.length - 1;

  const finish = () => void setPref('onboarded', true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xl, height: 48 }}>
        <T variant="label" tone="accent">Muvx Driver</T>
        {!last ? (
          <Pressable onPress={finish} accessibilityRole="button" hitSlop={12}>
            <T variant="label" tone="muted">Skip</T>
          </Pressable>
        ) : null}
      </View>

      <PagerView ref={pager} style={{ flex: 1 }} initialPage={0} onPageSelected={(e) => setPage(e.nativeEvent.position)}>
        {SLIDES.map((s) => (
          <View key={s.title} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.xl, gap: space.xl }}>
            <View
              style={{
                width: 120,
                height: 120,
                borderRadius: radius.lg + 8,
                backgroundColor: c.accentSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon ios={s.ios} android={s.android} size={56} color={c.accent} />
            </View>
            <View style={{ gap: space.md }}>
              <T variant="title">{s.title}</T>
              <T tone="muted" style={{ fontSize: 17, lineHeight: 24 }}>{s.body}</T>
            </View>
          </View>
        ))}
      </PagerView>

      <View style={{ padding: space.xl, gap: space.xl }}>
        <View style={{ flexDirection: 'row', gap: space.sm }} accessibilityLabel={`Page ${page + 1} of ${SLIDES.length}`}>
          {SLIDES.map((s, i) => (
            <View key={s.title} style={{ height: 8, width: i === page ? 24 : 8, borderRadius: 4, backgroundColor: i === page ? c.accent : c.border }} />
          ))}
        </View>
        <Button label={last ? 'Get started' : 'Next'} onPress={() => (last ? finish() : pager.current?.setPage(page + 1))} />
      </View>
    </SafeAreaView>
  );
}
