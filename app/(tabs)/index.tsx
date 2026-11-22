// @ts-nocheck
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { addDoc, collection, getDocs, query, where } from 'firebase/firestore';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { auth, db } from '../../firebase';
// Стиль карты из Google Maps Styling Wizard
const customDarkStyle = [
  {
    "elementType": "geometry",
    "stylers": [{ "color": "#242f3e" }]
  },
  {
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#746855" }]
  },
  {
    "elementType": "labels.text.stroke",
    "stylers": [{ "color": "#242f3e" }]
  },
  {
    "featureType": "administrative.locality",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#d59563" }]
  },
  {
    "featureType": "poi",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#d59563" }]
  },
  {
    "featureType": "poi.attraction",
    "stylers": [{ "visibility": "off" }]
  },
  {
    "featureType": "poi.business",
    "stylers": [{ "visibility": "off" }]
  },
  {
    "featureType": "poi.park",
    "elementType": "geometry",
    "stylers": [{ "color": "#263c3f" }]
  },
  {
    "featureType": "poi.park",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#6b9a76" }]
  },
  {
    "featureType": "road",
    "elementType": "geometry",
    "stylers": [{ "color": "#38414e" }]
  },
  {
    "featureType": "road",
    "elementType": "geometry.stroke",
    "stylers": [{ "color": "#212a37" }]
  },
  {
    "featureType": "road",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#9ca5b3" }]
  },
  {
    "featureType": "road.highway",
    "elementType": "geometry",
    "stylers": [{ "color": "#746855" }]
  },
  {
    "featureType": "road.highway",
    "elementType": "geometry.stroke",
    "stylers": [{ "color": "#1f2835" }]
  },
  {
    "featureType": "road.highway",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#f3d19c" }]
  },
  {
    "featureType": "transit",
    "elementType": "geometry",
    "stylers": [{ "color": "#2f3948" }]
  },
  {
    "featureType": "transit.station",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#d59563" }]
  },
  {
    "featureType": "water",
    "elementType": "geometry",
    "stylers": [{ "color": "#17263c" }]
  },
  {
    "featureType": "water",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#515c6d" }]
  },
  {
    "featureType": "water",
    "elementType": "labels.text.stroke",
    "stylers": [{ "color": "#17263c" }]
  }
];

export default function MapScreen() {
  const [location, setLocation] = useState(null);
  const [markers, setMarkers] = useState([]);
  const [selectedMarker, setSelectedMarker] = useState(null);
  
  // Bottom sheets refs
  const actionSheetRef = useRef(null);
  const createTaskSheetRef = useRef(null);
  const taskInfoSheetRef = useRef(null);
  
  // Состояния для создания задания
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskPrice, setTaskPrice] = useState('');
  const [taskRadius, setTaskRadius] = useState('50');
  
  // Состояние для просмотра задания
  const [currentTask, setCurrentTask] = useState(null);

  const loadTasks = async () => {
    try {
      const q = query(collection(db, 'tasks'), where('status', '==', 'active'));
      const querySnapshot = await getDocs(q);
      const tasksList = [];
      querySnapshot.forEach((doc) => {
        tasksList.push({ id: doc.id, ...doc.data() });
      });
      
      const taskMarkers = tasksList.map(task => ({
        id: task.id,
        latitude: task.latitude,
        longitude: task.longitude,
        title: task.title,
        description: task.description,
        price: task.price,
        radius: task.radius,
        authorId: task.authorId,
      }));
      setMarkers(taskMarkers);
    } catch (error) {
      console.log('Ошибка загрузки заданий:', error);
    }
  };

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Нет разрешения', 'Не можем показать ваше местоположение');
        return;
      }
      let currentLocation = await Location.getCurrentPositionAsync({});
      setLocation({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      });
    })();
  }, []);

  useEffect(() => {
    loadTasks();
  }, []);

  const handleLongPress = (event) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setSelectedMarker({ latitude, longitude });
    actionSheetRef.current?.expand();
  };

  const handleMarkerPress = (task) => {
    setCurrentTask(task);
    taskInfoSheetRef.current?.expand();
  };

  const handleTakeVideo = () => {
    actionSheetRef.current?.close();
    if (!selectedMarker) {
      Alert.alert('Ошибка', 'Не выбрана точка съёмки');
      return;
    }
    router.push({
      pathname: '/(tabs)/camera',
      params: {
        lat: selectedMarker.latitude.toString(),
        lng: selectedMarker.longitude.toString(),
      },
    });
  };

  const handleCreateTask = () => {
    actionSheetRef.current?.close();
    createTaskSheetRef.current?.expand();
  };

  const handleSaveTask = async () => {
    if (!taskTitle || !taskDescription || !taskPrice) {
      Alert.alert('Ошибка', 'Заполните все поля');
      return;
    }

    if (!auth.currentUser) {
      Alert.alert('Ошибка', 'Пользователь не авторизован');
      return;
    }

    try {
      await addDoc(collection(db, 'tasks'), {
        title: taskTitle,
        description: taskDescription,
        price: parseInt(taskPrice),
        radius: parseInt(taskRadius),
        latitude: selectedMarker.latitude,
        longitude: selectedMarker.longitude,
        authorId: auth.currentUser.uid,
        status: 'active',
        createdAt: new Date(),
      });
      
      Alert.alert('Успех', 'Задание создано!');
      createTaskSheetRef.current?.close();
      setTaskTitle('');
      setTaskDescription('');
      setTaskPrice('');
      setTaskRadius('50');
      setSelectedMarker(null);
      loadTasks();
    } catch (error) {
      Alert.alert('Ошибка', error.message);
    }
  };

  const handleExecuteTask = () => {
    if (!currentTask) return;
    taskInfoSheetRef.current?.close();
    router.push({
      pathname: '/(tabs)/camera',
      params: {
        lat: currentTask.latitude.toString(),
        lng: currentTask.longitude.toString(),
        taskId: currentTask.id,
      },
    });
  };

  if (!location) {
    return <View style={styles.container} />;
  }
// Стиль, скрывающий посторонние метки и названия

  return (
    <View style={styles.container}>
      <MapView
      showsPointsOfInterest={false}
        style={styles.map}
        customMapStyle={customDarkStyle}
        region={{
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
        showsUserLocation={true}
        showsMyLocationButton={true}
        onLongPress={handleLongPress}
      >
        {markers.map((marker) => (
          <Marker
            key={marker.id}
            coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
            pinColor="#FF6B00"
            onPress={() => handleMarkerPress(marker)}
          />
        ))}
      </MapView>

      {/* Bottom Sheet — выбор действия (Снять видео / Создать задание) */}
      <BottomSheet
        ref={actionSheetRef}
        index={-1}
        snapPoints={['28%']}
        enablePanDownToClose={true}
        backgroundStyle={styles.bottomSheetBackground}
        handleIndicatorStyle={styles.bottomSheetIndicator}
      >
        <BottomSheetView style={styles.bottomSheetContainer}>
          <Text style={styles.bottomSheetTitle}>Что хотите сделать?</Text>
          
          <View style={styles.bottomSheetButtons}>
            <TouchableOpacity style={styles.bottomSheetAction} onPress={handleTakeVideo}>
              <View style={[styles.bottomSheetIcon, styles.videoIcon]}>
                <Ionicons name="videocam" size={28} color="#fff" />
              </View>
              <View>
                <Text style={styles.bottomSheetActionText}>Снять видео</Text>
                <Text style={styles.bottomSheetActionDesc}>Выполнить задание или записать ЧС</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.bottomSheetAction} onPress={handleCreateTask}>
              <View style={[styles.bottomSheetIcon, styles.taskIcon]}>
                <MaterialIcons name="add-task" size={28} color="#fff" />
              </View>
              <View>
                <Text style={styles.bottomSheetActionText}>Создать задание</Text>
                <Text style={styles.bottomSheetActionDesc}>Разместить платное задание для других</Text>
              </View>
            </TouchableOpacity>
          </View>
        </BottomSheetView>
      </BottomSheet>

      {/* Bottom Sheet — создание задания */}
      <BottomSheet
        ref={createTaskSheetRef}
        index={-1}
        snapPoints={['75%']}
        enablePanDownToClose={true}
        backgroundStyle={styles.bottomSheetBackground}
        handleIndicatorStyle={styles.bottomSheetIndicator}
      >
        <BottomSheetView style={styles.bottomSheetContainer}>
          <Text style={styles.bottomSheetTitle}>Создание задания</Text>
          
          <TextInput
            style={styles.input}
            placeholder="Название задания"
            placeholderTextColor="#888"
            value={taskTitle}
            onChangeText={setTaskTitle}
          />
          
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Описание"
            placeholderTextColor="#888"
            value={taskDescription}
            onChangeText={setTaskDescription}
            multiline
            numberOfLines={3}
          />
          
          <TextInput
            style={styles.input}
            placeholder="Цена (монеты)"
            placeholderTextColor="#888"
            value={taskPrice}
            onChangeText={setTaskPrice}
            keyboardType="numeric"
          />
          
          <TextInput
            style={styles.input}
            placeholder="Радиус (метры)"
            placeholderTextColor="#888"
            value={taskRadius}
            onChangeText={setTaskRadius}
            keyboardType="numeric"
          />
          
          <TouchableOpacity style={styles.saveButton} onPress={handleSaveTask}>
            <Text style={styles.saveButtonText}>Сохранить задание</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.cancelSheetButton} onPress={() => createTaskSheetRef.current?.close()}>
            <Text style={styles.cancelSheetButtonText}>Отмена</Text>
          </TouchableOpacity>
        </BottomSheetView>
      </BottomSheet>

      {/* Bottom Sheet — просмотр задания */}
      <BottomSheet
        ref={taskInfoSheetRef}
        index={-1}
        snapPoints={['50%']}
        enablePanDownToClose={true}
        backgroundStyle={styles.bottomSheetBackground}
        handleIndicatorStyle={styles.bottomSheetIndicator}
      >
        <BottomSheetView style={styles.bottomSheetContainer}>
          <Text style={styles.taskTitle}>{currentTask?.title}</Text>
          <Text style={styles.taskDescription}>{currentTask?.description}</Text>
          
          <View style={styles.taskDetails}>
            <View style={styles.taskDetailRow}>
              <Ionicons name="cash" size={22} color="#FF6B00" />
              <Text style={styles.taskDetailText}>{currentTask?.price} монет</Text>
            </View>
            <View style={styles.taskDetailRow}>
              <Ionicons name="location" size={22} color="#FF6B00" />
              <Text style={styles.taskDetailText}>Радиус {currentTask?.radius} метров</Text>
            </View>
          </View>
          
          <TouchableOpacity style={styles.executeButton} onPress={handleExecuteTask}>
            <Text style={styles.executeButtonText}>Выполнить задание</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.cancelSheetButton} onPress={() => taskInfoSheetRef.current?.close()}>
            <Text style={styles.cancelSheetButtonText}>Закрыть</Text>
          </TouchableOpacity>
        </BottomSheetView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  
  // Bottom Sheet общие стили
  bottomSheetBackground: {
    backgroundColor: '#1a1a2a',
    borderRadius: 20,
  },
  bottomSheetIndicator: {
    backgroundColor: '#FF6B00',
    width: 40,
  },
  bottomSheetContainer: {
    padding: 20,
  },
  bottomSheetTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
    textAlign: 'center',
  },
  bottomSheetButtons: {
    gap: 15,
  },
  bottomSheetAction: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a3a',
    borderRadius: 15,
    padding: 15,
    gap: 15,
  },
  bottomSheetIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoIcon: { backgroundColor: '#FF6B00' },
  taskIcon: { backgroundColor: '#2196F3' },
  bottomSheetActionText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  bottomSheetActionDesc: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  
  // Стили для создания задания
  input: {
    backgroundColor: '#2a2a3a',
    borderWidth: 1,
    borderColor: '#3a3a4a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 15,
    fontSize: 16,
    color: '#fff',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: '#FF6B00',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  cancelSheetButton: {
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  cancelSheetButtonText: {
    color: '#888',
    fontSize: 16,
  },
  
  // Стили для просмотра задания
  taskTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FF6B00',
    marginBottom: 12,
    textAlign: 'center',
  },
  taskDescription: {
    fontSize: 16,
    color: '#ccc',
    lineHeight: 22,
    marginBottom: 20,
    textAlign: 'center',
  },
  taskDetails: {
    backgroundColor: '#2a2a3a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
  },
  taskDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  taskDetailText: {
    fontSize: 16,
    color: '#fff',
  },
  executeButton: {
    backgroundColor: '#FF6B00',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  executeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});