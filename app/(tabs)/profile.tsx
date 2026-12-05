import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellButton } from '../../components/bell-button';
import { Button } from '../../components/ui/button';
import { Badge, Card } from '../../components/ui/card';
import { colors, radius, spacing, typography } from '../../constants/theme';
import { auth } from '../../firebase';
import { useAuth } from '../../hooks/use-auth';
import {
  formatDate,
  subscribeExecutingTasks,
  subscribeMyTasks,
  subscribeTransactions,
  Transaction,
  TRANSACTION_LABELS,
} from '../../services/profile';
import { STATUS_INFO, Task } from '../../services/tasks';
import { subscribeMyVideos, VideoPost } from '../../services/videos';

type Tab = 'mine' | 'executing' | 'videos' | 'history';

const TABS: { key: Tab; title: string }[] = [
  { key: 'mine', title: 'Задания' },
  { key: 'executing', title: 'Выполняю' },
  { key: 'videos', title: 'Видео' },
  { key: 'history', title: 'Операции' },
];

export default function ProfileScreen() {
  const { user, profile } = useAuth();
  const uid = user?.uid;
  const [tab, setTab] = useState<Tab>('mine');
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [executing, setExecuting] = useState<Task[]>([]);
  const [myVideos, setMyVideos] = useState<VideoPost[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    if (!uid) return;
    const unsubs = [
      subscribeMyTasks(uid, setMyTasks),
      subscribeExecutingTasks(uid, setExecuting),
      subscribeMyVideos(uid, setMyVideos),
      subscribeTransactions(uid, setTransactions),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid]);

  // Названия заданий для истории операций
  const titles = useMemo(() => {
    const m: Record<string, string> = {};
    [...myTasks, ...executing].forEach((t) => (m[t.id] = t.title));
    return m;
  }, [myTasks, executing]);

  const stats = useMemo(
    () => ({
      created: myTasks.filter((t) => t.status !== 'cancelled').length,
      completed: executing.filter((t) => t.status === 'completed').length,
      earned: transactions.filter((t) => t.type === 'payout').reduce((s, t) => s + t.amount, 0),
    }),
    [myTasks, executing, transactions]
  );

  const toReview = myTasks.filter((t) => t.status === 'review').length;

  const handleLogout = () => {
    Alert.alert('Выйти из аккаунта?', '', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Выйти',
        style: 'destructive',
        onPress: () => signOut(auth).catch((e) => Alert.alert('Ошибка', e.message)),
      },
    ]);
  };

  // Куда ведёт нажатие на задание
  const openTask = (t: Task) => {
    if (t.status === 'review' || t.status === 'completed') {
      router.push({ pathname: '/review', params: { taskId: t.id } });
    } else if (t.status !== 'cancelled') {
      router.navigate({ pathname: '/(tabs)', params: { focus: t.id } });
    }
  };

  const name = profile?.name ?? user?.email?.split('@')[0] ?? '';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Шапка */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={typography.h2}>{name}</Text>
            <Text style={typography.bodySecondary}>{user?.email}</Text>
          </View>
          <BellButton />
          <Pressable onPress={handleLogout} hitSlop={10} style={styles.iconBtn}>
            <Ionicons name="log-out-outline" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>

        {/* Баланс */}
        <Card style={styles.balanceCard}>
          <Text style={typography.bodySecondary}>Баланс</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceValue}>{profile?.balance ?? '—'}</Text>
            <Text style={styles.balanceUnit}>монет</Text>
          </View>
        </Card>

        {/* Статистика */}
        <View style={styles.stats}>
          <Stat value={stats.created} label="Создано" />
          <Stat value={stats.completed} label="Выполнено" />
          <Stat value={stats.earned} label="Заработано" />
        </View>

        {/* Напоминание о проверке */}
        {toReview > 0 && (
          <Pressable onPress={() => setTab('mine')}>
            <View style={styles.reviewBanner}>
              <Ionicons name="videocam" size={18} color={colors.primary} />
              <Text style={styles.reviewBannerText}>
                {toReview === 1 ? '1 видео ждёт вашей проверки' : `${toReview} видео ждут вашей проверки`}
              </Text>
            </View>
          </Pressable>
        )}

        {/* Вкладки */}
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={[styles.tab, tab === t.key && styles.tabActive]}>
              <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.title}</Text>
            </Pressable>
          ))}
        </View>

        {/* Списки */}
        {tab === 'mine' &&
          (myTasks.length ? (
            myTasks.map((t) => <TaskRow key={t.id} task={t} onPress={() => openTask(t)} highlight={t.status === 'review'} />)
          ) : (
            <Empty icon="add-circle-outline" text="Вы ещё не создавали заданий. Удерживайте палец на карте, чтобы создать." />
          ))}

        {tab === 'executing' &&
          (executing.length ? (
            executing.map((t) => <TaskRow key={t.id} task={t} onPress={() => openTask(t)} earn />)
          ) : (
            <Empty icon="videocam-outline" text="Здесь появятся задания, которые вы взяли." />
          ))}

        {tab === 'videos' &&
          (myVideos.length ? (
            myVideos.map((v) => (
              <Pressable key={v.id} onPress={() => router.push({ pathname: '/video', params: { videoId: v.id } })}>
                {({ pressed }) => (
                  <Card style={[styles.taskRow, pressed && { opacity: 0.85 }]}>
                    <Image source={{ uri: v.thumbnailUrl }} style={styles.videoThumb} contentFit="cover" />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={typography.h3} numberOfLines={1}>
                        {v.caption || 'Видео без подписи'}
                      </Text>
                      <Text style={typography.caption}>
                        {v.duration} сек · {formatDate(v.createdAt)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                  </Card>
                )}
              </Pressable>
            ))
          ) : (
            <Empty icon="videocam-outline" text="Вы ещё не публиковали видео. Нажмите «+» на карте, чтобы снять." />
          ))}

        {tab === 'history' &&
          (transactions.length ? (
            <Card style={{ paddingVertical: spacing.sm }}>
              {transactions.map((tr, i) => (
                <View key={tr.id} style={[styles.txRow, i > 0 && styles.txBorder]}>
                  <View style={[styles.txIcon, { backgroundColor: tr.amount > 0 ? colors.successSoft : colors.surfaceMuted }]}>
                    <Ionicons
                      name={tr.amount > 0 ? 'arrow-down' : 'arrow-up'}
                      size={16}
                      color={tr.amount > 0 ? colors.success : colors.textSecondary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={typography.body}>{TRANSACTION_LABELS[tr.type]}</Text>
                    <Text style={typography.caption} numberOfLines={1}>
                      {titles[tr.taskId] ? `${titles[tr.taskId]} · ` : ''}
                      {formatDate(tr.createdAt)}
                    </Text>
                  </View>
                  <Text style={[styles.txAmount, { color: tr.amount > 0 ? colors.success : colors.text }]}>
                    {tr.amount > 0 ? '+' : ''}
                    {tr.amount}
                  </Text>
                </View>
              ))}
            </Card>
          ) : (
            <Empty icon="wallet-outline" text="Операций пока нет." />
          ))}

        <Button title="Выйти из аккаунта" variant="ghost" onPress={handleLogout} style={{ marginTop: spacing.md }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function TaskRow({ task, onPress, highlight, earn }: { task: Task; onPress: () => void; highlight?: boolean; earn?: boolean }) {
  const status = STATUS_INFO[task.status];
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <Card style={[styles.taskRow, highlight && styles.taskRowHighlight, pressed && { opacity: 0.85 }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={typography.h3} numberOfLines={1}>
              {task.title}
            </Text>
            <View style={styles.taskMeta}>
              <Badge text={highlight ? 'Нужна проверка' : status.text} tone={highlight ? 'primary' : status.tone} />
              <Text style={typography.caption}>{formatDate(task.createdAt as any)}</Text>
            </View>
          </View>
          <Text style={styles.taskPrice}>
            {earn ? '+' : ''}
            {task.price}
          </Text>
          {task.status !== 'cancelled' && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
        </Card>
      )}
    </Pressable>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Card style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={typography.caption}>{label}</Text>
    </Card>
  );
}

function Empty({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={36} color={colors.textMuted} />
      <Text style={[typography.bodySecondary, { textAlign: 'center' }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 22, fontWeight: '700', color: colors.primary },
  iconBtn: { padding: spacing.sm },

  balanceCard: { gap: 2 },
  balanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  balanceValue: { fontSize: 34, fontWeight: '700', color: colors.text },
  balanceUnit: { ...typography.body, color: colors.textSecondary },

  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: spacing.md },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.text },

  reviewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  reviewBannerText: { color: colors.primary, fontWeight: '600', fontSize: 14 },

  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 4,
    marginTop: spacing.sm,
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: radius.sm, alignItems: 'center' },
  tabActive: { backgroundColor: colors.surface },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { color: colors.text },

  taskRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  taskRowHighlight: { borderWidth: 1, borderColor: colors.primary },
  taskMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  taskPrice: { fontSize: 16, fontWeight: '700', color: colors.text },
  videoThumb: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },

  txRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  txBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  txIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  txAmount: { fontSize: 16, fontWeight: '700' },

  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
});
