import { Ionicons } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { colors, radius, spacing, typography } from '../../constants/theme';
import { auth } from '../../firebase';
import { useAuth } from '../../hooks/use-auth';

export default function ProfileScreen() {
  const { user, profile } = useAuth();

  const handleLogout = () => {
    Alert.alert('Выйти из аккаунта?', '', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Выйти',
        style: 'destructive',
        // После выхода _layout сам перекинет на стартовый экран
        onPress: () => signOut(auth).catch((e) => Alert.alert('Ошибка', e.message)),
      },
    ]);
  };

  const name = profile?.name ?? user?.email?.split('@')[0] ?? '';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={typography.h2}>{name}</Text>
            <Text style={typography.bodySecondary}>{user?.email}</Text>
          </View>
        </View>

        {/* Баланс */}
        <Card style={styles.balanceCard}>
          <Text style={typography.bodySecondary}>Баланс</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceValue}>{profile?.balance ?? '—'}</Text>
            <Text style={styles.balanceUnit}>монет</Text>
          </View>
        </Card>

        {/* Статистика — будет считаться из заданий на этапе 6 */}
        <View style={styles.stats}>
          <Stat icon="add-circle-outline" value={0} label="Создано" />
          <Stat icon="videocam-outline" value={0} label="Выполнено" />
          <Stat icon="time-outline" value={0} label="На проверке" />
        </View>

        <Button title="Выйти" variant="danger" icon="log-out-outline" onPress={handleLogout} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ icon, value, label }: { icon: any; value: number; label: string }) {
  return (
    <Card style={styles.stat}>
      <Ionicons name={icon} size={20} color={colors.textSecondary} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={typography.caption}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginBottom: spacing.sm },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 26, fontWeight: '700', color: colors.primary },
  balanceCard: { gap: spacing.xs },
  balanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  balanceValue: { fontSize: 36, fontWeight: '700', color: colors.text },
  balanceUnit: { ...typography.body, color: colors.textSecondary },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: spacing.lg },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.text },
});
