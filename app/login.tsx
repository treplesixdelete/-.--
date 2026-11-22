import { Ionicons } from '@expo/vector-icons';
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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { colors, spacing, typography } from '../constants/theme';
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

  const switchMode = () => {
    setIsLogin(!isLogin);
    setError('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.back} onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>

          <Text style={styles.title}>{isLogin ? 'С возвращением' : 'Регистрация'}</Text>
          <Text style={styles.subtitle}>
            {isLogin
              ? 'Войдите, чтобы видеть задания рядом с вами'
              : `Создайте аккаунт и получите ${START_BALANCE} монет на первые задания`}
          </Text>

          <View style={styles.form}>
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
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Button
              title={isLogin ? 'Войти' : 'Создать аккаунт'}
              onPress={handleSubmit}
              loading={loading}
              style={{ marginTop: spacing.sm }}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={typography.bodySecondary}>{isLogin ? 'Нет аккаунта?' : 'Уже есть аккаунт?'}</Text>
            <Pressable onPress={switchMode} hitSlop={8}>
              <Text style={styles.switchLink}>{isLogin ? 'Зарегистрироваться' : 'Войти'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  back: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  title: typography.h1,
  subtitle: { ...typography.bodySecondary, marginTop: spacing.sm, lineHeight: 20 },
  form: { marginTop: spacing.xxl },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    padding: spacing.md,
    borderRadius: 10,
    marginBottom: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 14, flex: 1 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 'auto',
    paddingTop: spacing.xl,
  },
  switchLink: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
