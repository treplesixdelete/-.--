import { Ionicons } from '@expo/vector-icons';
import BottomSheet, { BottomSheetScrollView, BottomSheetTextInput, BottomSheetView } from '@gorhom/bottom-sheet';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, LongPressEvent, MapPressEvent } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellButton } from '../../components/bell-button';
import { formatDistance, TaskCard } from '../../components/task-card';
import { MarkerVariant, TaskMarker } from '../../components/task-marker';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { colors, radius, shadow, spacing, typography } from '../../constants/theme';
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
      <View style={styles.loader}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={[typography.bodySecondary, { marginTop: spacing.md }]}>Определяем местоположение…</Text>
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
            strokeColor={colors.primary}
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
              strokeColor={colors.primary}
              fillColor="rgba(244,122,53,0.12)"
              strokeWidth={1.5}
            />
          </>
        )}
      </MapView>

      {/* Верхняя панель */}
      <SafeAreaView edges={['top']} style={styles.topBar} pointerEvents="box-none">
        <View style={styles.chip}>
          <Ionicons name="videocam-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.chipText}>Доступно: {nearbyCount}</Text>
        </View>
        <View style={styles.topRight}>
          <Pressable style={styles.chip} onPress={() => router.navigate('/(tabs)/profile')}>
            <Ionicons name="wallet-outline" size={16} color={colors.primary} />
            <Text style={[styles.chipText, { color: colors.text }]}>{balance}</Text>
          </Pressable>
          <BellButton variant="pill" />
        </View>
      </SafeAreaView>

      {/* Подсказка и правые кнопки */}
      {pickingPoint ? (
        <View style={styles.pickingBanner}>
          <Text style={[styles.hintText, { flex: 1 }]}>Нажмите на карту, чтобы выбрать точку</Text>
          <Pressable onPress={() => setPickingPoint(false)} hitSlop={8}>
            <Text style={styles.pickingCancel}>Отмена</Text>
          </Pressable>
        </View>
      ) : (
        !selectedTask &&
        !selectedVideo &&
        !draftPoint && (
          <View style={styles.hint} pointerEvents="none">
            <Text style={styles.hintText}>Удерживайте карту для задания или нажмите +</Text>
          </View>
        )
      )}

      <View style={styles.fabGroup} pointerEvents="box-none">
        <Pressable style={styles.fab} onPress={centerOnMe}>
          <Ionicons name="locate" size={22} color={colors.text} />
        </Pressable>
        <Pressable style={styles.fabPrimary} onPress={openAddMenu}>
          <Ionicons name="add" size={26} color="#fff" />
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
        <BottomSheetView style={styles.sheetContent}>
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
                <Ionicons name="radio-button-on-outline" size={16} color={colors.textMuted} />
                <Text style={typography.bodySecondary}>Снимать в радиусе {selectedTask.radius} м от точки</Text>
              </View>
              {selectedTask.authorId === uid && (
                <View style={styles.metaRow}>
                  <Ionicons name="person-outline" size={16} color={colors.textMuted} />
                  <Text style={typography.bodySecondary}>Это ваше задание</Text>
                </View>
              )}
              {selectedTask.status === 'review' && (
                <View style={styles.metaRow}>
                  <Ionicons name="hourglass-outline" size={16} color={colors.textMuted} />
                  <Text style={typography.bodySecondary}>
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
                      style={{ marginTop: spacing.lg }}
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
                      style={{ marginTop: spacing.lg }}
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
                  style={{ marginTop: spacing.lg }}
                />
              ) : selectedTask.status === 'active' ? (
                <Button
                  title="Взять задание"
                  onPress={() => handleTakeTask(selectedTask)}
                  loading={busy}
                  style={{ marginTop: spacing.lg }}
                />
              ) : selectedTask.status === 'in_progress' && selectedTask.executorId === uid ? (
                <>
                  <Button
                    title="Снять видео"
                    onPress={() => handleContinueTask(selectedTask)}
                    loading={busy}
                    style={{ marginTop: spacing.lg }}
                  />
                  <Button
                    title="Отказаться"
                    variant="ghost"
                    onPress={() => handleAbandonTask(selectedTask)}
                    disabled={busy}
                    style={{ marginTop: spacing.sm }}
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
        <BottomSheetScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
          <Text style={typography.h2}>Новое задание</Text>
          <Text style={[typography.bodySecondary, { marginTop: 4, marginBottom: spacing.xl }]}>
            Исполнитель снимет видео в выбранной точке
          </Text>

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
            {RADIUS_OPTIONS.map((r) => (
              <Pressable
                key={r}
                onPress={() => setTaskRadius(r)}
                style={[styles.radiusChip, taskRadius === r && styles.radiusChipActive]}
              >
                <Text style={[styles.radiusText, taskRadius === r && styles.radiusTextActive]}>{r} м</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.summary}>
            <Text style={typography.bodySecondary}>Баланс</Text>
            <Text style={typography.body}>{balance} монет</Text>
          </View>
          <View style={styles.summary}>
            <Text style={typography.bodySecondary}>После создания</Text>
            <Text style={[typography.body, { fontWeight: '600', color: balance - priceNum < 0 ? colors.danger : colors.text }]}>
              {balance - priceNum} монет
            </Text>
          </View>

          <Button title="Создать задание" onPress={handleCreate} loading={busy} style={{ marginTop: spacing.lg }} />
          <Button
            title="Отмена"
            variant="ghost"
            onPress={() => {
              createSheetRef.current?.close();
              resetForm();
            }}
            style={{ marginTop: spacing.sm }}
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
        <BottomSheetView style={styles.sheetContent}>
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
                  <Ionicons name="play" size={26} color="#fff" style={{ marginLeft: 3 }} />
                </View>
              </Pressable>

              <View style={[styles.summary, { marginTop: spacing.md, paddingVertical: 0 }]}>
                <Text style={styles.freeLabel}>Свободное видео</Text>
                <Text style={typography.caption}>{selectedVideo.duration} сек</Text>
              </View>

              {!!selectedVideo.caption && (
                <Text style={[typography.h3, { marginTop: spacing.xs }]} numberOfLines={2}>
                  {selectedVideo.caption}
                </Text>
              )}

              <View style={styles.videoMeta}>
                <View style={styles.metaInline}>
                  <Ionicons name="person-outline" size={14} color={colors.textMuted} />
                  <Text style={typography.caption}>{selectedVideo.authorName}</Text>
                </View>
                {location && (
                  <View style={styles.metaInline}>
                    <Ionicons name="location-outline" size={14} color={colors.textMuted} />
                    <Text style={typography.caption}>{formatDistance(distanceTo(selectedVideo))}</Text>
                  </View>
                )}
                <View style={styles.metaInline}>
                  <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                  <Text style={typography.caption}>{formatDate(selectedVideo.createdAt)}</Text>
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
                style={{ marginTop: spacing.lg }}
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
        <BottomSheetView style={styles.sheetContent}>
          <Text style={[typography.h2, { marginBottom: spacing.lg }]}>Добавить на карту</Text>

          <Pressable
            style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
            onPress={() => {
              addMenuSheetRef.current?.close();
              router.push({ pathname: '/record', params: { mode: 'free' } });
            }}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.infoSoft }]}>
              <Ionicons name="videocam" size={22} color={colors.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={typography.h3}>Опубликовать видео</Text>
              <Text style={typography.bodySecondary}>Снять в текущем месте (15–60 сек)</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.menuRow, { marginTop: spacing.md }, pressed && styles.menuRowPressed]}
            onPress={() => {
              addMenuSheetRef.current?.close();
              setPickingPoint(true);
            }}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="add-circle" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={typography.h3}>Создать задание</Text>
              <Text style={typography.bodySecondary}>Заказать видео в точке на карте за монеты</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </BottomSheetView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },

  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    ...shadow,
  },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },

  hint: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.lg,
    right: 84,
    backgroundColor: 'rgba(27,29,33,0.85)',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  pickingBanner: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.lg,
    right: 84,
    backgroundColor: colors.neutralDark,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    ...shadow,
  },
  pickingCancel: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  hintText: { color: '#fff', fontSize: 13 },
  fabGroup: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  fab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  fabPrimary: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },

  sheetBg: { backgroundColor: colors.surface, borderRadius: radius.xl },
  sheetHandle: { backgroundColor: colors.border, width: 40 },
  sheetContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },

  thumbWrap: { borderRadius: radius.md, overflow: 'hidden', position: 'relative' },
  videoThumb: { width: '100%', height: 180, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  playOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 52,
    height: 52,
    marginTop: -26,
    marginLeft: -26,
    borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeLabel: { fontSize: 13, fontWeight: '600', color: colors.info },
  videoMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  metaInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },

  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  menuRowPressed: { opacity: 0.8 },
  menuIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: spacing.sm },
  radiusRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xl },
  radiusChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  radiusChipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  radiusText: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  radiusTextActive: { color: colors.primary },
  summary: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
});
