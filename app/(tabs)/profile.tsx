import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { ComponentProps, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BellButton } from '../../components/bell-button';
import {
  CountPill,
  formatCoins,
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

export default function ProfileScreen() {
  const { width } = useWindowDimensions();
  const compact = width < 520;
  const insets = useSafeAreaInsets();
  const listBottomPadding = Math.max(insets.bottom, 10) + 84;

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
    const frozen = myTasks
      .filter((t) => activeStatuses.has(t.status))
      .reduce((s, t) => s + t.price, 0);
    return {
      created: myTasks.filter((t) => t.status !== 'cancelled').length,
      frozen,
      completed: executing.filter((t) => t.status === 'completed').length,
      earned: transactions.filter((t) => t.type === 'payout').reduce((s, t) => s + t.amount, 0),
    };
  }, [myTasks, executing, transactions]);

  const sortedMyTasks = useMemo(
    () => [...myTasks].sort((a, b) => (a.status === 'review' ? 0 : 1) - (b.status === 'review' ? 0 : 1)),
    [myTasks]
  );

  const toReview = myTasks.filter((t) => t.status === 'review').length;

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
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, compact && styles.scrollCompact, { paddingBottom: listBottomPadding }]}
        >
          <View style={[styles.inner, compact && styles.innerCompact]}>
            {/* Шапка */}
            <View style={[styles.header, compact && styles.headerCompact]}>
              <View style={styles.avatarWrap}>
                <View style={[styles.avatar, compact && styles.avatarCompact]}>
                  <Text style={[styles.avatarText, compact && styles.avatarTextCompact]}>
                    {name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={[styles.avatarDot, compact && styles.avatarDotCompact]} />
              </View>

              <View style={styles.userMeta}>
                <Text style={[styles.userName, compact && styles.userNameCompact]} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={[styles.userEmail, compact && styles.userEmailCompact]} numberOfLines={1}>
                  {user?.email}
                </Text>
              </View>

              <View style={[styles.headerActions, compact && styles.headerActionsCompact]}>
                <BellButton variant="glass" compact={compact} />
                <GlassIconButton icon="log-out-outline" onPress={handleLogout} compact={compact} />
              </View>
            </View>

            {/* Hero-карточка баланса */}
            <GlassCard
              tone="dark"
              radius={compact ? 22 : 28}
              style={[styles.heroCard, compact && styles.heroCardCompact]}
            >
              <View style={[styles.heroGlowLayer, compact && styles.heroGlowLayerCompact]} pointerEvents="none">
                <View style={[styles.heroAmberGlow, compact && styles.heroAmberGlowCompact]} />
                <View style={styles.heroWarmBottomGlow} />
                <View style={[styles.heroRingSm, compact && styles.heroRingSmCompact]} />
                <View style={[styles.heroRingMd, compact && styles.heroRingMdCompact]} />
                <View style={[styles.heroRingLg, compact && styles.heroRingLgCompact]} />
              </View>

              <View style={styles.heroTopRow}>
                <Text style={[styles.heroLabel, compact && styles.heroLabelCompact]}>БАЛАНС</Text>
                <View style={[styles.heroPill, compact && styles.heroPillCompact]}>
                  <View style={styles.heroPillDot} />
                  <Text style={[styles.heroPillText, compact && styles.heroPillTextCompact]}>
                    {stats.frozen > 0 ? `В резерве · ${formatCoins(stats.frozen)}` : 'Кошелёк'}
                  </Text>
                </View>
              </View>

              <View style={[styles.heroBalanceRow, compact && styles.heroBalanceRowCompact]}>
                <Text style={[styles.heroBalanceValue, compact && styles.heroBalanceValueCompact]}>
                  {profile?.balance != null ? formatCoins(profile.balance) : '—'}
                </Text>
                <Text style={[styles.heroBalanceUnit, compact && styles.heroBalanceUnitCompact]}>монет</Text>
              </View>

              <View style={[styles.heroDivider, compact && styles.heroDividerCompact]} />

              <View style={styles.heroMetricsRow}>
                <View style={styles.heroMetric}>
                  <Text style={[styles.heroMetricLabel, compact && styles.heroMetricLabelCompact]}>Заработано</Text>
                  <Text style={[styles.heroMetricValue, compact && styles.heroMetricValueCompact]}>
                    +{formatCoins(stats.earned)} монет
                  </Text>
                </View>
                <View style={[styles.heroVerticalDivider, compact && styles.heroVerticalDividerCompact]} />
                <View style={styles.heroMetric}>
                  <Text style={[styles.heroMetricLabel, compact && styles.heroMetricLabelCompact]}>На проверке</Text>
                  <Text
                    style={[
                      styles.heroMetricValue,
                      compact && styles.heroMetricValueCompact,
                      toReview > 0 && styles.heroMetricAccent,
                    ]}
                  >
                    {toReview}
                  </Text>
                </View>
              </View>
            </GlassCard>

            {/* Плашка проверки видео */}
            {toReview > 0 && (
              <Pressable onPress={() => switchTab('mine')}>
                {({ pressed }) => (
                  <GlassCard
                    tone="accent"
                    radius={compact ? 16 : 20}
                    style={[styles.reviewBanner, compact && styles.reviewBannerCompact, pressed && styles.pressedCard]}
                  >
                    <View style={styles.reviewLeft}>
                      <View style={styles.reviewHalo}>
                        <View style={styles.reviewDot} />
                      </View>
                      <Text style={[styles.reviewText, compact && styles.reviewTextCompact]}>
                        {toReview === 1 ? '1 видео ждёт проверки' : `${toReview} видео ждут проверки`}
                      </Text>
                    </View>
                    <View style={[styles.arrowCircleSm, compact && styles.arrowCircleSmCompact]}>
                      <Ionicons name="chevron-forward" size={compact ? 13 : 15} color="#fff" />
                    </View>
                  </GlassCard>
                )}
              </Pressable>
            )}

            {/* Лаконичная стеклянная полоса статистики (3 кликабельные цифры) */}
            <GlassCard
              tone="light"
              radius={compact ? 18 : 22}
              style={[styles.statsCard, compact && styles.statsCardCompact]}
            >
              <StatCell
                value={stats.created}
                label="Создано"
                active={tab === 'mine'}
                compact={compact}
                onPress={() => switchTab('mine')}
              />
              <View style={[styles.statDivider, compact && styles.statDividerCompact]} />
              <StatCell
                value={stats.completed}
                label="Выполнено"
                active={tab === 'executing'}
                compact={compact}
                onPress={() => switchTab('executing')}
              />
              <View style={[styles.statDivider, compact && styles.statDividerCompact]} />
              <StatCell
                value={myVideos.length}
                label="Видео"
                active={tab === 'videos'}
                compact={compact}
                onPress={() => switchTab('videos')}
              />
            </GlassCard>

            {/* Капсульный переключатель вкладок */}
            <View style={[styles.tabsShell, compact && styles.tabsShellCompact]}>
              {TABS.map((t) => {
                const active = tab === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => switchTab(t.key)}
                    style={[styles.tabItem, compact && styles.tabItemCompact, active && styles.tabItemActive]}
                  >
                    <View style={styles.tabLabelRow}>
                      <Text
                        style={[styles.tabText, compact && styles.tabTextCompact, active && styles.tabTextActive]}
                        numberOfLines={1}
                      >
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
                <View style={[styles.listGap, compact && styles.listGapCompact]}>
                  {sortedMyTasks.map((t) => (
                    <TaskRow
                      key={t.id}
                      task={t}
                      onPress={() => openTask(t)}
                      highlight={t.status === 'review'}
                      compact={compact}
                    />
                  ))}
                </View>
              ) : (
                <Empty
                  icon="add-circle-outline"
                  title="Пока нет заданий"
                  text="Удерживайте палец на карте или нажмите «+», чтобы разместить первое видео-задание."
                  compact={compact}
                />
              ))}

            {tab === 'executing' &&
              (executing.length ? (
                <View style={[styles.listGap, compact && styles.listGapCompact]}>
                  {executing.map((t) => (
                    <TaskRow key={t.id} task={t} onPress={() => openTask(t)} earn compact={compact} />
                  ))}
                </View>
              ) : (
                <Empty
                  icon="videocam-outline"
                  title="Нет взятых заданий"
                  text="Выберите активный маркер на карте рядом с вами, чтобы начать съёмку."
                  compact={compact}
                />
              ))}

            {tab === 'videos' &&
              (myVideos.length ? (
                <View style={[styles.listGap, compact && styles.listGapCompact]}>
                  {myVideos.map((v) => (
                    <Pressable
                      key={v.id}
                      onPress={() => router.push({ pathname: '/video', params: { videoId: v.id } })}
                    >
                      {({ pressed }) => (
                        <GlassCard
                          tone="light"
                          radius={compact ? 18 : 22}
                          style={[styles.videoRow, compact && styles.videoRowCompact, pressed && styles.pressedCard]}
                        >
                          <View style={[styles.thumbBox, compact && styles.thumbBoxCompact]}>
                            <Image
                              source={{ uri: v.thumbnailUrl }}
                              style={[styles.videoThumb, compact && styles.videoThumbCompact]}
                              contentFit="cover"
                            />
                            <View style={[styles.thumbPlay, compact && styles.thumbPlayCompact]}>
                              <Ionicons name="play" size={compact ? 11 : 14} color="#fff" style={{ marginLeft: 1.5 }} />
                            </View>
                          </View>

                          <View style={[styles.rowBody, compact && styles.rowBodyCompact]}>
                            <Text
                              style={[styles.rowTitle, compact && styles.rowTitleCompact, !v.caption && styles.rowTitleMuted]}
                              numberOfLines={1}
                            >
                              {v.caption || 'Видео без подписи'}
                            </Text>
                            <Text style={[styles.rowMeta, compact && styles.rowMetaCompact]}>
                              {v.duration} сек · {formatDate(v.createdAt)}
                            </Text>
                          </View>

                          <View style={[styles.arrowCircle, compact && styles.arrowCircleCompact]}>
                            <Ionicons name="chevron-forward" size={compact ? 13 : 16} color="#fff" />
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
                  compact={compact}
                />
              ))}

            {tab === 'history' &&
              (transactions.length ? (
                <GlassCard
                  tone="light"
                  radius={compact ? 20 : 26}
                  style={[styles.historyCard, compact && styles.historyCardCompact]}
                >
                  <View style={[styles.historyHeader, compact && styles.historyHeaderCompact]}>
                    <Text style={[styles.historyHeaderTitle, compact && styles.historyHeaderTitleCompact]}>ИСТОРИЯ</Text>
                    <CountPill value={transactions.length} compact={compact} />
                  </View>

                  {transactions.map((tr) => {
                    const sign = tr.amount > 0 ? '+' : tr.amount < 0 ? '-' : '';
                    return (
                      <View key={tr.id} style={[styles.txRow, compact && styles.txRowCompact]}>
                        <View
                          style={[
                            styles.txIcon,
                            compact && styles.txIconCompact,
                            { backgroundColor: tr.amount > 0 ? glassTokens.successSoft : 'rgba(17, 19, 21, 0.06)' },
                          ]}
                        >
                          <Ionicons
                            name={tr.amount > 0 ? 'arrow-down' : 'arrow-up'}
                            size={compact ? 14 : 16}
                            color={tr.amount > 0 ? glassTokens.success : glassTokens.ink}
                          />
                        </View>
                        <View style={[styles.rowBody, compact && styles.rowBodyCompact]}>
                          <Text style={[styles.txTitle, compact && styles.txTitleCompact]}>
                            {TRANSACTION_LABELS[tr.type]}
                          </Text>
                          <Text style={[styles.rowMeta, compact && styles.rowMetaCompact]} numberOfLines={1}>
                            {titles[tr.taskId] ? `${titles[tr.taskId]} · ` : ''}
                            {formatDate(tr.createdAt)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.txAmount,
                            compact && styles.txAmountCompact,
                            tr.amount > 0 && styles.txAmountPositive,
                          ]}
                        >
                          {sign}
                          {formatCoins(Math.abs(tr.amount))}
                        </Text>
                      </View>
                    );
                  })}
                </GlassCard>
              ) : (
                <Empty
                  icon="wallet-outline"
                  title="Операций пока нет"
                  text="Здесь будут отображаться заморозки, возвраты и начисления монет."
                  compact={compact}
                />
              ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function StatCell({
  value,
  label,
  active,
  compact,
  onPress,
}: {
  value: number;
  label: string;
  active: boolean;
  compact: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.statCell, pressed && { opacity: 0.65 }]}>
      <Text style={[styles.statValue, compact && styles.statValueCompact]}>{value}</Text>
      <Text style={[styles.statLabel, compact && styles.statLabelCompact, active && styles.statLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function TaskRow({
  task,
  onPress,
  highlight,
  earn,
  compact,
}: {
  task: Task;
  onPress: () => void;
  highlight?: boolean;
  earn?: boolean;
  compact: boolean;
}) {
  const status = STATUS_INFO[task.status];
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <GlassCard
          tone={highlight ? 'accent' : 'light'}
          radius={compact ? 18 : 22}
          style={[styles.taskRow, compact && styles.taskRowCompact, pressed && styles.pressedCard]}
        >
          <View style={[styles.rowBody, compact && styles.rowBodyCompact]}>
            <View style={styles.statusWrap}>
              <StatusPill
                text={highlight ? 'Нужна проверка' : status.text}
                tone={highlight ? 'primary' : status.tone}
                compact={compact}
              />
            </View>
            <Text style={[styles.rowTitle, compact && styles.rowTitleCompact]} numberOfLines={1}>
              {task.title}
            </Text>
            <Text style={[styles.rowMeta, compact && styles.rowMetaCompact]}>
              {formatDate(task.createdAt as { toDate: () => Date } | null)} · {task.radius} м
            </Text>
          </View>

          <View style={styles.taskRight}>
            <View style={styles.priceBox}>
              <Text style={[styles.priceValue, compact && styles.priceValueCompact]}>
                {earn ? '+' : ''}
                {formatCoins(task.price)}
              </Text>
              <Text style={[styles.priceUnit, compact && styles.priceUnitCompact]}>монет</Text>
            </View>
            {task.status !== 'cancelled' && (
              <View style={[styles.arrowCircle, compact && styles.arrowCircleCompact]}>
                <Ionicons name="chevron-forward" size={compact ? 13 : 16} color="#fff" />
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
  compact,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text: string;
  compact: boolean;
}) {
  return (
    <GlassCard
      tone="subtle"
      radius={compact ? 20 : 26}
      style={[styles.emptyCard, compact && styles.emptyCardCompact]}
    >
      <View style={[styles.emptyIconBadge, compact && styles.emptyIconBadgeCompact]}>
        <Ionicons name={icon} size={compact ? 18 : 22} color={glassTokens.inkSecondary} />
      </View>
      <Text style={[styles.emptyTitle, compact && styles.emptyTitleCompact]}>{title}</Text>
      <Text style={[styles.emptyText, compact && styles.emptyTextCompact]}>{text}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 32 },
  scrollCompact: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 24 },
  inner: { width: '100%', maxWidth: 600, alignSelf: 'center', gap: 14 },
  innerCompact: { gap: 10 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 2, marginBottom: 2 },
  headerCompact: { gap: 10 },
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
  avatarCompact: { width: 40, height: 40, borderRadius: 20 },
  avatarText: { fontSize: 19, fontWeight: '700', color: '#fff' },
  avatarTextCompact: { fontSize: 16 },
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
  avatarDotCompact: { width: 9, height: 9, borderRadius: 4.5, borderWidth: 1.5 },
  userMeta: { flex: 1, gap: 1 },
  userName: { fontSize: 19, fontWeight: '700', letterSpacing: -0.4, color: glassTokens.ink },
  userNameCompact: { fontSize: 16.5 },
  userEmail: { fontSize: 12.5, color: glassTokens.inkSecondary },
  userEmailCompact: { fontSize: 11.5 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerActionsCompact: { gap: 6 },

  heroCard: { padding: 20, position: 'relative' },
  heroCardCompact: { paddingHorizontal: 16, paddingVertical: 14 },
  heroGlowLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 28,
    overflow: 'hidden',
  },
  heroGlowLayerCompact: { borderRadius: 22 },
  heroAmberGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    top: -85,
    right: -55,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.44)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0.14)', positions: ['50%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  heroAmberGlowCompact: { width: 210, height: 210, top: -65, right: -57 },
  heroWarmBottomGlow: {
    position: 'absolute',
    width: 170,
    height: 170,
    bottom: -75,
    left: -45,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.16)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  heroRingSm: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    top: -30,
    right: -20,
    borderWidth: 1,
    borderColor: 'rgba(244, 122, 53, 0.36)',
  },
  heroRingSmCompact: { width: 124, height: 124, borderRadius: 62, top: -22, right: -14 },
  heroRingMd: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    top: -70,
    right: -60,
    borderWidth: 1,
    borderColor: 'rgba(244, 122, 53, 0.18)',
  },
  heroRingMdCompact: { width: 190, height: 190, borderRadius: 95, top: -55, right: -47 },
  heroRingLg: {
    position: 'absolute',
    width: 310,
    height: 310,
    borderRadius: 155,
    top: -110,
    right: -100,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  heroRingLgCompact: { width: 256, height: 256, borderRadius: 128, top: -88, right: -80 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 1.4, color: 'rgba(255, 255, 255, 0.50)' },
  heroLabelCompact: { fontSize: 10 },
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
  heroPillCompact: { paddingHorizontal: 8, paddingVertical: 3.5 },
  heroPillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: glassTokens.accent },
  heroPillText: { fontSize: 11.5, fontWeight: '600', color: 'rgba(255, 255, 255, 0.88)' },
  heroPillTextCompact: { fontSize: 10.5 },

  heroBalanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 12 },
  heroBalanceRowCompact: { marginTop: 8, gap: 6 },
  heroBalanceValue: {
    fontSize: 46,
    fontWeight: '700',
    letterSpacing: -2,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroBalanceValueCompact: { fontSize: 36, letterSpacing: -1.5 },
  heroBalanceUnit: { fontSize: 16, fontWeight: '500', color: 'rgba(255, 255, 255, 0.48)' },
  heroBalanceUnitCompact: { fontSize: 13.5 },
  heroDivider: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.10)', marginVertical: 16 },
  heroDividerCompact: { marginVertical: 11 },
  heroMetricsRow: { flexDirection: 'row', alignItems: 'center' },
  heroMetric: { flex: 1, gap: 3 },
  heroVerticalDivider: { width: 1, height: 28, backgroundColor: 'rgba(255, 255, 255, 0.10)', marginHorizontal: 14 },
  heroVerticalDividerCompact: { height: 22 },
  heroMetricLabel: { fontSize: 11.5, color: 'rgba(255, 255, 255, 0.50)' },
  heroMetricLabelCompact: { fontSize: 10.5 },
  heroMetricValue: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  heroMetricValueCompact: { fontSize: 13.5 },
  heroMetricAccent: { color: glassTokens.accentBright },

  reviewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  reviewBannerCompact: { paddingHorizontal: 13, paddingVertical: 10 },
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
  reviewTextCompact: { fontSize: 12.5 },
  arrowCircleSm: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: glassTokens.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowCircleSmCompact: { width: 24, height: 24, borderRadius: 12 },

  statsCard: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8 },
  statsCardCompact: { paddingVertical: 10 },
  statCell: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  statDivider: { width: 1, height: 30, backgroundColor: glassTokens.hairline },
  statDividerCompact: { height: 24 },
  statValue: { fontSize: 24, fontWeight: '700', letterSpacing: -0.6, color: glassTokens.ink, fontVariant: ['tabular-nums'] },
  statValueCompact: { fontSize: 19 },
  statLabel: { fontSize: 12, fontWeight: '500', color: glassTokens.inkSecondary },
  statLabelCompact: { fontSize: 11 },
  statLabelActive: { color: glassTokens.ink, fontWeight: '600' },

  tabsShell: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '160deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.36)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.16)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.80)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 18, color: 'rgba(17, 19, 21, 0.06)' },
    ],
  },
  tabsShellCompact: { padding: 3 },
  tabItem: { flex: 1, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabItemCompact: { paddingVertical: 7, paddingHorizontal: 4 },
  tabItemActive: {
    backgroundColor: glassTokens.ink,
    boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: 'rgba(17, 19, 21, 0.22)' }],
  },
  tabLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabText: { fontSize: 12, fontWeight: '600', color: glassTokens.inkSecondary },
  tabTextCompact: { fontSize: 11.5 },
  tabTextActive: { color: '#FFFFFF' },
  tabDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: glassTokens.accent },

  listGap: { gap: 10 },
  listGapCompact: { gap: 8 },
  pressedCard: { transform: [{ scale: 0.985 }], opacity: 0.9 },

  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  taskRowCompact: { paddingHorizontal: 12, paddingVertical: 10, gap: 10 },
  rowBody: { flex: 1, gap: 4 },
  rowBodyCompact: { gap: 2.5 },
  statusWrap: { alignSelf: 'flex-start' },
  rowTitle: { fontSize: 16, fontWeight: '600', letterSpacing: -0.2, color: glassTokens.ink },
  rowTitleCompact: { fontSize: 14 },
  rowTitleMuted: { color: glassTokens.inkSecondary, fontWeight: '500' },
  rowMeta: { fontSize: 12.5, color: glassTokens.inkSecondary },
  rowMetaCompact: { fontSize: 11 },
  taskRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  priceBox: { alignItems: 'flex-end' },
  priceValue: { fontSize: 17, fontWeight: '700', color: glassTokens.ink, fontVariant: ['tabular-nums'] },
  priceValueCompact: { fontSize: 14.5 },
  priceUnit: { fontSize: 11, color: glassTokens.inkMuted },
  priceUnitCompact: { fontSize: 10 },
  arrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: glassTokens.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowCircleCompact: { width: 26, height: 26, borderRadius: 13 },

  videoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  videoRowCompact: { padding: 9, gap: 10 },
  thumbBox: { position: 'relative', width: 64, height: 64, borderRadius: 16, overflow: 'hidden' },
  thumbBoxCompact: { width: 52, height: 52, borderRadius: 13 },
  videoThumb: { width: 64, height: 64, backgroundColor: 'rgba(17, 19, 21, 0.08)' },
  videoThumbCompact: { width: 52, height: 52 },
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
  thumbPlayCompact: { width: 24, height: 24, borderRadius: 12, marginTop: -12, marginLeft: -12 },

  historyCard: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  historyCardCompact: { paddingHorizontal: 13, paddingTop: 11, paddingBottom: 4 },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  historyHeaderCompact: { paddingBottom: 8 },
  historyHeaderTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.1, color: glassTokens.inkSecondary },
  historyHeaderTitleCompact: { fontSize: 10 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: glassTokens.hairline,
  },
  txRowCompact: { paddingVertical: 9, gap: 10 },
  txIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  txIconCompact: { width: 30, height: 30, borderRadius: 15 },
  txTitle: { fontSize: 14.5, fontWeight: '600', color: glassTokens.ink },
  txTitleCompact: { fontSize: 13 },
  txAmount: { fontSize: 15.5, fontWeight: '700', color: glassTokens.ink, fontVariant: ['tabular-nums'] },
  txAmountCompact: { fontSize: 13.5 },
  txAmountPositive: { color: glassTokens.success },

  emptyCard: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24, gap: 8 },
  emptyCardCompact: { paddingVertical: 22, paddingHorizontal: 18, gap: 6 },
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
  emptyIconBadgeCompact: { width: 40, height: 40, borderRadius: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: glassTokens.ink },
  emptyTitleCompact: { fontSize: 14.5 },
  emptyText: { fontSize: 13.5, lineHeight: 19, textAlign: 'center', color: glassTokens.inkSecondary },
  emptyTextCompact: { fontSize: 12.5, lineHeight: 17.5 },
});
