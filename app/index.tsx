import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui/button';
import { GlassBackdrop, glassTokens } from '../components/ui/glass';

/** Иконки, «плавающие» вокруг центрального пина */
const floatingIcons = [
  { name: 'videocam', top: 14, left: 26 },
  { name: 'wallet-outline', top: 8, right: 26 },
  { name: 'location-outline', bottom: 26, left: 12 },
  { name: 'checkmark', bottom: 14, right: 22 },
] as const;

export default function StartScreen() {
  const { width } = useWindowDimensions();
  const compact = width < 520;

  return (
    <View style={styles.root}>
      <GlassBackdrop />

      <SafeAreaView style={styles.safe}>
        <View style={styles.inner}>
          <View style={styles.hero}>
            <View style={styles.illustration}>
              <View style={styles.amberGlow} />
              <View style={styles.ringLg} />
              <View style={styles.ringMd} />
              <View style={styles.ringSm} />

              <View style={styles.pin}>
                <Ionicons name="videocam" size={30} color="#FFFFFF" />
              </View>

              {floatingIcons.map(({ name, ...position }, i) => (
                <View key={i} style={[styles.floating, position]}>
                  <Ionicons name={name} size={18} color={glassTokens.ink} />
                </View>
              ))}
            </View>

            <View style={styles.brandPill}>
              <View style={styles.brandDot} />
              <Text style={styles.brandText}>VIDEOMAP</Text>
            </View>

            <Text style={[styles.title, compact && styles.titleCompact]}>Видео из любой точки на карте</Text>
            <Text style={[styles.subtitle, compact && styles.subtitleCompact]}>
              Создавайте видео-задания, выполняйте их рядом с собой и получайте вознаграждение.
            </Text>
          </View>

          <View style={styles.buttons}>
            <Button title="Создать аккаунт" onPress={() => router.push('/login?mode=register')} />
            <Button title="У меня уже есть аккаунт" variant="secondary" onPress={() => router.push('/login')} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const SIZE = 228;

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 20, paddingBottom: 16 },
  inner: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center', justifyContent: 'space-between' },

  hero: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  illustration: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  amberGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    backgroundImage: [
      {
        type: 'radial-gradient',
        shape: 'circle',
        size: 'closest-side',
        position: { top: '50%', left: '50%' },
        colorStops: [
          { color: 'rgba(244, 122, 53, 0.34)', positions: ['0%'] },
          { color: 'rgba(244, 122, 53, 0.10)', positions: ['55%'] },
          { color: 'rgba(244, 122, 53, 0)', positions: ['100%'] },
        ],
      },
    ],
  },
  ringLg: {
    position: 'absolute',
    width: 228,
    height: 228,
    borderRadius: 114,
    borderWidth: 1,
    borderColor: 'rgba(17, 19, 21, 0.08)',
  },
  ringMd: {
    position: 'absolute',
    width: 172,
    height: 172,
    borderRadius: 86,
    borderWidth: 1,
    borderColor: 'rgba(244, 122, 53, 0.22)',
  },
  ringSm: {
    position: 'absolute',
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 1,
    borderColor: 'rgba(244, 122, 53, 0.36)',
  },
  pin: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#141618',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: [{ offsetX: 0, offsetY: 12, blurRadius: 28, color: 'rgba(17, 19, 21, 0.28)' }],
  },
  floating: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.80)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.72)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.38)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.90)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 16, color: 'rgba(17, 19, 21, 0.08)' },
    ],
  },

  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.74)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.56)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.28)', positions: ['100%'] },
        ],
      },
    ],
    marginBottom: 14,
  },
  brandDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: glassTokens.accent },
  brandText: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4, color: glassTokens.ink },

  title: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: glassTokens.ink,
    textAlign: 'center',
  },
  titleCompact: { fontSize: 25 },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: glassTokens.inkSecondary,
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 320,
  },
  subtitleCompact: { fontSize: 13.5, lineHeight: 19 },
  buttons: { gap: 10 },
});
