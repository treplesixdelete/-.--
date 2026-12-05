import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { Badge, Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { colors, radius, spacing, typography } from '../constants/theme';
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
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!task) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={typography.bodySecondary}>Задание не найдено</Text>
        <Button title="Назад" variant="ghost" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const status = STATUS_INFO[task.status];
  const date = submission?.createdAt?.toDate?.();

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Шапка */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[typography.h3, { flex: 1 }]} numberOfLines={1}>
          Проверка видео
        </Text>
        <Badge text={status.text} tone={status.tone} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Видео */}
        <View style={styles.videoBox}>
          {submission ? (
            <Player uri={submission.videoUrl} />
          ) : task.submissionId ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ color: '#9CA3AF', fontSize: 14, textAlign: 'center', padding: spacing.lg }}>
              Видео недоступно или было отклонено
            </Text>
          )}
        </View>

        {/* Задание */}
        <Card>
          <View style={styles.rowBetween}>
            <Text style={typography.label}>Видеозадание</Text>
            <Text style={styles.price}>{task.price} монет</Text>
          </View>
          <Text style={[typography.h3, { marginTop: spacing.sm }]}>{task.title}</Text>
          <Text style={[typography.bodySecondary, { marginTop: 4, lineHeight: 20 }]}>{task.description}</Text>
        </Card>

        {/* Данные съёмки — автоматическая проверка геолокации */}
        {submission && (
          <Card style={{ gap: spacing.md }}>
            <Text style={typography.h3}>Данные съёмки</Text>
            <InfoRow
              icon={submission.distance <= task.radius ? 'checkmark-circle' : 'alert-circle'}
              iconColor={submission.distance <= task.radius ? colors.success : colors.danger}
              text={`Снято в ${submission.distance} м от точки (допустимо ${task.radius} м)`}
            />
            <InfoRow icon="time-outline" text={`Длительность: ${submission.duration} сек`} />
            {date && (
              <InfoRow
                icon="calendar-outline"
                text={date.toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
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
                  strokeColor={colors.primary}
                  fillColor="rgba(244,122,53,0.12)"
                />
                <Marker coordinate={task} pinColor={colors.primary} title="Точка задания" />
                <Marker coordinate={submission} pinColor="#3B82F6" title="Место съёмки" />
              </MapView>
            </View>
            <View style={styles.legend}>
              <Legend color={colors.primary} text="Точка задания" />
              <Legend color="#3B82F6" text="Место съёмки" />
            </View>
          </Card>
        )}

        {submission?.status === 'rejected' && submission.rejectReason && (
          <Card>
            <InfoRow icon="close-circle" iconColor={colors.danger} text={`Отклонено: ${submission.rejectReason}`} />
          </Card>
        )}

        {/* Отклонение: выбор причины */}
        {canReview && rejecting && (
          <Card>
            <Text style={[typography.h3, { marginBottom: spacing.md }]}>Причина отклонения</Text>
            <View style={styles.reasons}>
              {REJECT_REASONS.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setReason(r)}
                  style={[styles.reasonChip, reason === r && styles.reasonChipActive]}
                >
                  <Text style={[styles.reasonText, reason === r && { color: colors.primary }]}>{r}</Text>
                </Pressable>
              ))}
            </View>
            <Input placeholder="Или напишите свою причину" value={reason} onChangeText={setReason} maxLength={150} />
          </Card>
        )}
      </ScrollView>

      {/* Нижние кнопки */}
      {canReview && (
        <View style={styles.footer}>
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
      )}
    </SafeAreaView>
  );
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />;
}

function InfoRow({ icon, text, iconColor = colors.textMuted }: { icon: any; text: string; iconColor?: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={iconColor} />
      <Text style={[typography.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={typography.caption}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: { width: 32 },
  scroll: { padding: spacing.lg, paddingTop: 0, gap: spacing.lg },
  videoBox: {
    aspectRatio: 9 / 12,
    backgroundColor: '#000',
    borderRadius: radius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  price: { fontSize: 15, fontWeight: '700', color: colors.text },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  miniMap: { height: 180, borderRadius: radius.md, overflow: 'hidden' },
  legend: { flexDirection: 'row', gap: spacing.lg },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  reasonChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  reasonChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  reasonText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
