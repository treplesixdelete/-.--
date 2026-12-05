import { Ionicons } from '@expo/vector-icons';
import BottomSheet, { BottomSheetScrollView, BottomSheetTextInput, BottomSheetView } from '@gorhom/bottom-sheet';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import MapView, { Circle, LongPressEvent, MapPressEvent } from 'react-native-maps';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BellButton } from '../../components/bell-button';
import { formatDistance, TaskCard } from '../../components/task-card';
import { MarkerVariant, TaskMarker } from '../../components/task-marker';
import { Button } from '../../components/ui/button';
import { formatCoins, GlassBackdrop, GlassCard, glassTokens, StatusPill } from '../../components/ui/glass';
import { Input } from '../../components/ui/input';
import { useAuth } from '../../hooks/use-auth';
import { formatDate } from '../../services/profile';
import {
  abandonTask,
  cancelTask,
  createTask,
  MIN_PRICE,
  RADIUS_OPTIONS,
  STATUS_INFO,
  subscribeTasks,
  takeTask,
  Task,
} from '../../services/tasks';
import { subscribeVideos, VideoPost } from '../../services/videos';
import { distanceInMeters, LatLng } from '../../utils/geo';

// Москва — если геолокация недоступна
const DEFAULT_LOCATION: LatLng = { latitude: 55.751244, longitude: 37.618423 };

// Прячем на карте лишние метки (магазины, кафе и т.д.), чтобы задания были заметнее
const mapStyle = [
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.attraction', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
];

export default function MapScreen() {
  const { width } = useWindowDimensions();
  const compact = width < 520;
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 10) + 74;
  const sheetBottomPadding = Math.max(insets.bottom, 10) + 84;

  const { user, profile } = useAuth();
  const uid = user?.uid;
  const mapRef = useRef<MapView>(null);
  const infoSheetRef = useRef<BottomSheet>(null);
  const videoSheetRef = useRef<BottomSheet>(null);
  const addMenuSheetRef = useRef<BottomSheet>(null);
  const createSheetRef = useRef<BottomSheet>(null);

  const [location, setLocation] = useState<LatLng | null>(null);
  const [locationReady, setLocationReady] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [draftPoint, setDraftPoint] = useState<LatLng | null>(null);
  const [pickingPoint, setPickingPoint] = useState(false);
  const [busy, setBusy] = useState(false);

  // Форма создания задания
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [taskRadius, setTaskRadius] = useState(RADIUS_OPTIONS[0]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Геолокация: запрашиваем разрешение и следим за перемещением
  useEffect(() => {
    let sub: Location.LocationSubscription | undefined;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationReady(true);
        Alert.alert('Нет доступа к геолокации', 'Без неё не получится выполнять задания рядом с вами.');
        return;
      }
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation({ latitude: current.coords.latitude, longitude: current.coords.longitude });
      setLocationReady(true);

      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
        (pos) => setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
      );
    })();
    return () => sub?.remove();
  }, []);

  // Задания и свободные видео из Firestore в реальном времени
  useEffect(() => {
    return subscribeTasks(setTasks, (e) => console.log('Ошибка загрузки заданий:', e));
  }, []);

  useEffect(() => {
    return subscribeVideos(setVideos, (e) => console.log('Ошибка загрузки видео:', e));
  }, []);

  // Что показываем: чужие активные + все свои (созданные или взятые мной)
  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.status === 'active' || t.authorId === uid || t.executorId === uid),
    [tasks, uid]
  );
  const nearbyCount = visibleTasks.filter((t) => t.status === 'active' && t.authorId !== uid).length;
  const selectedTask = tasks.find((t) => t.id === selectedId) ?? null;
  const selectedVideo = videos.find((v) => v.id === selectedVideoId) ?? null;

  const variantOf = (t: Task): MarkerVariant => {
    if (t.status === 'completed') return 'completed';
    if (t.authorId === uid || t.executorId === uid) return 'mine';
    return 'active';
  };

  const distanceTo = (p: LatLng) => (location ? distanceInMeters(location, p) : undefined);

  // ---- Действия ----

  const closeAllSheets = () => {
    infoSheetRef.current?.close();
    videoSheetRef.current?.close();
    addMenuSheetRef.current?.close();
    createSheetRef.current?.close();
  };

  const openTask = (t: Task) => {
    closeAllSheets();
    setDraftPoint(null);
    setSelectedVideoId(null);
    setPickingPoint(false);
    setSelectedId(t.id);
    infoSheetRef.current?.snapToIndex(0);
  };

  // Переход из профиля: /(tabs)?focus=<taskId> — показываем задание на карте
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  useEffect(() => {
    if (!focus) return;
    const t = tasks.find((x) => x.id === focus);
    if (!t) return;
    const timer = setTimeout(() => {
      openTask(t);
      mapRef.current?.animateToRegion(
        { latitude: t.latitude, longitude: t.longitude, latitudeDelta: 0.008, longitudeDelta: 0.008 },
        400
      );
      router.setParams({ focus: undefined });
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, tasks]);

  const openVideo = (v: VideoPost) => {
    closeAllSheets();
    setDraftPoint(null);
    setSelectedId(null);
    setPickingPoint(false);
    setSelectedVideoId(v.id);
    videoSheetRef.current?.snapToIndex(0);
  };

  const handleLongPress = (e: LongPressEvent) => {
    closeAllSheets();
    setSelectedId(null);
    setSelectedVideoId(null);
    setPickingPoint(false);
    setDraftPoint(e.nativeEvent.coordinate);
    setErrors({});
    createSheetRef.current?.snapToIndex(0);
  };

  const handleMapPress = (e: MapPressEvent) => {
    if (!pickingPoint || (e.nativeEvent as any).action === 'marker-press') return;
    setPickingPoint(false);
    setDraftPoint(e.nativeEvent.coordinate);
    setErrors({});
    createSheetRef.current?.snapToIndex(0);
  };

  const openAddMenu = () => {
    closeAllSheets();
    setSelectedId(null);
    setSelectedVideoId(null);
    setDraftPoint(null);
    setPickingPoint(false);
    addMenuSheetRef.current?.snapToIndex(0);
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPrice('');
    setTaskRadius(RADIUS_OPTIONS[0]);
    setErrors({});
    setDraftPoint(null);
  };

  const balance = profile?.balance ?? 0;
  const priceNum = parseInt(price, 10) || 0;

  const handleCreate = async () => {
    const e: Record<string, string> = {};
    if (title.trim().length < 3) e.title = 'Минимум 3 символа';
    if (description.trim().length < 5) e.description = 'Опишите, что нужно снять';
    if (priceNum < MIN_PRICE) e.price = `Минимум ${MIN_PRICE} монет`;
    else if (priceNum > balance) e.price = 'Недостаточно монет на балансе';
    setErrors(e);
    if (Object.keys(e).length || !uid || !draftPoint) return;

    setBusy(true);
    try {
      await createTask(uid, {
        title: title.trim(),
        description: description.trim(),
        price: priceNum,
        radius: taskRadius,
        latitude: draftPoint.latitude,
        longitude: draftPoint.longitude,
      });
      createSheetRef.current?.close();
      resetForm();
    } catch (err: any) {
      Alert.alert('Не удалось создать задание', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelTask = (t: Task) => {
    Alert.alert('Отменить задание?', `${t.price} монет вернутся на баланс.`, [
      { text: 'Нет', style: 'cancel' },
      {
        text: 'Отменить',
        style: 'destructive',
        onPress: async () => {
          if (!uid) return;
          setBusy(true);
          try {
            await cancelTask(uid, t.id);
            infoSheetRef.current?.close();
          } catch (err: any) {
            Alert.alert('Ошибка', err.message);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  // Проверяем свежую геопозицию: исполнитель должен быть в радиусе задания
  const checkInRadius = async (t: Task): Promise<boolean> => {
    let here = location;
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      here = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setLocation(here);
    } catch {
      // если не удалось — используем последнюю известную точку
    }
    if (!here) {
      Alert.alert('Нет геолокации', 'Включите геолокацию, чтобы выполнять задания');
      return false;
    }
    const dist = distanceInMeters(here, t);
    if (dist > t.radius) {
      Alert.alert(
        'Подойдите ближе к точке задания',
        `Вы в ${Math.round(dist)} м от точки. Снимать можно в радиусе ${t.radius} м — осталось ${Math.ceil(dist - t.radius)} м.`
      );
      return false;
    }
    return true;
  };

  const openCamera = (t: Task) => {
    infoSheetRef.current?.close();
    router.push({ pathname: '/record', params: { taskId: t.id } });
  };

  const handleTakeTask = async (t: Task) => {
    if (!uid) return;
    setBusy(true);
    try {
      if (!(await checkInRadius(t))) return;
      await takeTask(uid, t.id);
      openCamera(t);
    } catch (err: any) {
      Alert.alert('Не удалось взять задание', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleContinueTask = async (t: Task) => {
    setBusy(true);
    try {
      if (await checkInRadius(t)) openCamera(t);
    } finally {
      setBusy(false);
    }
  };

  const handleAbandonTask = (t: Task) => {
    Alert.alert('Отказаться от задания?', 'Оно снова станет доступно другим исполнителям.', [
      { text: 'Нет', style: 'cancel' },
      {
        text: 'Отказаться',
        style: 'destructive',
        onPress: async () => {
          if (!uid) return;
          try {
            await abandonTask(uid, t.id);
            infoSheetRef.current?.close();
          } catch (err: any) {
            Alert.alert('Ошибка', err.message);
          }
        },
      },
    ]);
  };

  const centerOnMe = () => {
    if (!location) return;
    mapRef.current?.animateToRegion({ ...location, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 400);
  };

  if (!locationReady) {
    return (
      <View style={styles.loaderRoot}>
        <GlassBackdrop />
        <GlassCard tone="light" radius={24} style={styles.loaderCard}>
          <ActivityIndicator color={glassTokens.ink} size="large" />
          <Text style={styles.loaderText}>Определяем местоположение…</Text>
        </GlassCard>
      </View>
    );
  }

  const start = location ?? DEFAULT_LOCATION;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        customMapStyle={mapStyle}
        initialRegion={{ ...start, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
        showsUserLocation
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        onPress={handleMapPress}
        onLongPress={handleLongPress}
      >
        {visibleTasks.map((t) => (
          <TaskMarker
            key={t.id}
            coordinate={t}
            variant={variantOf(t)}
            selected={t.id === selectedId}
            onPress={() => openTask(t)}
          />
        ))}

        {videos.map((v) => (
          <TaskMarker
            key={`v-${v.id}`}
            coordinate={v}
            variant="video"
            selected={v.id === selectedVideoId}
            onPress={() => openVideo(v)}
          />
        ))}

        {/* Радиус выбранного задания / создаваемого задания */}
        {selectedTask && (
          <Circle
            center={selectedTask}
            radius={selectedTask.radius}
            strokeColor={glassTokens.accent}
            fillColor="rgba(244,122,53,0.12)"
            strokeWidth={1.5}
          />
        )}
        {draftPoint && (
          <>
            <TaskMarker coordinate={draftPoint} variant="draft" selected />
            <Circle
              center={draftPoint}
              radius={taskRadius}
              strokeColor={glassTokens.accent}
              fillColor="rgba(244,122,53,0.12)"
              strokeWidth={1.5}
            />
          </>
        )}
      </MapView>

      {/* Верхняя панель */}
      <SafeAreaView edges={['top']} style={[styles.topBar, compact && styles.topBarCompact]} pointerEvents="box-none">
        <View style={[styles.glassPill, compact && styles.glassPillCompact]}>
          <View style={styles.pillDot} />
          <Text style={[styles.pillText, compact && styles.pillTextCompact]}>Доступно: {nearbyCount}</Text>
        </View>

        <View style={[styles.topRight, compact && styles.topRightCompact]}>
          <Pressable
            style={({ pressed }) => [
              styles.balancePill,
              compact && styles.balancePillCompact,
              pressed && { opacity: 0.85 },
            ]}
            onPress={() => router.navigate('/(tabs)/profile')}
          >
            <Ionicons name="wallet-outline" size={compact ? 14 : 16} color={glassTokens.accent} />
            <Text style={[styles.balanceText, compact && styles.balanceTextCompact]}>{formatCoins(balance)}</Text>
          </Pressable>
          <BellButton variant="glass" compact={compact} />
        </View>
      </SafeAreaView>

      {/* Подсказка и правые кнопки */}
      {pickingPoint ? (
        <View style={[styles.pickingBanner, { bottom: bottomOffset, right: compact ? 74 : 84 }]}>
          <Text style={[styles.hintText, { flex: 1 }]}>Нажмите на карту, чтобы выбрать точку</Text>
          <Pressable onPress={() => setPickingPoint(false)} hitSlop={8}>
            <Text style={styles.pickingCancel}>Отмена</Text>
          </Pressable>
        </View>
      ) : (
        !selectedTask &&
        !selectedVideo &&
        !draftPoint && (
          <View style={[styles.hint, { bottom: bottomOffset, right: compact ? 74 : 84 }]} pointerEvents="none">
            <Text style={styles.hintText} numberOfLines={1}>
              Удерживайте карту или нажмите +
            </Text>
          </View>
        )
      )}

      <View style={[styles.fabGroup, { bottom: bottomOffset }]} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [styles.fabGlass, compact && styles.fabGlassCompact, pressed && styles.fabPressed]}
          onPress={centerOnMe}
        >
          <Ionicons name="locate" size={compact ? 19 : 21} color={glassTokens.ink} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.fabDark, compact && styles.fabDarkCompact, pressed && styles.fabPressed]}
          onPress={openAddMenu}
        >
          <Ionicons name="add" size={compact ? 22 : 25} color="#fff" />
        </Pressable>
      </View>

      {/* Шторка: просмотр задания */}
      <BottomSheet
        ref={infoSheetRef}
        index={-1}
        enablePanDownToClose
        onClose={() => setSelectedId(null)}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.sheetHandle}
      >
        <BottomSheetView style={[styles.sheetContent, { paddingBottom: sheetBottomPadding }]}>
          {selectedTask && (
            <>
              <TaskCard
                title={selectedTask.title}
                description={selectedTask.description}
                price={selectedTask.price}
                distance={distanceTo(selectedTask)}
                status={STATUS_INFO[selectedTask.status]}
                flat
              />
              <View style={styles.metaRow}>
                <Ionicons name="radio-button-on-outline" size={16} color={glassTokens.inkMuted} />
                <Text style={styles.metaText}>Снимать в радиусе {selectedTask.radius} м от точки</Text>
              </View>
              {selectedTask.authorId === uid && (
                <View style={styles.metaRow}>
                  <Ionicons name="person-outline" size={16} color={glassTokens.inkMuted} />
                  <Text style={styles.metaText}>Это ваше задание</Text>
                </View>
              )}
              {selectedTask.status === 'review' && (
                <View style={styles.metaRow}>
                  <Ionicons name="hourglass-outline" size={16} color={glassTokens.inkMuted} />
                  <Text style={styles.metaText}>
                    {selectedTask.authorId === uid ? 'Видео загружено, ждёт вашей проверки' : 'Видео на проверке у заказчика'}
                  </Text>
                </View>
              )}
              {selectedTask.authorId === uid ? (
                <>
                  {selectedTask.status === 'active' && (
                    <Button
                      title="Отменить задание"
                      variant="danger"
                      onPress={() => handleCancelTask(selectedTask)}
                      loading={busy}
                      style={{ marginTop: 16 }}
                    />
                  )}
                  {(selectedTask.status === 'review' || selectedTask.status === 'completed') && (
                    <Button
                      title={selectedTask.status === 'review' ? 'Проверить видео' : 'Посмотреть видео'}
                      onPress={() => {
                        const id = selectedTask.id;
                        infoSheetRef.current?.close();
                        router.push({ pathname: '/review', params: { taskId: id } });
                      }}
                      style={{ marginTop: 16 }}
                    />
                  )}
                </>
              ) : selectedTask.executorId === uid &&
                (selectedTask.status === 'review' || selectedTask.status === 'completed') ? (
                <Button
                  title="Моё видео"
                  variant="ghost"
                  onPress={() => {
                    const id = selectedTask.id;
                    infoSheetRef.current?.close();
                    router.push({ pathname: '/review', params: { taskId: id } });
                  }}
                  style={{ marginTop: 16 }}
                />
              ) : selectedTask.status === 'active' ? (
                <Button
                  title="Взять задание"
                  onPress={() => handleTakeTask(selectedTask)}
                  loading={busy}
                  style={{ marginTop: 16 }}
                />
              ) : selectedTask.status === 'in_progress' && selectedTask.executorId === uid ? (
                <>
                  <Button
                    title="Снять видео"
                    onPress={() => handleContinueTask(selectedTask)}
                    loading={busy}
                    style={{ marginTop: 16 }}
                  />
                  <Button
                    title="Отказаться"
                    variant="ghost"
                    onPress={() => handleAbandonTask(selectedTask)}
                    disabled={busy}
                    style={{ marginTop: 8 }}
                  />
                </>
              ) : null}
            </>
          )}
        </BottomSheetView>
      </BottomSheet>

      {/* Шторка: создание задания */}
      <BottomSheet
        ref={createSheetRef}
        index={-1}
        snapPoints={['85%']}
        enableDynamicSizing={false}
        enablePanDownToClose
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        onClose={() => setDraftPoint(null)}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.sheetHandle}
      >
        <BottomSheetScrollView
          contentContainerStyle={[styles.sheetContent, { paddingBottom: sheetBottomPadding }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.sheetTitle}>Новое задание</Text>
          <Text style={styles.sheetSubtitle}>Исполнитель снимет видео в выбранной точке</Text>

          <Input
            as={BottomSheetTextInput}
            label="Название"
            placeholder="Например: снять вход в кофейню"
            value={title}
            onChangeText={setTitle}
            error={errors.title}
            maxLength={60}
          />
          <Input
            as={BottomSheetTextInput}
            label="Что нужно снять"
            placeholder="Опишите подробнее, что должно быть в кадре"
            value={description}
            onChangeText={setDescription}
            error={errors.description}
            multiline
            maxLength={300}
          />
          <Input
            as={BottomSheetTextInput}
            label="Вознаграждение, монет"
            placeholder={`От ${MIN_PRICE}`}
            value={price}
            onChangeText={(v) => setPrice(v.replace(/[^0-9]/g, ''))}
            error={errors.price}
            keyboardType="number-pad"
            maxLength={6}
          />

          <Text style={styles.fieldLabel}>Радиус съёмки</Text>
          <View style={styles.radiusRow}>
            {RADIUS_OPTIONS.map((r) => {
              const active = taskRadius === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => setTaskRadius(r)}
                  style={[styles.radiusChip, active && styles.radiusChipActive]}
                >
                  <Text style={[styles.radiusText, active && styles.radiusTextActive]}>{r} м</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Баланс</Text>
              <Text style={styles.summaryValue}>{formatCoins(balance)} монет</Text>
            </View>
            <View style={[styles.summaryRow, styles.summaryBorder]}>
              <Text style={styles.summaryLabel}>После создания</Text>
              <Text
                style={[
                  styles.summaryValue,
                  { fontWeight: '700', color: balance - priceNum < 0 ? glassTokens.danger : glassTokens.ink },
                ]}
              >
                {formatCoins(balance - priceNum)} монет
              </Text>
            </View>
          </View>

          <Button title="Создать задание" onPress={handleCreate} loading={busy} style={{ marginTop: 16 }} />
          <Button
            title="Отмена"
            variant="ghost"
            onPress={() => {
              createSheetRef.current?.close();
              resetForm();
            }}
            style={{ marginTop: 6 }}
          />
        </BottomSheetScrollView>
      </BottomSheet>

      {/* Шторка: превью свободного видео */}
      <BottomSheet
        ref={videoSheetRef}
        index={-1}
        enablePanDownToClose
        onClose={() => setSelectedVideoId(null)}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.sheetHandle}
      >
        <BottomSheetView style={[styles.sheetContent, { paddingBottom: sheetBottomPadding }]}>
          {selectedVideo && (
            <>
              <Pressable
                style={styles.thumbWrap}
                onPress={() => {
                  const id = selectedVideo.id;
                  videoSheetRef.current?.close();
                  router.push({ pathname: '/video', params: { videoId: id } });
                }}
              >
                <Image source={{ uri: selectedVideo.thumbnailUrl }} style={styles.videoThumb} contentFit="cover" />
                <View style={styles.playOverlay}>
                  <Ionicons name="play" size={24} color="#fff" style={{ marginLeft: 3 }} />
                </View>
              </Pressable>

              <View style={styles.videoHeader}>
                <StatusPill text="Свободное видео" tone="info" compact={compact} />
                <Text style={styles.videoDuration}>{selectedVideo.duration} сек</Text>
              </View>

              {!!selectedVideo.caption && (
                <Text style={styles.videoCaption} numberOfLines={2}>
                  {selectedVideo.caption}
                </Text>
              )}

              <View style={styles.videoMeta}>
                <View style={styles.metaInline}>
                  <Ionicons name="person-outline" size={14} color={glassTokens.inkMuted} />
                  <Text style={styles.metaInlineText}>{selectedVideo.authorName}</Text>
                </View>
                {location && (
                  <View style={styles.metaInline}>
                    <Ionicons name="location-outline" size={14} color={glassTokens.inkMuted} />
                    <Text style={styles.metaInlineText}>{formatDistance(distanceTo(selectedVideo))}</Text>
                  </View>
                )}
                <View style={styles.metaInline}>
                  <Ionicons name="time-outline" size={14} color={glassTokens.inkMuted} />
                  <Text style={styles.metaInlineText}>{formatDate(selectedVideo.createdAt)}</Text>
                </View>
              </View>

              <Button
                title="Смотреть видео"
                icon="play"
                onPress={() => {
                  const id = selectedVideo.id;
                  videoSheetRef.current?.close();
                  router.push({ pathname: '/video', params: { videoId: id } });
                }}
                style={{ marginTop: 16 }}
              />
            </>
          )}
        </BottomSheetView>
      </BottomSheet>

      {/* Шторка: меню добавления (+) */}
      <BottomSheet
        ref={addMenuSheetRef}
        index={-1}
        enablePanDownToClose
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.sheetHandle}
      >
        <BottomSheetView style={[styles.sheetContent, { paddingBottom: sheetBottomPadding }]}>
          <Text style={[styles.sheetTitle, { marginBottom: 14 }]}>Добавить на карту</Text>

          <Pressable
            style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
            onPress={() => {
              addMenuSheetRef.current?.close();
              router.push({ pathname: '/record', params: { mode: 'free' } });
            }}
          >
            <View style={[styles.menuIcon, { backgroundColor: glassTokens.infoSoft }]}>
              <Ionicons name="videocam" size={20} color={glassTokens.info} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.menuTitle}>Опубликовать видео</Text>
              <Text style={styles.menuDesc}>Снять в текущем месте (15–60 сек)</Text>
            </View>
            <View style={styles.menuArrow}>
              <Ionicons name="chevron-forward" size={14} color="#fff" />
            </View>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.menuRow, { marginTop: 10 }, pressed && styles.menuRowPressed]}
            onPress={() => {
              addMenuSheetRef.current?.close();
              setPickingPoint(true);
            }}
          >
            <View style={[styles.menuIcon, { backgroundColor: glassTokens.accentSoft }]}>
              <Ionicons name="add-circle" size={20} color={glassTokens.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.menuTitle}>Создать задание</Text>
              <Text style={styles.menuDesc}>Заказать видео в точке на карте за монеты</Text>
            </View>
            <View style={styles.menuArrow}>
              <Ionicons name="chevron-forward" size={14} color="#fff" />
            </View>
          </Pressable>
        </BottomSheetView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loaderCard: { paddingHorizontal: 28, paddingVertical: 24, alignItems: 'center', gap: 12 },
  loaderText: { fontSize: 14, color: glassTokens.inkSecondary },

  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  topBarCompact: { paddingHorizontal: 14 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topRightCompact: { gap: 6 },

  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.72)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.44)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.90)', inset: true },
      { offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(17, 19, 21, 0.12)' },
    ],
  },
  glassPillCompact: { paddingHorizontal: 11, paddingVertical: 7.5 },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: glassTokens.accent },
  pillText: { fontSize: 13, fontWeight: '600', color: glassTokens.ink },
  pillTextCompact: { fontSize: 12 },

  balancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(17, 19, 23, 0.84)', positions: ['0%'] },
          { color: 'rgba(30, 34, 40, 0.72)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(15, 17, 20, 0.24)' }],
  },
  balancePillCompact: { paddingHorizontal: 11, paddingVertical: 7.5 },
  balanceText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  balanceTextCompact: { fontSize: 12.5 },

  hint: {
    position: 'absolute',
    left: 14,
    backgroundColor: 'rgba(17, 19, 23, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(15, 17, 20, 0.22)' }],
  },
  pickingBanner: {
    position: 'absolute',
    left: 14,
    backgroundColor: 'rgba(17, 19, 23, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(15, 17, 20, 0.24)' }],
  },
  pickingCancel: { color: glassTokens.accentBright, fontSize: 12.5, fontWeight: '700' },
  hintText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '500' },

  fabGroup: {
    position: 'absolute',
    right: 16,
    alignItems: 'center',
    gap: 10,
  },
  fabGlass: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.74)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.44)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.90)', inset: true },
      { offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(17, 19, 21, 0.14)' },
    ],
  },
  fabGlassCompact: { width: 42, height: 42, borderRadius: 21 },
  fabDark: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: glassTokens.ink,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: [{ offsetX: 0, offsetY: 10, blurRadius: 24, color: 'rgba(15, 17, 20, 0.30)' }],
  },
  fabDarkCompact: { width: 46, height: 46, borderRadius: 23 },
  fabPressed: { transform: [{ scale: 0.94 }], opacity: 0.88 },

  sheetBg: {
    backgroundColor: 'rgba(244, 241, 236, 0.90)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    boxShadow: [{ offsetX: 0, offsetY: -8, blurRadius: 32, color: 'rgba(15, 17, 20, 0.14)' }],
  },
  sheetHandle: { backgroundColor: 'rgba(17, 19, 21, 0.20)', width: 38, height: 4 },
  sheetContent: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  sheetTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: glassTokens.ink },
  sheetSubtitle: { fontSize: 13.5, color: glassTokens.inkSecondary, marginTop: 4, marginBottom: 16 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  metaText: { fontSize: 13.5, color: glassTokens.inkSecondary },

  thumbWrap: { borderRadius: 18, overflow: 'hidden', position: 'relative' },
  videoThumb: { width: '100%', height: 180, borderRadius: 18, backgroundColor: 'rgba(17, 19, 21, 0.08)' },
  playOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 52,
    height: 52,
    marginTop: -26,
    marginLeft: -26,
    borderRadius: 26,
    backgroundColor: 'rgba(17, 19, 23, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  videoDuration: { fontSize: 12, fontWeight: '600', color: glassTokens.inkSecondary },
  videoCaption: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2, color: glassTokens.ink, marginTop: 8 },
  videoMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  metaInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaInlineText: { fontSize: 12, color: glassTokens.inkMuted },

  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.54)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    padding: 14,
    borderRadius: 20,
  },
  menuRowPressed: { transform: [{ scale: 0.985 }], opacity: 0.88 },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 15.5, fontWeight: '600', color: glassTokens.ink },
  menuDesc: { fontSize: 12.5, color: glassTokens.inkSecondary },
  menuArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: glassTokens.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },

  fieldLabel: { fontSize: 11.5, fontWeight: '600', color: glassTokens.inkSecondary, marginBottom: 8 },
  radiusRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  radiusChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.50)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.76)',
    alignItems: 'center',
  },
  radiusChipActive: { backgroundColor: glassTokens.ink, borderColor: glassTokens.ink },
  radiusText: { fontSize: 13, fontWeight: '600', color: glassTokens.inkSecondary },
  radiusTextActive: { color: '#FFFFFF' },

  summaryBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.75)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  summaryBorder: { borderTopWidth: 1, borderTopColor: glassTokens.hairline },
  summaryLabel: { fontSize: 13, color: glassTokens.inkSecondary },
  summaryValue: { fontSize: 13.5, fontWeight: '600', color: glassTokens.ink, fontVariant: ['tabular-nums'] },
});
