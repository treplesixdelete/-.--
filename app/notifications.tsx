import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ComponentProps } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CountPill, GlassBackdrop, GlassCard, GlassIconButton, glassTokens } from '../components/ui/glass';
import { AppNotification, markAllRead, markRead, NotificationType, useNotifications } from '../hooks/use-notifications';
import { formatDate } from '../services/profile';

const ICONS: Record<
  NotificationType,
  { name: ComponentProps<typeof Ionicons>['name']; color: string; bg: string }
> = {
  video_submitted: { name: 'videocam', color: glassTokens.accent, bg: glassTokens.accentSoft },
  video_accepted: { name: 'checkmark-circle', color: glassTokens.success, bg: glassTokens.successSoft },
  video_rejected: { name: 'close-circle', color: glassTokens.danger, bg: glassTokens.dangerSoft },
};

export default function NotificationsScreen() {
  const { width } = useWindowDimensions();
  const compact = width < 520;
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
    <View style={styles.root}>
      <GlassBackdrop />

      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={[styles.header, compact && styles.headerCompact]}>
          <GlassIconButton icon="chevron-back" onPress={() => router.back()} compact={compact} />
          <View style={styles.titleRow}>
            <Text style={[styles.title, compact && styles.titleCompact]}>Уведомления</Text>
            {unreadCount > 0 && <CountPill value={unreadCount} compact={compact} />}
          </View>
          {unreadCount > 0 && (
            <Pressable
              onPress={() => markAllRead(items)}
              hitSlop={8}
              style={({ pressed }) => [styles.readAllBtn, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.readAllText}>Прочитать все</Text>
            </Pressable>
          )}
        </View>

        <FlatList
          data={items}
          keyExtractor={(n) => n.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            items.length ? styles.list : styles.emptyWrap,
            compact && items.length > 0 && styles.listCompact,
          ]}
          ItemSeparatorComponent={() => <View style={{ height: compact ? 8 : 10 }} />}
          ListEmptyComponent={
            <GlassCard tone="subtle" radius={24} style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons name="notifications-outline" size={22} color={glassTokens.inkSecondary} />
              </View>
              <Text style={styles.emptyTitle}>Пока тихо</Text>
              <Text style={styles.emptyText}>
                Здесь появятся новости по вашим заданиям: загруженные видео, принятия и отклонения.
              </Text>
            </GlassCard>
          }
          renderItem={({ item }) => {
            const icon = ICONS[item.type] ?? ICONS.video_submitted;
            return (
              <Pressable onPress={() => open(item)}>
                {({ pressed }) => (
                  <GlassCard
                    tone={item.read ? 'subtle' : 'accent'}
                    radius={compact ? 18 : 22}
                    style={[styles.row, compact && styles.rowCompact, pressed && styles.pressed]}
                  >
                    <View
                      style={[
                        styles.iconWrap,
                        compact && styles.iconWrapCompact,
                        { backgroundColor: icon.bg },
                      ]}
                    >
                      <Ionicons name={icon.name} size={compact ? 17 : 20} color={icon.color} />
                    </View>
                    <View style={styles.rowBody}>
                      <Text
                        style={[
                          styles.rowText,
                          compact && styles.rowTextCompact,
                          !item.read && styles.rowTextUnread,
                        ]}
                      >
                        {item.text}
                      </Text>
                      <Text style={[styles.rowDate, compact && styles.rowDateCompact]}>
                        {formatDate(item.createdAt)}
                      </Text>
                    </View>
                    {!item.read && <View style={styles.dot} />}
                  </GlassCard>
                )}
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  header: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerCompact: { paddingHorizontal: 14, paddingVertical: 8 },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: glassTokens.ink },
  titleCompact: { fontSize: 18 },
  readAllBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.56)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.26)', positions: ['100%'] },
        ],
      },
    ],
  },
  readAllText: { fontSize: 12, fontWeight: '600', color: glassTokens.ink },

  list: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 32,
  },
  listCompact: { paddingHorizontal: 14 },
  emptyWrap: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowCompact: { padding: 12, gap: 10 },
  pressed: { transform: [{ scale: 0.985 }], opacity: 0.9 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  iconWrapCompact: { width: 34, height: 34, borderRadius: 17 },
  rowBody: { flex: 1, gap: 3 },
  rowText: { fontSize: 14.5, lineHeight: 20, color: glassTokens.ink },
  rowTextCompact: { fontSize: 13.5, lineHeight: 18.5 },
  rowTextUnread: { fontWeight: '600' },
  rowDate: { fontSize: 12, color: glassTokens.inkSecondary },
  rowDateCompact: { fontSize: 11 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: glassTokens.accent },

  emptyCard: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24, gap: 8 },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: glassTokens.ink },
  emptyText: { fontSize: 13.5, lineHeight: 19, textAlign: 'center', color: glassTokens.inkSecondary },
});
