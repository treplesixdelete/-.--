import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { GlassBackdrop, GlassCard, GlassIconButton, glassTokens, StatusPill } from '../components/ui/glass';
import { db } from '../firebase';
import { useAuth } from '../hooks/use-auth';
import { formatDate } from '../services/profile';
import { deleteVideo, VideoPost } from '../services/videos';

export default function VideoScreen() {
  const { width } = useWindowDimensions();
  const compact = width < 520;

  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const { user } = useAuth();
  const [video, setVideo] = useState<VideoPost | null>(null);
  const [loading, setLoading] = useState(Boolean(videoId));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!videoId) return;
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
      <View style={styles.stateRoot}>
        <GlassBackdrop />
        <GlassCard tone="light" radius={24} style={styles.stateCard}>
          <ActivityIndicator color={glassTokens.ink} />
          <Text style={styles.stateText}>Загружаем видео…</Text>
        </GlassCard>
      </View>
    );
  }

  if (!video) {
    return (
      <View style={styles.stateRoot}>
        <GlassBackdrop />
        <GlassCard tone="subtle" radius={24} style={styles.stateCard}>
          <Text style={styles.stateText}>Видео не найдено</Text>
          <Button title="Назад" variant="secondary" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
        </GlassCard>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <GlassBackdrop />

      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Шапка */}
        <View style={[styles.header, compact && styles.headerCompact]}>
          <GlassIconButton icon="chevron-back" onPress={() => router.back()} compact={compact} />
          <Text style={[styles.headerTitle, compact && styles.headerTitleCompact]} numberOfLines={1}>
            Видео на карте
          </Text>
          {isAuthor && (
            <GlassIconButton
              icon="trash-outline"
              color={glassTokens.danger}
              onPress={handleDelete}
              compact={compact}
            />
          )}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, compact && styles.scrollCompact]}
        >
          <View style={[styles.inner, compact && styles.innerCompact]}>
            {/* Видеоплеер */}
            <View style={[styles.videoBox, !compact && styles.videoBoxTablet, compact && styles.videoBoxCompact]}>
              <Player uri={video.videoUrl} />
            </View>

            {/* Детали */}
            <GlassCard
              tone="light"
              radius={compact ? 20 : 24}
              style={[styles.card, compact && styles.cardCompact]}
            >
              <View style={styles.rowBetween}>
                <StatusPill text="Свободное видео" tone="info" compact={compact} />
                <Text style={styles.durationText}>{video.duration} сек</Text>
              </View>

              {!!video.caption && (
                <Text style={[styles.caption, compact && styles.captionCompact]}>{video.caption}</Text>
              )}

              <View style={styles.infoRow}>
                <Ionicons name="person-outline" size={16} color={glassTokens.inkMuted} />
                <Text style={[styles.infoText, compact && styles.infoTextCompact]}>{video.authorName}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="calendar-outline" size={16} color={glassTokens.inkMuted} />
                <Text style={[styles.infoText, compact && styles.infoTextCompact]}>{formatDate(video.createdAt)}</Text>
              </View>
            </GlassCard>

            {/* Компактная мини-карта */}
            <GlassCard
              tone="light"
              radius={compact ? 20 : 24}
              style={[styles.card, compact && styles.cardCompact]}
            >
              <Text style={styles.sectionLabel}>МЕСТО СЪЁМКИ</Text>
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
                    pinColor={glassTokens.info}
                  />
                </MapView>
              </View>
            </GlassCard>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />;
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

  scroll: { paddingHorizontal: 16, paddingBottom: 28 },
  scrollCompact: { paddingHorizontal: 14, paddingBottom: 22 },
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

  card: { padding: 16, gap: 10 },
  cardCompact: { padding: 13, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  durationText: { fontSize: 12, fontWeight: '600', color: glassTokens.inkSecondary },
  caption: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3, color: glassTokens.ink },
  captionCompact: { fontSize: 15.5 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 14, color: glassTokens.inkSecondary },
  infoTextCompact: { fontSize: 13 },
  sectionLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.1, color: glassTokens.inkSecondary },
  miniMap: { height: 170, borderRadius: 16, overflow: 'hidden' },
});
