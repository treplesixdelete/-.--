import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { GlassBackdrop, GlassCard, GlassIconButton, glassTokens } from '../components/ui/glass';
import { Input } from '../components/ui/input';
import { auth } from '../firebase';
import { ensureUserProfile, START_BALANCE } from '../services/users';

/** Понятные сообщения вместо кодов Firebase */
function authErrorMessage(code: string) {
  switch (code) {
    case 'auth/invalid-email':
      return 'Некорректный email';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Неверный email или пароль';
    case 'auth/email-already-in-use':
      return 'Этот email уже зарегистрирован';
    case 'auth/weak-password':
      return 'Пароль должен быть не короче 6 символов';
    case 'auth/network-request-failed':
      return 'Нет соединения с интернетом';
    case 'auth/too-many-requests':
      return 'Слишком много попыток, попробуйте позже';
    default:
      return 'Что-то пошло не так, попробуйте ещё раз';
  }
}

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const compact = width < 520;

  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [isLogin, setIsLogin] = useState(mode !== 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Заполните email и пароль');
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
        await ensureUserProfile(user.uid, user.email ?? email.trim());
      } else {
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await ensureUserProfile(user.uid, user.email ?? email.trim(), name);
      }
      // Переход на карту произойдёт автоматически (Stack.Protected в _layout)
    } catch (e: any) {
      setError(authErrorMessage(e?.code));
      setLoading(false);
    }
  };

  const selectMode = (loginMode: boolean) => {
    if (isLogin === loginMode) return;
    setIsLogin(loginMode);
    setError('');
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <View style={styles.root}>
      <GlassBackdrop />

      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.inner}>
              <View style={styles.topRow}>
                <GlassIconButton icon="chevron-back" onPress={() => router.back()} compact={compact} />
              </View>

              <Text style={[styles.title, compact && styles.titleCompact]}>
                {isLogin ? 'С возвращением' : 'Регистрация'}
              </Text>
              <Text style={[styles.subtitle, compact && styles.subtitleCompact]}>
                {isLogin
                  ? 'Войдите, чтобы видеть задания рядом с вами'
                  : `Создайте аккаунт и получите ${START_BALANCE} монет на первые задания`}
              </Text>

              {/* Капсульный переключатель режима */}
              <View style={styles.tabsShell}>
                <Pressable
                  onPress={() => selectMode(true)}
                  style={[styles.tabItem, isLogin && styles.tabItemActive]}
                >
                  <Text style={[styles.tabText, isLogin && styles.tabTextActive]}>Вход</Text>
                </Pressable>
                <Pressable
                  onPress={() => selectMode(false)}
                  style={[styles.tabItem, !isLogin && styles.tabItemActive]}
                >
                  <Text style={[styles.tabText, !isLogin && styles.tabTextActive]}>Регистрация</Text>
                </Pressable>
              </View>

              {/* Стеклянная карточка формы */}
              <GlassCard tone="light" radius={26} style={[styles.formCard, compact && styles.formCardCompact]}>
                {!isLogin && (
                  <View style={styles.bonusPill}>
                    <View style={styles.bonusDot} />
                    <Text style={styles.bonusText}>+{START_BALANCE} монет на старте</Text>
                  </View>
                )}

                {!isLogin && (
                  <Input label="Имя" placeholder="Как к вам обращаться" value={name} onChangeText={setName} />
                )}
                <Input
                  label="Email"
                  placeholder="you@example.com"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                />
                <Input
                  label="Пароль"
                  placeholder="Минимум 6 символов"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                />

                {!!error && (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle" size={17} color={glassTokens.danger} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <Button
                  title={isLogin ? 'Войти' : 'Создать аккаунт'}
                  onPress={handleSubmit}
                  loading={loading}
                  style={{ marginTop: 4 }}
                />
              </GlassCard>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 18, paddingBottom: 24, paddingTop: 8 },
  inner: { flexGrow: 1, width: '100%', maxWidth: 440, alignSelf: 'center' },

  topRow: { marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.7, color: glassTokens.ink },
  titleCompact: { fontSize: 24 },
  subtitle: { fontSize: 14.5, lineHeight: 20, color: glassTokens.inkSecondary, marginTop: 6 },
  subtitleCompact: { fontSize: 13.5, lineHeight: 19 },

  tabsShell: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    marginTop: 22,
    marginBottom: 16,
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '160deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.42)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.18)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.80)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 18, color: 'rgba(17, 19, 21, 0.06)' },
    ],
  },
  tabItem: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabItemActive: {
    backgroundColor: glassTokens.ink,
    boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: 'rgba(17, 19, 21, 0.22)' }],
  },
  tabText: { fontSize: 13, fontWeight: '600', color: glassTokens.inkSecondary },
  tabTextActive: { color: '#FFFFFF' },

  formCard: { padding: 20 },
  formCardCompact: { padding: 16 },
  bonusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: glassTokens.accentSoft,
    marginBottom: 14,
  },
  bonusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: glassTokens.accent },
  bonusText: { fontSize: 12, fontWeight: '600', color: '#C95716' },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: glassTokens.dangerSoft,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 12,
  },
  errorText: { color: glassTokens.danger, fontSize: 13, flex: 1 },
});
