import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { colors } from '../constants/theme';
import { AuthProvider, useAuth } from '../hooks/use-auth';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { user, initializing } = useAuth();

  useEffect(() => {
    if (!initializing) SplashScreen.hideAsync().catch(() => {});
  }, [initializing]);

  // Пока Firebase восстанавливает сессию — держим splash
  if (initializing) return null;

  const loggedIn = !!user;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      {/* Доступно только гостям */}
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
      </Stack.Protected>

      {/* Доступно только авторизованным */}
      <Stack.Protected guard={loggedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="record" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="review" />
        <Stack.Screen name="video" />
        <Stack.Screen name="notifications" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
