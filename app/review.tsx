import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { doc, onSnapshot } from 'firebase/firestore';
import { ComponentProps, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { formatCoins, GlassBackdrop, GlassCard, GlassIconButton, glassTokens, StatusPill } from '../components/ui/glass';
import { Input } from '../components/ui/input';
import { db } from '../firebase';
import { useAuth } from '../hooks/use-auth';
import {
  acceptSubmission,
  getSubmission,
  rejectSubmission,
  STATUS_INFO,
  Submission,
  Task,
} from '../services/tasks';

const REJECT_REASONS = ['Не та точка', 'Плохое качество', 'Не соответствует описанию'];

export default function ReviewScreen() {
  const { width } = useWindowDimensions();
  const compact = width < 520;

  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const { user } = useAuth();
  const [task, setTask] = useState<Task | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  // Задание — в реальном времени (статус может поменяться)
  useEffect(() => {
    if (!taskId) return;
    return onSnapshot(doc(db, 'tasks', taskId), (snap) => {
      setTask(snap.exists() ? ({ id: snap.id, ...snap.data() } as Task) : null);
      setLoading(false);
    });
  }, [taskId]);

  // Видео подгружаем один раз, когда известен submissionId
  useEffect(() => {
    if (task?.submissionId && task.submissionId !== submission?.id) {
      getSubmission(task.submissionId).then(setSubmission);
    }
  }, [task?.submissionId, submission?.id]);

  const isAuthor = !!user && task?.authorId === user.uid;
  const canReview = isAuthor && task?.status === 'review';

  const handleAccept = () => {
    if (!task || !user) return;
    Alert.alert('Принять видео?', `Исполнитель получит ${task.price} монет.`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Принять',
        onPress: async () => {
          setBusy(true);
          try {
            await acceptSubmission(user.uid, task.id);
          } catch (e: any) {
            Alert.alert('Ошибка', e.message);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const handleReject = async () => {
    if (!task || !user) return;
    if (reason.trim().length < 3) {
      Alert.alert('Укажите причину', 'Исполнитель увидит, что нужно исправить');
      return;
    }
    setBusy(true);
    try {
      await rejectSubmission(user.uid, task.id, reason.trim());
      router.back();
    } catch (e: any) {
      Alert.alert('Ошибка', e.message);
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.stateRoot}>
        <GlassBackdrop />
        <GlassCard tone="light" radius={24} style={styles.stateCard}>
          <ActivityIndicator color={glassTokens.ink} />
          <Text style={styles.stateText}>Загружаем видео…</Text>
        </GlassCard>
      </View>
    );
  }

  if (!task) {
    return (
      <View style={styles.stateRoot}>
        <GlassBackdrop />
        <GlassCard tone="subtle" radius={24} style={styles.stateCard}>
          <Text style={styles.stateText}>Задание не найдено</Text>
          <Button title="Назад" variant="secondary" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
        </GlassCard>
      </View>
    );
  }

  const status = STATUS_INFO[task.status];
  const date = submission?.createdAt?.toDate?.();

  return (
    <View style={styles.root}>
      <GlassBackdrop />

      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Шапка */}
        <View style={[styles.header, compact && styles.headerCompact]}>
          <GlassIconButton icon="chevron-back" onPress={() => router.back()} compact={compact} />
          <Text style={[styles.headerTitle, compact && styles.headerTitleCompact]} numberOfLines={1}>
            Проверка видео
          </Text>
          <StatusPill text={status.text} tone={status.tone} compact={compact} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, compact && styles.scrollCompact]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.inner, compact && styles.innerCompact]}>
            {/* Видео */}
            <View style={[styles.videoBox, !compact && styles.videoBoxTablet, compact && styles.videoBoxCompact]}>
              {submission ? (
                <Player uri={submission.videoUrl} />
              ) : task.submissionId ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.videoFallback}>Видео недоступно или было отклонено</Text>
              )}
            </View>

            {/* Задание — тёмное стекло с тёплым отблеском */}
            <GlassCard
              tone="dark"
              radius={compact ? 22 : 26}
              style={[styles.taskCard, compact && styles.taskCardCompact]}
            >
              <View style={[styles.taskGlowLayer, compact && styles.taskGlowLayerCompact]} pointerEvents="none">
                <View style={styles.taskAmberGlow} />
              </View>

              <View style={styles.rowBetween}>
                <View style={styles.labelRow}>
                  <View style={styles.labelDot} />
                  <Text style={styles.darkLabel}>ВИДЕОЗАДАНИЕ</Text>
                </View>
                <Text style={[styles.darkPrice, compact && styles.darkPriceCompact]}>
                  {formatCoins(task.price)} монет
                </Text>
              </View>

              <Text style={[styles.darkTitle, compact && styles.darkTitleCompact]}>{task.title}</Text>
              <Text style={[styles.darkDesc, compact && styles.darkDescCompact]}>{task.description}</Text>
            </GlassCard>

            {/* Данные съёмки */}
            {submission && (
              <GlassCard
                tone="light"
                radius={compact ? 20 : 24}
                style={[styles.card, compact && styles.cardCompact]}
              >
                <Text style={styles.sectionLabel}>ДАННЫЕ СЪЁМКИ</Text>
                <InfoRow
                  icon={submission.distance <= task.radius ? 'checkmark-circle' : 'alert-circle'}
                  iconColor={submission.distance <= task.radius ? glassTokens.success : glassTokens.danger}
                  text={`Снято в ${submission.distance} м от точки (допустимо ${task.radius} м)`}
                  compact={compact}
                />
                <InfoRow
                  icon="time-outline"
                  text={`Длительность: ${submission.duration} сек`}
                  compact={compact}
                />
                {date && (
                  <InfoRow
                    icon="calendar-outline"
                    text={date.toLocaleString('ru-RU', {
                      day: 'numeric',
                      month: 'long',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    compact={compact}
                  />
                )}

                <View style={styles.miniMap}>
                  <MapView
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none"
                    initialRegion={{
                      latitude: task.latitude,
                      longitude: task.longitude,
                      latitudeDelta: Math.max(0.004, (task.radius / 111000) * 4),
                      longitudeDelta: Math.max(0.004, (task.radius / 111000) * 4),
                    }}
                  >
                    <Circle
                      center={task}
                      radius={task.radius}
                      strokeColor={glassTokens.accent}
                      fillColor="rgba(244,122,53,0.12)"
                    />
                    <Marker coordinate={task} pinColor={glassTokens.accent} title="Точка задания" />
                    <Marker coordinate={submission} pinColor="#3B82F6" title="Место съёмки" />
                  </MapView>
                </View>

                <View style={styles.legend}>
                  <Legend color={glassTokens.accent} text="Точка задания" />
                  <Legend color="#3B82F6" text="Место съёмки" />
                </View>
              </GlassCard>
            )}

            {submission?.status === 'rejected' && submission.rejectReason && (
              <GlassCard
                tone="accent"
                radius={compact ? 18 : 22}
                style={[styles.card, compact && styles.cardCompact]}
              >
                <InfoRow
                  icon="close-circle"
                  iconColor={glassTokens.danger}
                  text={`Отклонено: ${submission.rejectReason}`}
                  compact={compact}
                />
              </GlassCard>
            )}

            {/* Отклонение: выбор причины */}
            {canReview && rejecting && (
              <GlassCard
                tone="light"
                radius={compact ? 20 : 24}
                style={[styles.card, compact && styles.cardCompact]}
              >
                <Text style={styles.sectionLabel}>ПРИЧИНА ОТКЛОНЕНИЯ</Text>
                <View style={styles.reasons}>
                  {REJECT_REASONS.map((r) => {
                    const active = reason === r;
                    return (
                      <Pressable
                        key={r}
                        onPress={() => setReason(r)}
                        style={[styles.reasonChip, active && styles.reasonChipActive]}
                      >
                        <Text style={[styles.reasonText, active && styles.reasonTextActive]}>{r}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Input
                  placeholder="Или напишите свою причину"
                  value={reason}
                  onChangeText={setReason}
                  maxLength={150}
                  style={{ marginBottom: 0 }}
                />
              </GlassCard>
            )}
          </View>
        </ScrollView>

        {/* Нижние кнопки */}
        {canReview && (
          <View style={styles.footer}>
            <View style={styles.footerInner}>
              {rejecting ? (
                <>
                  <Button title="Назад" variant="secondary" onPress={() => setRejecting(false)} style={{ flex: 1 }} />
                  <Button title="Отклонить" variant="danger" onPress={handleReject} loading={busy} style={{ flex: 1 }} />
                </>
              ) : (
                <>
                  <Button title="Отклонить" variant="secondary" onPress={() => setRejecting(true)} style={{ flex: 1 }} />
                  <Button title="Принять" icon="checkmark" onPress={handleAccept} loading={busy} style={{ flex: 1 }} />
                </>
              )}
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />;
}

function InfoRow({
  icon,
  text,
  iconColor = glassTokens.inkMuted,
  compact,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  text: string;
  iconColor?: string;
  compact: boolean;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={compact ? 16 : 18} color={iconColor} />
      <Text style={[styles.infoText, compact && styles.infoTextCompact]}>{text}</Text>
    </View>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  stateRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  stateCard: { width: '100%', maxWidth: 340, padding: 24, alignItems: 'center', gap: 14 },
  stateText: { fontSize: 14.5, color: glassTokens.inkSecondary, textAlign: 'center' },

  header: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerCompact: { paddingHorizontal: 14, paddingVertical: 8 },
  headerTitle: { flex: 1, fontSize: 19, fontWeight: '700', letterSpacing: -0.4, color: glassTokens.ink },
  headerTitleCompact: { fontSize: 17 },

  scroll: { paddingHorizontal: 16, paddingBottom: 24 },
  scrollCompact: { paddingHorizontal: 14, paddingBottom: 20 },
  inner: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 14 },
  innerCompact: { gap: 10 },

  videoBox: {
    aspectRatio: 9 / 12,
    backgroundColor: '#0C0D10',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: [{ offsetX: 0, offsetY: 16, blurRadius: 34, color: 'rgba(15, 17, 20, 0.22)' }],
  },
  videoBoxTablet: { maxHeight: 460 },
  videoBoxCompact: { borderRadius: 20 },
  videoFallback: { color: '#9CA3AF', fontSize: 14, textAlign: 'center', padding: 20 },

  taskCard: { padding: 18, position: 'relative' },
  taskCardCompact: { padding: 15 },
  taskGlowLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 26,
    overflow: 'hidden',
  },
  taskGlowLayerCompact: { borderRadius: 22 },
  taskAmberGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    top: -65,
    right: -45,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.34)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  labelDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: glassTokens.accent },
  darkLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, color: glassTokens.accentBright },
  darkPrice: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  darkPriceCompact: { fontSize: 14.5 },
  darkTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: '#FFFFFF', marginTop: 10 },
  darkTitleCompact: { fontSize: 16 },
  darkDesc: { fontSize: 14, lineHeight: 20, color: 'rgba(255, 255, 255, 0.72)', marginTop: 6 },
  darkDescCompact: { fontSize: 13, lineHeight: 18.5 },

  card: { padding: 16, gap: 10 },
  cardCompact: { padding: 13, gap: 8 },
  sectionLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.1, color: glassTokens.inkSecondary },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { flex: 1, fontSize: 14, color: glassTokens.ink },
  infoTextCompact: { fontSize: 13 },

  miniMap: { height: 170, borderRadius: 16, overflow: 'hidden', marginTop: 2 },
  legend: { flexDirection: 'row', gap: 16 },
  legendDot: { width: 9, height: 9, borderRadius: 4.5 },
  legendText: { fontSize: 12, color: glassTokens.inkSecondary },

  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  reasonChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
  },
  reasonChipActive: { backgroundColor: glassTokens.ink, borderColor: glassTokens.ink },
  reasonText: { fontSize: 12.5, fontWeight: '600', color: glassTokens.inkSecondary },
  reasonTextActive: { color: '#FFFFFF' },

  footer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.75)',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '180deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.68)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.45)', positions: ['100%'] },
        ],
      },
    ],
  },
  footerInner: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
  },
});
