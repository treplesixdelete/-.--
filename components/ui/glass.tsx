import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, useWindowDimensions, View, ViewStyle } from 'react-native';

export const glassTokens = {
  ink: '#111315',
  inkSecondary: 'rgba(17, 19, 21, 0.66)',
  inkMuted: 'rgba(17, 19, 21, 0.46)',
  hairline: 'rgba(17, 19, 21, 0.09)',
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

export const formatCoins = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/**
 * Неподвижный атмосферный фон для стеклянных карточек.
 * Масштабируется под телефон и планшет, чтобы мягкие контрастные пятна
 * и тонкие кольца проходили прямо под стеклянными поверхностями.
 */
export function GlassBackdrop() {
  const { width, height } = useWindowDimensions();
  const base = Math.max(width, height);

  const s1 = base * 0.56;
  const s2 = base * 0.64;
  const s3 = base * 0.54;
  const s4 = base * 0.5;
  const s5 = base * 0.46;

  const r1 = base * 0.42;
  const r2 = base * 0.58;
  const r3 = base * 0.36;
  const ringTop = height * 0.06;
  const ringRight = width * 0.06;
  const ringDiff = (r2 - r1) / 2;

  return (
    <View style={styles.backdrop} pointerEvents="none">
      {/* Пять насыщенных мягких пятен — дают стеклу заметную глубину */}
      <View style={[styles.blobAmberTop, { width: s1, height: s1, top: height * 0.02, left: width * 0.04 }]} />
      <View style={[styles.blobCharcoalMid, { width: s2, height: s2, top: height * 0.16, right: -width * 0.04 }]} />
      <View style={[styles.blobAmberBottom, { width: s3, height: s3, bottom: -height * 0.1, left: width * 0.08 }]} />
      <View style={[styles.blobSlateBottom, { width: s4, height: s4, bottom: -height * 0.14, right: width * 0.18 }]} />
      <View style={[styles.blobPearlTop, { width: s5, height: s5, top: -height * 0.12, left: width * 0.28 }]} />

      {/* Тонкие топографические кольца, приглушающиеся под стеклом */}
      <View
        style={[
          styles.topoRingDark,
          { width: r1, height: r1, borderRadius: r1 / 2, top: ringTop, right: ringRight },
        ]}
      />
      <View
        style={[
          styles.topoRingDark,
          {
            width: r2,
            height: r2,
            borderRadius: r2 / 2,
            top: ringTop - ringDiff,
            right: ringRight - ringDiff,
          },
        ]}
      />
      <View
        style={[
          styles.topoRingAccent,
          { width: r3, height: r3, borderRadius: r3 / 2, bottom: height * 0.06, left: width * 0.08 },
        ]}
      />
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
  size,
  compact = false,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  color?: string;
  size?: number;
  compact?: boolean;
}) {
  const iconSize = size ?? (compact ? 17 : 20);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconBtn,
        compact && styles.iconBtnCompact,
        pressed && styles.iconBtnPressed,
      ]}
    >
      <Ionicons name={icon} size={iconSize} color={color} />
    </Pressable>
  );
}

/** Миниатюрный тёмный счётчик */
export function CountPill({ value, compact = false }: { value: number; compact?: boolean }) {
  return (
    <View style={[styles.countPill, compact && styles.countPillCompact]}>
      <Text style={[styles.countPillText, compact && styles.countPillTextCompact]}>{value}</Text>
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
export function StatusPill({
  text,
  tone = 'neutral',
  compact = false,
}: {
  text: string;
  tone?: StatusTone;
  compact?: boolean;
}) {
  const palette = statusPalette[tone];
  return (
    <View style={[styles.statusPill, compact && styles.statusPillCompact, { backgroundColor: palette.bg }]}>
      <View style={[styles.statusDot, compact && styles.statusDotCompact, { backgroundColor: palette.dot }]} />
      <Text style={[styles.statusText, compact && styles.statusTextCompact, { color: palette.text }]}>{text}</Text>
    </View>
  );
}

const toneStyles = StyleSheet.create({
  light: {
    borderColor: 'rgba(255, 255, 255, 0.74)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.44)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.20)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.92)', inset: true },
      { offsetX: 0, offsetY: 12, blurRadius: 32, color: 'rgba(15, 17, 20, 0.10)' },
    ],
  },
  subtle: {
    borderColor: 'rgba(255, 255, 255, 0.58)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.30)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.12)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.72)', inset: true },
      { offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(15, 17, 20, 0.06)' },
    ],
  },
  dark: {
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(17, 19, 23, 0.80)', positions: ['0%'] },
          { color: 'rgba(28, 32, 38, 0.64)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.28)', inset: true },
      { offsetX: 0, offsetY: 20, blurRadius: 42, color: 'rgba(12, 14, 18, 0.26)' },
    ],
  },
  accent: {
    borderColor: 'rgba(244, 122, 53, 0.44)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.24)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.32)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.78)', inset: true },
      { offsetX: 0, offsetY: 10, blurRadius: 26, color: 'rgba(244, 122, 53, 0.14)' },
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
        direction: '150deg',
        colorStops: [
          { color: '#EDE8E1', positions: ['0%'] },
          { color: '#D5CFC6', positions: ['50%'] },
          { color: '#B8B3AA', positions: ['100%'] },
        ],
      },
    ],
  },
  blobAmberTop: {
    position: 'absolute',
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.42)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0.16)', positions: ['48%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobCharcoalMid: {
    position: 'absolute',
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(24, 29, 34, 0.48)', positions: ['0%'] },
          { color: 'rgba(24, 29, 34, 0.20)', positions: ['52%'] },
          { color: 'rgba(24, 29, 34, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobAmberBottom: {
    position: 'absolute',
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.34)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0.11)', positions: ['54%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobSlateBottom: {
    position: 'absolute',
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(34, 40, 44, 0.36)', positions: ['0%'] },
          { color: 'rgba(34, 40, 44, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  blobPearlTop: {
    position: 'absolute',
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(255, 253, 249, 0.78)', positions: ['0%'] },
          { color: 'rgba(255, 253, 249, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  topoRingDark: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(17, 19, 21, 0.085)',
  },
  topoRingAccent: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(244, 122, 53, 0.18)',
  },

  cardBase: { borderWidth: 1 },

  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.50)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.22)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.90)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 16, color: 'rgba(17, 19, 21, 0.08)' },
    ],
  },
  iconBtnCompact: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
  countPillCompact: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  countPillText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  countPillTextCompact: {
    fontSize: 10,
  },

  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillCompact: {
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusDotCompact: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  statusTextCompact: {
    fontSize: 10.5,
  },
});
