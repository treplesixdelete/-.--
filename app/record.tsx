import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { colors, radius, spacing, typography } from '../constants/theme';
import { useAuth } from '../hooks/use-auth';
import { uploadVideo } from '../services/cloudinary';
import { getTask, MAX_VIDEO_SEC, MIN_VIDEO_SEC, submitVideo, Task } from '../services/tasks';
import { distanceInMeters, LatLng } from '../utils/geo';

type Phase = 'camera' | 'recording' | 'preview' | 'uploading' | 'done';

export default function RecordScreen() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const { user } = useAuth();
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const cameraRef = useRef<CameraView>(null);

  const [task, setTask] = useState<Task | null>(null);
  const [phase, setPhase] = useState<Phase>('camera');
  const [seconds, setSeconds] = useState(0);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [recordPoint, setRecordPoint] = useState<LatLng | null>(null);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);

  useEffect(() => {
    if (taskId) getTask(taskId).then(setTask);
  }, [taskId]);

  useEffect(() => () => stopTimer(), []);

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  // ---- Запись ----

  const startRecording = async () => {
    if (!cameraRef.current || !task) return;

    // Повторная проверка геолокации прямо перед съёмкой
    let point: LatLng;
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      point = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
    } catch {
      Alert.alert('Ошибка', 'Не удалось определить местоположение');
      return;
    }
    const dist = distanceInMeters(point, task);
    if (dist > task.radius) {
      Alert.alert('Подойдите ближе к точке задания', `До зоны съёмки ещё ${Math.ceil(dist - task.radius)} м`);
      return;
    }
    setRecordPoint(point);

    secondsRef.current = 0;
    setSeconds(0);
    setPhase('recording');
    timerRef.current = setInterval(() => {
      secondsRef.current += 1;
      setSeconds(secondsRef.current);
    }, 1000);

    try {
      // Промис завершится после stopRecording() или по достижении maxDuration
      const result = await cameraRef.current.recordAsync({ maxDuration: MAX_VIDEO_SEC });
      stopTimer();
      if (!result?.uri) {
        setPhase('camera');
        return;
      }
      if (secondsRef.current < MIN_VIDEO_SEC) {
        Alert.alert('Слишком короткое видео', `Минимальная длительность — ${MIN_VIDEO_SEC} секунд`);
        setPhase('camera');
        return;
      }
      setVideoUri(result.uri);
      setPhase('preview');
    } catch (e: any) {
      stopTimer();
      setPhase('camera');
      Alert.alert('Ошибка записи', e?.message ?? 'Не удалось записать видео');
    }
  };

  const stopRecording = () => {
    if (secondsRef.current < MIN_VIDEO_SEC) return; // кнопка неактивна до минимума
    cameraRef.current?.stopRecording();
  };

  const retake = () => {
    setVideoUri(null);
    setSeconds(0);
    setPhase('camera');
  };

  // ---- Отправка ----

  const send = async () => {
    if (!videoUri || !task || !user || !recordPoint) return;
    setPhase('uploading');
    setProgress(0);
    try {
      const uploaded = await uploadVideo(videoUri, setProgress);
      await submitVideo(user.uid, task.id, {
        ...uploaded,
        duration: uploaded.duration || secondsRef.current,
        latitude: recordPoint.latitude,
        longitude: recordPoint.longitude,
        distance: Math.round(distanceInMeters(recordPoint, task)),
      });
      setPhase('done');
    } catch (e: any) {
      setPhase('preview');
      Alert.alert('Не удалось отправить видео', e?.message ?? 'Попробуйте ещё раз');
    }
  };

  const close = () => {
    if (phase === 'recording') return;
    if (phase === 'preview') {
      Alert.alert('Удалить запись?', 'Видео не будет отправлено.', [
        { text: 'Остаться', style: 'cancel' },
        { text: 'Выйти', style: 'destructive', onPress: () => router.back() },
      ]);
      return;
    }
    router.back();
  };

  // ---- Экраны ----

  if (!camPerm || !micPerm || !task) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!camPerm.granted || !micPerm.granted) {
    return (
      <SafeAreaView style={styles.permission}>
        <Ionicons name="videocam-outline" size={48} color={colors.primary} />
        <Text style={[typography.h2, { marginTop: spacing.lg, textAlign: 'center' }]}>Нужен доступ к камере</Text>
        <Text style={[typography.bodySecondary, styles.centerText]}>
          Чтобы выполнить задание, разрешите доступ к камере и микрофону.
        </Text>
        <Button
          title="Разрешить"
          onPress={async () => {
            await requestCam();
            await requestMic();
          }}
          style={styles.fullWidth}
        />
        <Button title="Назад" variant="ghost" onPress={() => router.back()} style={styles.fullWidth} />
      </SafeAreaView>
    );
  }

  if (phase === 'done') {
    return (
      <SafeAreaView style={styles.permission}>
        <View style={styles.doneIcon}>
          <Ionicons name="checkmark" size={40} color={colors.success} />
        </View>
        <Text style={[typography.h2, { marginTop: spacing.lg }]}>Видео отправлено</Text>
        <Text style={[typography.bodySecondary, styles.centerText]}>
          Заказчик проверит его. После принятия на ваш баланс поступит {task.price} монет.
        </Text>
        <Button title="Вернуться к карте" onPress={() => router.back()} style={styles.fullWidth} />
      </SafeAreaView>
    );
  }

  if ((phase === 'preview' || phase === 'uploading') && videoUri) {
    return (
      <Preview
        uri={videoUri}
        uploading={phase === 'uploading'}
        progress={progress}
        seconds={secondsRef.current}
        onRetake={retake}
        onSend={send}
        onClose={close}
      />
    );
  }

  // Камера
  const canStop = seconds >= MIN_VIDEO_SEC;
  const recording = phase === 'recording';

  return (
    <View style={styles.cameraContainer}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        mode="video"
        facing="back"
        videoQuality="720p"
        animateShutter={false}
      />

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        {/* Верх: закрыть + задание */}
        <View style={styles.topRow}>
          <Pressable onPress={close} style={[styles.roundBtn, recording && { opacity: 0.4 }]} hitSlop={8}>
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
          <View style={styles.taskPill}>
            <Text style={styles.taskPillText} numberOfLines={1}>
              {task.title}
            </Text>
          </View>
        </View>

        {/* Таймер */}
        <View style={styles.timerWrap}>
          {recording ? (
            <View style={styles.timer}>
              <View style={styles.recDot} />
              <Text style={styles.timerText}>
                {format(seconds)} / {format(MAX_VIDEO_SEC)}
              </Text>
            </View>
          ) : (
            <Text style={styles.hintText}>
              Видео {MIN_VIDEO_SEC}–{MAX_VIDEO_SEC} секунд
            </Text>
          )}
          {recording && !canStop && (
            <Text style={styles.hintText}>Остановить можно через {MIN_VIDEO_SEC - seconds} сек</Text>
          )}
        </View>

        {/* Кнопка записи */}
        <View style={styles.bottomRow}>
          <Pressable
            onPress={recording ? stopRecording : startRecording}
            style={[styles.recordOuter, recording && !canStop && { opacity: 0.5 }]}
          >
            <View style={recording ? styles.recordStop : styles.recordInner} />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Preview({
  uri,
  uploading,
  progress,
  seconds,
  onRetake,
  onSend,
  onClose,
}: {
  uri: string;
  uploading: boolean;
  progress: number;
  seconds: number;
  onRetake: () => void;
  onSend: () => void;
  onClose: () => void;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });

  useEffect(() => {
    if (uploading) player.pause();
  }, [uploading, player]);

  return (
    <View style={styles.cameraContainer}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topRow}>
          {!uploading && (
            <Pressable onPress={onClose} style={styles.roundBtn} hitSlop={8}>
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
          )}
          <View style={styles.taskPill}>
            <Text style={styles.taskPillText}>Предпросмотр · {format(seconds)}</Text>
          </View>
        </View>

        <View style={styles.previewPanel}>
          {uploading ? (
            <>
              <Text style={typography.h3}>Загрузка видео… {Math.round(progress * 100)}%</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
              </View>
              <Text style={[typography.caption, { marginTop: spacing.sm }]}>Не закрывайте приложение</Text>
            </>
          ) : (
            <View style={styles.previewButtons}>
              <Button title="Переснять" variant="secondary" icon="refresh" onPress={onRetake} style={{ flex: 1 }} />
              <Button title="Отправить" icon="send" onPress={onSend} style={{ flex: 1 }} />
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

function format(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  permission: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  centerText: { textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.xl, lineHeight: 20 },
  fullWidth: { alignSelf: 'stretch', marginTop: spacing.sm },
  doneIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cameraContainer: { flex: 1, backgroundColor: '#000' },
  overlay: { flex: 1, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskPill: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
  },
  taskPillText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  timerWrap: { alignItems: 'center', gap: spacing.sm, marginTop: 'auto', marginBottom: spacing.xl },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  timerText: { color: '#fff', fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hintText: {
    color: '#fff',
    fontSize: 13,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },

  bottomRow: { alignItems: 'center', paddingBottom: spacing.xxl },
  recordOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.danger },
  recordStop: { width: 30, height: 30, borderRadius: 6, backgroundColor: colors.danger },

  previewPanel: {
    backgroundColor: colors.surface,
    margin: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
  },
  previewButtons: { flexDirection: 'row', gap: spacing.md },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceMuted,
    marginTop: spacing.md,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.primary },
});
