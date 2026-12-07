import { useColorScheme, useWindowDimensions } from 'react-native';

/**
 * Muvx Driver palette: the web app's warm cream and obsidian with the
 * terracotta accent, tuned for a cab — high contrast, big targets, a dark
 * mode for night driving that doesn't glare.
 */
const light = {
  bg: '#fbf8f3',
  card: '#fffefb',
  cardAlt: '#f3eee6',
  border: '#e6dfd3',
  text: '#16181d',
  textMuted: '#5f6470',
  textSoft: '#8a8f99',
  accent: '#d9622b',
  accentText: '#ffffff',
  accentSoft: '#fbe9df',
  success: '#2f7d4f',
  successSoft: '#e3f1e8',
  warning: '#a5620c',
  warningSoft: '#fbefd9',
  danger: '#b3261e',
  dangerSoft: '#f9e1df',
};

const dark: typeof light = {
  bg: '#101114',
  card: '#191b20',
  cardAlt: '#22252b',
  border: '#2e3138',
  text: '#f3efe8',
  textMuted: '#a7abb4',
  textSoft: '#7c818b',
  accent: '#e8743d',
  accentText: '#16181d',
  accentSoft: '#3a2418',
  success: '#5fbf86',
  successSoft: '#1c2e23',
  warning: '#e0a24a',
  warningSoft: '#33281a',
  danger: '#ef6b62',
  dangerSoft: '#3a1f1d',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 640;
  const isCompactHeight = height < 680;
  return {
    width,
    height,
    isTablet,
    isCompactHeight,
    contentWidth: isTablet ? 620 : undefined,
    authWidth: isTablet ? 460 : undefined,
  };
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;
export const type = {
  title: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.4 },
  h2: { fontSize: 20, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  label: { fontSize: 15, fontWeight: '600' as const },
  small: { fontSize: 13, fontWeight: '400' as const },
  mono: { fontSize: 15, fontVariant: ['tabular-nums' as const] },
};
