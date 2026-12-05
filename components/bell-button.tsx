import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../constants/theme';
import { useNotifications } from '../hooks/use-notifications';
import { glassTokens } from './ui/glass';

type Props = {
  variant?: 'pill' | 'plain' | 'glass';
  compact?: boolean;
};

export function BellButton({ variant = 'plain', compact = false }: Props) {
  const { unreadCount } = useNotifications();
  const isPill = variant === 'pill';
  const isGlass = variant === 'glass';
  const glassCompact = isGlass && compact;

  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      style={({ pressed }) => [
        isGlass ? [styles.glass, glassCompact && styles.glassCompact] : isPill ? styles.pill : styles.plain,
        isGlass && pressed && styles.glassPressed,
      ]}
    >
      <Ionicons
        name="notifications-outline"
        size={glassCompact ? 17 : isGlass ? 20 : isPill ? 18 : 22}
        color={isGlass ? glassTokens.ink : isPill ? colors.text : colors.textSecondary}
      />
      {unreadCount > 0 && (
        <View
          style={[
            styles.badge,
            variant === 'plain' && styles.badgePlain,
            isGlass && styles.badgeGlass,
            glassCompact && styles.badgeGlassCompact,
          ]}
        >
          <Text style={[styles.badgeText, glassCompact && styles.badgeTextCompact]}>
            {unreadCount > 9 ? '9+' : String(unreadCount)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  plain: {
    padding: spacing.sm,
  },
  glass: {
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
  glassCompact: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  glassPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.85,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePlain: {
    top: 2,
    right: 2,
  },
  badgeGlass: {
    backgroundColor: glassTokens.accent,
    borderWidth: 1.5,
    borderColor: '#EDE9E4',
    top: -2,
    right: -2,
  },
  badgeGlassCompact: {
    minWidth: 14,
    height: 14,
    borderRadius: 7,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  badgeTextCompact: {
    fontSize: 9,
  },
});
