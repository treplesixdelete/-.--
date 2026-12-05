import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '../constants/theme';
import { AppNotification, markAllRead, markRead, NotificationType, useNotifications } from '../hooks/use-notifications';
import { formatDate } from '../services/profile';

const ICONS: Record<NotificationType, { name: any; color: string; bg: string }> = {
  video_submitted: { name: 'videocam', color: colors.primary, bg: colors.primarySoft },
  video_accepted: { name: 'checkmark-circle', color: colors.success, bg: colors.successSoft },
  video_rejected: { name: 'close-circle', color: colors.danger, bg: colors.dangerSoft },
};

export default function NotificationsScreen() {
  const { items, unreadCount } = useNotifications();

  const open = (n: AppNotification) => {
    if (!n.read) markRead(n.id).catch(() => {});
    if (n.type === 'video_rejected') {
      router.navigate({ pathname: '/(tabs)', params: { focus: n.taskId } });
    } else {
      router.push({ pathname: '/review', params: { taskId: n.taskId } });
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={{ width: 32 }}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[typography.h3, { flex: 1 }]}>Уведомления</Text>
        {unreadCount > 0 && (
          <Pressable onPress={() => markAllRead(items)} hitSlop={8}>
            <Text style={styles.readAll}>Прочитать все</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        contentContainerStyle={items.length ? styles.list : styles.emptyWrap}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="notifications-outline" size={40} color={colors.textMuted} />
            <Text style={[typography.bodySecondary, { textAlign: 'center' }]}>
              Здесь появятся новости по вашим заданиям: загруженные видео, принятия и отклонения.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const icon = ICONS[item.type] ?? ICONS.video_submitted;
          return (
            <Pressable
              onPress={() => open(item)}
              style={({ pressed }) => [styles.row, !item.read && styles.rowUnread, pressed && { opacity: 0.8 }]}
            >
              <View style={[styles.icon, { backgroundColor: icon.bg }]}>
                <Ionicons name={icon.name} size={20} color={icon.color} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[typography.body, !item.read && { fontWeight: '600' }]}>{item.text}</Text>
                <Text style={typography.caption}>{formatDate(item.createdAt)}</Text>
              </View>
              {!item.read && <View style={styles.dot} />}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  readAll: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  separator: { height: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  rowUnread: { backgroundColor: '#FFF8F3' },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  empty: { alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xxl },
});
