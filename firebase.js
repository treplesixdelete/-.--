// firebase.js — единая точка инициализации Firebase для всего приложения.
// Импортируйте { auth, db, storage } отсюда, НЕ вызывайте initializeApp в других файлах.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyDmE4EKQUxnAbR9g9WPJdWfNmYAClGOTaI',
  authDomain: 'videomapapp-72d02.firebaseapp.com',
  projectId: 'videomapapp-72d02',
  storageBucket: 'videomapapp-72d02.firebasestorage.app',
  messagingSenderId: '414951396575',
  appId: '1:414951396575:web:f61b7995b08bc32d78456a',
  measurementId: 'G-WHFKWN0L6G',
};

// При hot reload модуль может выполниться повторно — не создаём приложение дважды
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Auth с сохранением сессии: пользователь остаётся залогиненным после перезапуска
/** @type {import('firebase/auth').Auth} */
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  // Auth уже инициализирован (hot reload)
  auth = getAuth(app);
}

const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };
