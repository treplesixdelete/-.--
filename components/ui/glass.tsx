import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

export const glassTokens = {
  ink: '#111315',
  inkSecondary: 'rgba(17, 19, 21, 0.56)',
  inkMuted: 'rgba(17, 19, 21, 0.40)',
  hairline: 'rgba(17, 19, 21, 0.07)',
  accent: '#F47A35',
  accentBright: '#FF9B63',
  accentSoft: 'rgba(244, 122, 53, 0.14)',
  success: '#168A5B',
  successSoft: 'rgba(22, 138, 91, 0.13)',
  danger: '#D9383E',
  dangerSoft: 'rgba(217, 56, 62, 0.11)',
  info: '#2563EB',
  infoSoft: 'rgba(37, 99, 235, 0.12)',
} as const;

export type GlassTone = 'light' | 'subtle' | 'dark' | 'accent';
export type StatusTone = 'primary' | 'info' | 'success' | 'neutral' | 'danger';

/**
 * Неподвижный атмосферный фон для стеклянных карточек.
 * Скролл проходит поверх него, благодаря чему полупрозрачное стекло «живёт» при движении.
 */
export function GlassBackdrop() {
  return (
    <View style={styles.backdrop} pointerEvents="none">
      {/* Пять мягких цветовых пятен для глубины под стеклом */}
      <View style={styles.blobTopRight} />
      <View style={styles.blobTopLeft} />
      <View style={styles.blobMidRight} />
      <View style={styles.blobBottomLeft} />
      <View style={styles.blobPearl} />

      {/* Тонкие топографические кольца — лёгкий намёк на карту */}
      <View style={[styles.topoRing, styles.topoRingSm]} />
      <View style={[styles.topoRing, styles.topoRingLg]} />
      <View style={[styles.topoRing, styles.topoRingBottom]} />
    </View>
  );
}

/** Стеклянная карточка (без backgroundColor и elevation, чтобы не было серой грязи на Android) */
export function GlassCard({
  children,
  tone = 'light',
  radius = 24,
  style,
}: {
  children: ReactNode;
  tone?: GlassTone;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.cardBase, toneStyles[tone], { borderRadius: radius }, style]}>{children}</View>;
}

/** Круглая стеклянная кнопка для шапки */
export function GlassIconButton({
  icon,
  onPress,
  color = glassTokens.ink,
  size = 20,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  color?: string;
  size?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
    >
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

/** Миниатюрный тёмный счётчик */
export function CountPill({ value }: { value: number }) {
  return (
    <View style={styles.countPill}>
      <Text style={styles.countPillText}>{value}</Text>
    </View>
  );
}

const statusPalette: Record<StatusTone, { bg: string; dot: string; text: string }> = {
  primary: { bg: glassTokens.accentSoft, dot: glassTokens.accent, text: '#C95716' },
  info: { bg: glassTokens.infoSoft, dot: glassTokens.info, text: '#1D4ED8' },
  success: { bg: glassTokens.successSoft, dot: glassTokens.success, text: '#117049' },
  neutral: { bg: 'rgba(17, 19, 21, 0.06)', dot: 'rgba(17, 19, 21, 0.38)', text: glassTokens.inkSecondary },
  danger: { bg: glassTokens.dangerSoft, dot: glassTokens.danger, text: glassTokens.danger },
};

/** Полупрозрачная пилюля статуса с цветной точкой */
export function StatusPill({ text, tone = 'neutral' }: { text: string; tone?: StatusTone }) {
  const palette = statusPalette[tone];
  return (
    <View style={[styles.statusPill, { backgroundColor: palette.bg }]}>
      <View style={[styles.statusDot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.statusText, { color: palette.text }]}>{text}</Text>
    </View>
  );
}

const toneStyles = StyleSheet.create({
  light: {
    borderColor: 'rgba(255, 255, 255, 0.80)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.68)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.40)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.85)', inset: true },
      { offsetX: 0, offsetY: 10, blurRadius: 28, color: 'rgba(17, 19, 21, 0.07)' },
    ],
  },
  subtle: {
    borderColor: 'rgba(255, 255, 255, 0.64)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.48)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.26)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.65)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 18, color: 'rgba(17, 19, 21, 0.04)' },
    ],
  },
  dark: {
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(17, 19, 22, 0.92)', positions: ['0%'] },
          { color: 'rgba(33, 37, 43, 0.82)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.22)', inset: true },
      { offsetX: 0, offsetY: 18, blurRadius: 36, color: 'rgba(15, 17, 20, 0.24)' },
    ],
  },
  accent: {
    borderColor: 'rgba(244, 122, 53, 0.36)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.20)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.56)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.75)', inset: true },
      { offsetX: 0, offsetY: 10, blurRadius: 24, color: 'rgba(244, 122, 53, 0.10)' },
    ],
  },
});

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '160deg',
        colorStops: [
          { color: '#F2EEE9', positions: ['0%'] },
          { color: '#E5E1DA', positions: ['48%'] },
          { color: '#D2CFC8', positions: ['100%'] },
        ],
      },
    ],
  },
  blobTopRight: {
    position: 'absolute',
    width: 420,
    height: 420,
    top: -80,
    right: -120,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(26, 30, 35, 0.34)', positions: ['0%'] },
          { color: 'rgba(26, 30, 35, 0.12)', positions: ['55%'] },
          { color: 'rgba(26, 30, 35, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobTopLeft: {
    position: 'absolute',
    width: 380,
    height: 380,
    top: 40,
    left: -130,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.24)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0.08)', positions: ['52%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobMidRight: {
    position: 'absolute',
    width: 440,
    height: 440,
    top: 300,
    right: -120,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(48, 54, 49, 0.28)', positions: ['0%'] },
          { color: 'rgba(48, 54, 49, 0.09)', positions: ['58%'] },
          { color: 'rgba(48, 54, 49, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobBottomLeft: {
    position: 'absolute',
    width: 380,
    height: 380,
    bottom: -60,
    left: -100,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(218, 134, 82, 0.20)', positions: ['0%'] },
          { color: 'rgba(218, 134, 82, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobPearl: {
    position: 'absolute',
    width: 320,
    height: 320,
    top: -40,
    left: 60,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(255, 253, 250, 0.72)', positions: ['0%'] },
          { color: 'rgba(255, 253, 250, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  topoRing: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(17, 19, 21, 0.055)',
  },
  topoRingSm: { width: 340, height: 340, borderRadius: 170, top: -120, right: -140 },
  topoRingLg: { width: 480, height: 480, borderRadius: 240, top: -190, right: -210 },
  topoRingBottom: { width: 300, height: 300, borderRadius: 150, bottom: 50, left: -150 },

  cardBase: { borderWidth: 1 },

  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.80)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.72)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.42)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.85)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 16, color: 'rgba(17, 19, 21, 0.06)' },
    ],
  },
  iconBtnPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.85,
  },

  countPill: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    backgroundColor: glassTokens.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },

  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
