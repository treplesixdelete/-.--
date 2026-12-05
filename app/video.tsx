import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { colors, radius, spacing, typography } from '../constants/theme';
import { db } from '../firebase';
import { useAuth } from '../hooks/use-auth';
import { formatDate } from '../services/profile';
import { deleteVideo, VideoPost } from '../services/videos';

export default function VideoScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const { user } = useAuth();
  const [video, setVideo] = useState<VideoPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!videoId) {
      setLoading(false);
      return;
    }
    return onSnapshot(
      doc(db, 'videos', videoId),
      (snap) => {
        setVideo(snap.exists() ? ({ id: snap.id, ...snap.data() } as VideoPost) : null);
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, [videoId]);

  const isAuthor = !!user && video?.authorId === user.uid;

  const handleDelete = () => {
    if (!user || !video || busy) return;
    Alert.alert('Удалить видео?', 'Оно исчезнет с карты.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteVideo(user.uid, video.id);
            router.back();
          } catch (e: any) {
            Alert.alert('Ошибка', e?.message ?? 'Не удалось удалить видео');
            setBusy(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!video) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={typography.bodySecondary}>Видео не найдено</Text>
        <Button title="Назад" variant="ghost" onPress={() => router.back()} style={{ marginTop: spacing.sm }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Шапка */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[typography.h3, { flex: 1 }]} numberOfLines={1}>
          Видео на карте
        </Text>
        {isAuthor && (
          <Pressable onPress={handleDelete} disabled={busy} hitSlop={10} style={styles.deleteBtn}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Видеоплеер */}
        <View style={styles.videoBox}>
          <Player uri={video.videoUrl} />
        </View>

        {/* Детали */}
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.rowBetween}>
            <Text style={styles.freeLabel}>Свободное видео</Text>
            <Text style={typography.caption}>{video.duration} сек</Text>
          </View>

          {!!video.caption && <Text style={typography.h3}>{video.caption}</Text>}

          <View style={styles.infoRow}>
            <Ionicons name="person-outline" size={16} color={colors.textMuted} />
            <Text style={typography.bodySecondary}>{video.authorName}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={16} color={colors.textMuted} />
            <Text style={typography.bodySecondary}>{formatDate(video.createdAt)}</Text>
          </View>
        </Card>

        {/* Компактная мини-карта */}
        <Card style={{ gap: spacing.sm }}>
          <Text style={typography.h3}>Место съёмки</Text>
          <View style={styles.miniMap}>
            <MapView
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
              initialRegion={{
                latitude: video.latitude,
                longitude: video.longitude,
                latitudeDelta: 0.005,
                longitudeDelta: 0.005,
              }}
            >
              <Marker
                coordinate={{ latitude: video.latitude, longitude: video.longitude }}
                pinColor={colors.info}
              />
            </MapView>
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />;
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
  deleteBtn: { padding: spacing.xs },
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
  freeLabel: { fontSize: 13, fontWeight: '600', color: colors.info },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  miniMap: { height: 170, borderRadius: radius.md, overflow: 'hidden' },
});
