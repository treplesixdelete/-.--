import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { colors, radius, shadow, spacing, typography } from '../constants/theme';

/** Иконки, «плавающие» вокруг центрального пина */
const floatingIcons = [
  { name: 'videocam', top: 10, left: 20 },
  { name: 'cash-outline', top: 0, right: 30 },
  { name: 'location-outline', bottom: 30, left: 0 },
  { name: 'checkmark', bottom: 10, right: 10 },
] as const;

export default function StartScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.illustration}>
          <View style={styles.ringOuter} />
          <View style={styles.ringInner} />
          <View style={styles.pin}>
            <Ionicons name="videocam" size={34} color={colors.textOnPrimary} />
          </View>
          {floatingIcons.map(({ name, ...position }, i) => (
            <View key={i} style={[styles.floating, position]}>
              <Ionicons name={name} size={20} color={colors.textSecondary} />
            </View>
          ))}
        </View>

        <Text style={styles.title}>Видео из любой точки на карте</Text>
        <Text style={styles.subtitle}>
          Создавайте видео-задания, выполняйте их рядом с собой и получайте вознаграждение.
        </Text>
      </View>

      <View style={styles.buttons}>
        <Button title="Создать аккаунт" onPress={() => router.push('/login?mode=register')} />
        <Button title="У меня уже есть аккаунт" variant="secondary" onPress={() => router.push('/login')} />
      </View>
    </SafeAreaView>
  );
}

const SIZE = 240;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  illustration: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxl,
  },
  ringOuter: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.primarySoft,
    opacity: 0.6,
  },
  ringInner: {
    position: 'absolute',
    width: SIZE * 0.62,
    height: SIZE * 0.62,
    borderRadius: SIZE,
    backgroundColor: colors.primarySoft,
  },
  pin: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  floating: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  title: { ...typography.h1, textAlign: 'center' },
  subtitle: {
    ...typography.bodySecondary,
    textAlign: 'center',
    marginTop: spacing.md,
    lineHeight: 21,
    maxWidth: 320,
  },
  buttons: { gap: spacing.md },
});
