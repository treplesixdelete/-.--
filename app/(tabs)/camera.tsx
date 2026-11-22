// @ts-nocheck
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function CameraScreen() {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [isRecording, setIsRecording] = useState(false);
  const cameraRef = useRef(null);
  const { lat, lng } = useLocalSearchParams();

  // Запрос разрешений (камера + микрофон) по нажатию кнопки
  const requestPermissions = async () => {
    const cam = await requestCameraPermission();
    const mic = await requestMicPermission();
    if (!cam.granted || !mic.granted) {
      Alert.alert('Нет разрешения', 'Нужны доступы к камере и микрофону для записи видео');
    }
  };

  const startRecording = async () => {
    // Проверяем, что разрешения есть, прежде чем начать
    if (!cameraPermission?.granted || !micPermission?.granted) {
      Alert.alert('Ошибка', 'Сначала разрешите доступ к камере и микрофону');
      return;
    }

    if (!cameraRef.current) {
      Alert.alert('Ошибка', 'Камера не инициализирована');
      return;
    }

    setIsRecording(true);
    try {
      const video = await cameraRef.current.recordAsync({
        maxDuration: 60,
        quality: '720p',
      });
      if (video) {
        Alert.alert('Успех', 'Видео записано!');
        router.back();
      }
    } catch (error) {
      Alert.alert('Ошибка записи', error.message);
    } finally {
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (cameraRef.current) {
      cameraRef.current.stopRecording();
      setIsRecording(false);
    }
  };

  // Если разрешения ещё не получены — показываем кнопку
  if (!cameraPermission?.granted || !micPermission?.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>Нужны разрешения на камеру и микрофон</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermissions}>
          <Text style={styles.buttonText}>Разрешить</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        ref={cameraRef}
        mode="video"
        facing="back"
      >
        <View style={styles.overlay}>
          <Text style={styles.coordsText}>
            Съёмка в точке: {parseFloat(lat).toFixed(4)}, {parseFloat(lng).toFixed(4)}
          </Text>
          
          <TouchableOpacity
            style={styles.recordButton}
            onPressIn={startRecording}
            onPressOut={stopRecording}
          >
            <View style={[styles.recordButtonInner, isRecording && styles.recording]} />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Отмена</Text>
          </TouchableOpacity>
        </View>
      </CameraView>
    </View>
  );
}

// Стили остаются без изменений
const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 50,
  },
  coordsText: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    color: 'white',
    padding: 10,
    borderRadius: 10,
    marginBottom: 30,
    fontSize: 14,
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  recordButtonInner: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#ff3b30',
  },
  recording: {
    backgroundColor: '#ff0000',
    borderRadius: 10,
  },
  backButton: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
  },
  button: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 8,
    marginTop: 20,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  message: {
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
});