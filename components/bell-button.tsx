import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../constants/theme';
import { useNotifications } from '../hooks/use-notifications';

type Props = {
  variant?: 'pill' | 'plain';
};

export function BellButton({ variant = 'plain' }: Props) {
  const { unreadCount } = useNotifications();
  const isPill = variant === 'pill';

  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      style={isPill ? styles.pill : styles.plain}
    >
      <Ionicons
        name="notifications-outline"
        size={isPill ? 18 : 22}
        color={isPill ? colors.text : colors.textSecondary}
      />
      {unreadCount > 0 && (
        <View style={[styles.badge, !isPill && styles.badgePlain]}>
          <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : String(unreadCount)}</Text>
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
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
});
