import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { ComponentProps, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellButton } from '../../components/bell-button';
import {
  CountPill,
  GlassBackdrop,
  GlassCard,
  GlassIconButton,
  glassTokens,
  StatusPill,
} from '../../components/ui/glass';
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

const MINI_BAR_HEIGHTS = [8, 12, 10, 15, 13, 16];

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

  const titles = useMemo(() => {
    const m: Record<string, string> = {};
    [...myTasks, ...executing].forEach((t) => (m[t.id] = t.title));
    return m;
  }, [myTasks, executing]);

  const stats = useMemo(() => {
    const activeStatuses = new Set(['active', 'in_progress', 'review']);
    const activeList = myTasks.filter((t) => activeStatuses.has(t.status));
    return {
      created: myTasks.filter((t) => t.status !== 'cancelled').length,
      activeCreated: activeList.length,
      completedCreated: myTasks.filter((t) => t.status === 'completed').length,
      frozen: activeList.reduce((s, t) => s + t.price, 0),
      completed: executing.filter((t) => t.status === 'completed').length,
      earned: transactions.filter((t) => t.type === 'payout').reduce((s, t) => s + t.amount, 0),
    };
  }, [myTasks, executing, transactions]);

  const sortedMyTasks = useMemo(
    () => [...myTasks].sort((a, b) => (a.status === 'review' ? 0 : 1) - (b.status === 'review' ? 0 : 1)),
    [myTasks]
  );

  const toReview = myTasks.filter((t) => t.status === 'review').length;

  const filledBars =
    stats.created === 0
      ? 0
      : Math.max(stats.completedCreated > 0 ? 1 : 0, Math.round((stats.completedCreated / stats.created) * 6));
  const execProgress = executing.length > 0 ? Math.min(1, stats.completed / executing.length) : 0;

  const switchTab = (next: Tab) => {
    if (next === tab) return;
    setTab(next);
    Haptics.selectionAsync().catch(() => {});
  };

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

  const openTask = (t: Task) => {
    if (t.status === 'review' || t.status === 'completed') {
      router.push({ pathname: '/review', params: { taskId: t.id } });
    } else if (t.status !== 'cancelled') {
      router.navigate({ pathname: '/(tabs)', params: { focus: t.id } });
    }
  };

  const name = profile?.name ?? user?.email?.split('@')[0] ?? 'Профиль';

  return (
    <View style={styles.root}>
      <GlassBackdrop />

      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {/* Шапка */}
          <View style={styles.header}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.avatarDot} />
            </View>

            <View style={styles.userMeta}>
              <Text style={styles.userName} numberOfLines={1}>
                {name}
              </Text>
              <Text style={styles.userEmail} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>

            <View style={styles.headerActions}>
              <BellButton variant="glass" />
              <GlassIconButton icon="log-out-outline" onPress={handleLogout} />
            </View>
          </View>

          {/* Hero-карточка баланса */}
          <GlassCard tone="dark" radius={28} style={styles.heroCard}>
            <View style={styles.heroGlowLayer} pointerEvents="none">
              <View style={styles.heroAmberGlow} />
              <View style={styles.heroCoolGlow} />
              <View style={styles.heroArc} />
            </View>

            <View style={styles.heroTopRow}>
              <Text style={styles.heroLabel}>БАЛАНС</Text>
              <View style={styles.heroPill}>
                <View style={styles.heroPillDot} />
                <Text style={styles.heroPillText}>
                  {stats.frozen > 0 ? `В резерве · ${stats.frozen}` : 'Кошелёк'}
                </Text>
              </View>
            </View>

            <View style={styles.heroBalanceRow}>
              <Text style={styles.heroBalanceValue}>{profile?.balance ?? '—'}</Text>
              <Text style={styles.heroBalanceUnit}>монет</Text>
            </View>

            <View style={styles.heroDivider} />

            <View style={styles.heroMetricsRow}>
              <View style={styles.heroMetric}>
                <Text style={styles.heroMetricLabel}>Заработано</Text>
                <Text style={styles.heroMetricValue}>+{stats.earned} монет</Text>
              </View>
              <View style={styles.heroVerticalDivider} />
              <View style={styles.heroMetric}>
                <Text style={styles.heroMetricLabel}>На проверке</Text>
                <Text style={[styles.heroMetricValue, toReview > 0 && styles.heroMetricAccent]}>{toReview}</Text>
              </View>
            </View>
          </GlassCard>

          {/* Плашка проверки видео */}
          {toReview > 0 && (
            <Pressable onPress={() => switchTab('mine')}>
              {({ pressed }) => (
                <GlassCard tone="accent" radius={20} style={[styles.reviewBanner, pressed && styles.pressedCard]}>
                  <View style={styles.reviewLeft}>
                    <View style={styles.reviewHalo}>
                      <View style={styles.reviewDot} />
                    </View>
                    <Text style={styles.reviewText}>
                      {toReview === 1 ? '1 видео ждёт проверки' : `${toReview} видео ждут проверки`}
                    </Text>
                  </View>
                  <View style={styles.arrowCircleSm}>
                    <Ionicons name="chevron-forward" size={15} color="#fff" />
                  </View>
                </GlassCard>
              )}
            </Pressable>
          )}

          {/* Бенто-сетка статистики */}
          <View style={styles.bentoRow}>
            <GlassCard tone="light" radius={24} style={styles.bentoCard}>
              <View style={styles.bentoHeader}>
                <View style={styles.bentoIconCircle}>
                  <Ionicons name="layers-outline" size={14} color={glassTokens.ink} />
                </View>
                <Text style={styles.bentoLabel}>ЗАДАНИЯ</Text>
              </View>
              <Text style={styles.bentoNumber}>{stats.created}</Text>
              <Text style={styles.bentoSub}>{stats.activeCreated} активных</Text>
              <View style={styles.barsRow}>
                {MINI_BAR_HEIGHTS.map((h, i) => (
                  <View
                    key={i}
                    style={[
                      styles.miniBar,
                      { height: h },
                      i < filledBars ? styles.miniBarFilled : styles.miniBarEmpty,
                    ]}
                  />
                ))}
              </View>
            </GlassCard>

            <GlassCard tone="light" radius={24} style={styles.bentoCard}>
              <View style={styles.bentoHeader}>
                <View style={styles.bentoIconCircle}>
                  <Ionicons name="checkmark-done-outline" size={14} color={glassTokens.ink} />
                </View>
                <Text style={styles.bentoLabel}>ВЫПОЛНЕНО</Text>
              </View>
              <Text style={styles.bentoNumber}>{stats.completed}</Text>
              <Text style={styles.bentoSub}>из {executing.length} взятых</Text>
              <View style={styles.progressWrap}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${Math.round(execProgress * 100)}%` }]} />
                  {execProgress > 0 && <View style={styles.progressDot} />}
                </View>
              </View>
            </GlassCard>
          </View>

          {/* Полоса «Опубликованные видео» */}
          <Pressable onPress={() => switchTab('videos')}>
            {({ pressed }) => (
              <GlassCard tone="subtle" radius={18} style={[styles.videosStrip, pressed && styles.pressedCard]}>
                <View style={styles.videosStripLeft}>
                  <Ionicons name="play-circle-outline" size={20} color={glassTokens.ink} />
                  <Text style={styles.videosStripText}>Опубликованные видео</Text>
                </View>
                <View style={styles.videosStripRight}>
                  <CountPill value={myVideos.length} />
                  <Ionicons name="chevron-forward" size={16} color={glassTokens.inkSecondary} />
                </View>
              </GlassCard>
            )}
          </Pressable>

          {/* Капсульный переключатель вкладок */}
          <View style={styles.tabsShell}>
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => switchTab(t.key)}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                >
                  <View style={styles.tabLabelRow}>
                    <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
                      {t.title}
                    </Text>
                    {t.key === 'mine' && toReview > 0 && <View style={styles.tabDot} />}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Списки по вкладкам */}
          {tab === 'mine' &&
            (sortedMyTasks.length ? (
              <View style={styles.listGap}>
                {sortedMyTasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    onPress={() => openTask(t)}
                    highlight={t.status === 'review'}
                  />
                ))}
              </View>
            ) : (
              <Empty
                icon="add-circle-outline"
                title="Пока нет заданий"
                text="Удерживайте палец на карте или нажмите «+», чтобы разместить первое видео-задание."
              />
            ))}

          {tab === 'executing' &&
            (executing.length ? (
              <View style={styles.listGap}>
                {executing.map((t) => (
                  <TaskRow key={t.id} task={t} onPress={() => openTask(t)} earn />
                ))}
              </View>
            ) : (
              <Empty
                icon="videocam-outline"
                title="Нет взятых заданий"
                text="Выберите активный маркер на карте рядом с вами, чтобы начать съёмку."
              />
            ))}

          {tab === 'videos' &&
            (myVideos.length ? (
              <View style={styles.listGap}>
                {myVideos.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => router.push({ pathname: '/video', params: { videoId: v.id } })}
                  >
                    {({ pressed }) => (
                      <GlassCard tone="light" radius={22} style={[styles.videoRow, pressed && styles.pressedCard]}>
                        <View style={styles.thumbBox}>
                          <Image source={{ uri: v.thumbnailUrl }} style={styles.videoThumb} contentFit="cover" />
                          <View style={styles.thumbPlay}>
                            <Ionicons name="play" size={14} color="#fff" style={{ marginLeft: 1.5 }} />
                          </View>
                        </View>

                        <View style={styles.rowBody}>
                          <Text
                            style={[styles.rowTitle, !v.caption && styles.rowTitleMuted]}
                            numberOfLines={1}
                          >
                            {v.caption || 'Видео без подписи'}
                          </Text>
                          <Text style={styles.rowMeta}>
                            {v.duration} сек · {formatDate(v.createdAt)}
                          </Text>
                        </View>

                        <View style={styles.arrowCircle}>
                          <Ionicons name="chevron-forward" size={16} color="#fff" />
                        </View>
                      </GlassCard>
                    )}
                  </Pressable>
                ))}
              </View>
            ) : (
              <Empty
                icon="film-outline"
                title="Нет опубликованных видео"
                text="Нажмите «+» на карте, чтобы снять короткое видео с места событий."
              />
            ))}

          {tab === 'history' &&
            (transactions.length ? (
              <GlassCard tone="light" radius={26} style={styles.historyCard}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyHeaderTitle}>ИСТОРИЯ ОПЕРАЦИЙ</Text>
                  <CountPill value={transactions.length} />
                </View>

                {transactions.map((tr) => (
                  <View key={tr.id} style={styles.txRow}>
                    <View
                      style={[
                        styles.txIcon,
                        { backgroundColor: tr.amount > 0 ? glassTokens.successSoft : 'rgba(17, 19, 21, 0.06)' },
                      ]}
                    >
                      <Ionicons
                        name={tr.amount > 0 ? 'arrow-down' : 'arrow-up'}
                        size={16}
                        color={tr.amount > 0 ? glassTokens.success : glassTokens.ink}
                      />
                    </View>
                    <View style={styles.rowBody}>
                      <Text style={styles.txTitle}>{TRANSACTION_LABELS[tr.type]}</Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {titles[tr.taskId] ? `${titles[tr.taskId]} · ` : ''}
                        {formatDate(tr.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.txAmount, tr.amount > 0 && styles.txAmountPositive]}>
                      {tr.amount > 0 ? '+' : ''}
                      {tr.amount}
                    </Text>
                  </View>
                ))}
              </GlassCard>
            ) : (
              <Empty
                icon="wallet-outline"
                title="Операций пока нет"
                text="Здесь будут отображаться заморозки, возвраты и начисления монет."
              />
            ))}

          {/* Тихая кнопка выхода */}
          <Pressable
            onPress={handleLogout}
            style={({ pressed }) => [styles.logoutPill, pressed && styles.pressedCard]}
          >
            <Ionicons name="log-out-outline" size={16} color={glassTokens.inkSecondary} />
            <Text style={styles.logoutText}>Выйти из аккаунта</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function TaskRow({
  task,
  onPress,
  highlight,
  earn,
}: {
  task: Task;
  onPress: () => void;
  highlight?: boolean;
  earn?: boolean;
}) {
  const status = STATUS_INFO[task.status];
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <GlassCard tone={highlight ? 'accent' : 'light'} radius={22} style={[styles.taskRow, pressed && styles.pressedCard]}>
          <View style={styles.rowBody}>
            <View style={styles.statusWrap}>
              <StatusPill
                text={highlight ? 'Нужна проверка' : status.text}
                tone={highlight ? 'primary' : status.tone}
              />
            </View>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {task.title}
            </Text>
            <Text style={styles.rowMeta}>
              {formatDate(task.createdAt as { toDate: () => Date } | null)} · {task.radius} м
            </Text>
          </View>

          <View style={styles.taskRight}>
            <View style={styles.priceBox}>
              <Text style={styles.priceValue}>
                {earn ? '+' : ''}
                {task.price}
              </Text>
              <Text style={styles.priceUnit}>монет</Text>
            </View>
            {task.status !== 'cancelled' && (
              <View style={styles.arrowCircle}>
                <Ionicons name="chevron-forward" size={16} color="#fff" />
              </View>
            )}
          </View>
        </GlassCard>
      )}
    </Pressable>
  );
}

function Empty({
  icon,
  title,
  text,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text: string;
}) {
  return (
    <GlassCard tone="subtle" radius={26} style={styles.emptyCard}>
      <View style={styles.emptyIconBadge}>
        <Ionicons name={icon} size={22} color={glassTokens.inkSecondary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 32, gap: 14 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 2, marginBottom: 2 },
  avatarWrap: { position: 'relative' },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#141618',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: [{ offsetX: 0, offsetY: 6, blurRadius: 16, color: 'rgba(17, 19, 21, 0.16)' }],
  },
  avatarText: { fontSize: 19, fontWeight: '700', color: '#fff' },
  avatarDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: glassTokens.accent,
    borderWidth: 2,
    borderColor: '#EFEBE6',
  },
  userMeta: { flex: 1, gap: 1 },
  userName: { fontSize: 19, fontWeight: '700', letterSpacing: -0.4, color: glassTokens.ink },
  userEmail: { fontSize: 12.5, color: glassTokens.inkSecondary },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  heroCard: { padding: 20, position: 'relative' },
  heroGlowLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 28,
    overflow: 'hidden',
  },
  heroAmberGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    top: -70,
    right: -50,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.30)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  heroCoolGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    bottom: -70,
    left: -50,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.08)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  heroArc: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -110,
    right: -70,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 1.4, color: 'rgba(255, 255, 255, 0.50)' },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  heroPillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: glassTokens.accent },
  heroPillText: { fontSize: 11.5, fontWeight: '600', color: 'rgba(255, 255, 255, 0.88)' },

  heroBalanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 12 },
  heroBalanceValue: {
    fontSize: 46,
    fontWeight: '700',
    letterSpacing: -2,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroBalanceUnit: { fontSize: 16, fontWeight: '500', color: 'rgba(255, 255, 255, 0.48)' },
  heroDivider: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.10)', marginVertical: 16 },
  heroMetricsRow: { flexDirection: 'row', alignItems: 'center' },
  heroMetric: { flex: 1, gap: 3 },
  heroVerticalDivider: { width: 1, height: 28, backgroundColor: 'rgba(255, 255, 255, 0.10)', marginHorizontal: 14 },
  heroMetricLabel: { fontSize: 11.5, color: 'rgba(255, 255, 255, 0.50)' },
  heroMetricValue: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  heroMetricAccent: { color: glassTokens.accentBright },

  reviewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  reviewLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviewHalo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(244, 122, 53, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: glassTokens.accent },
  reviewText: { fontSize: 14, fontWeight: '600', color: glassTokens.ink },
  arrowCircleSm: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: glassTokens.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },

  bentoRow: { flexDirection: 'row', gap: 10 },
  bentoCard: { flex: 1, padding: 16, gap: 4 },
  bentoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  bentoIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(17, 19, 21, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9, color: glassTokens.inkSecondary },
  bentoNumber: { fontSize: 32, fontWeight: '700', letterSpacing: -1, color: glassTokens.ink, fontVariant: ['tabular-nums'] },
  bentoSub: { fontSize: 12, color: glassTokens.inkSecondary },
  barsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 18, marginTop: 8 },
  miniBar: { flex: 1, borderRadius: 2.5 },
  miniBarFilled: { backgroundColor: glassTokens.ink },
  miniBarEmpty: { backgroundColor: 'rgba(17, 19, 21, 0.12)' },
  progressWrap: { justifyContent: 'center', height: 18, marginTop: 8 },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(17, 19, 21, 0.10)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: glassTokens.ink },
  progressDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: glassTokens.accent,
    marginLeft: -3.5,
  },

  videosStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  videosStripLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  videosStripText: { fontSize: 14, fontWeight: '600', color: glassTokens.ink },
  videosStripRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },

  tabsShell: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '160deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.62)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.36)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.80)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 18, color: 'rgba(17, 19, 21, 0.05)' },
    ],
  },
  tabItem: { flex: 1, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabItemActive: {
    backgroundColor: glassTokens.ink,
    boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: 'rgba(17, 19, 21, 0.20)' }],
  },
  tabLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabText: { fontSize: 12, fontWeight: '600', color: glassTokens.inkSecondary },
  tabTextActive: { color: '#FFFFFF' },
  tabDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: glassTokens.accent },

  listGap: { gap: 10 },
  pressedCard: { transform: [{ scale: 0.985 }], opacity: 0.9 },

  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowBody: { flex: 1, gap: 4 },
  statusWrap: { alignSelf: 'flex-start' },
  rowTitle: { fontSize: 16, fontWeight: '600', letterSpacing: -0.2, color: glassTokens.ink },
  rowTitleMuted: { color: glassTokens.inkSecondary, fontWeight: '500' },
  rowMeta: { fontSize: 12.5, color: glassTokens.inkSecondary },
  taskRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  priceBox: { alignItems: 'flex-end' },
  priceValue: { fontSize: 17, fontWeight: '700', color: glassTokens.ink, fontVariant: ['tabular-nums'] },
  priceUnit: { fontSize: 11, color: glassTokens.inkMuted },
  arrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: glassTokens.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },

  videoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumbBox: { position: 'relative', width: 64, height: 64, borderRadius: 16, overflow: 'hidden' },
  videoThumb: { width: 64, height: 64, backgroundColor: 'rgba(17, 19, 21, 0.08)' },
  thumbPlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 28,
    height: 28,
    marginTop: -14,
    marginLeft: -14,
    borderRadius: 14,
    backgroundColor: 'rgba(17, 19, 21, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  historyCard: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  historyHeaderTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.1, color: glassTokens.inkSecondary },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: glassTokens.hairline,
  },
  txIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  txTitle: { fontSize: 14.5, fontWeight: '600', color: glassTokens.ink },
  txAmount: { fontSize: 15.5, fontWeight: '700', color: glassTokens.ink, fontVariant: ['tabular-nums'] },
  txAmountPositive: { color: glassTokens.success },

  emptyCard: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24, gap: 8 },
  emptyIconBadge: {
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

  logoutPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginTop: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.60)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '160deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.45)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.25)', positions: ['100%'] },
        ],
      },
    ],
  },
  logoutText: { fontSize: 13.5, fontWeight: '600', color: glassTokens.inkSecondary },
});
