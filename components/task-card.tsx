import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './ui/button';
import { formatCoins, GlassCard, glassTokens, StatusPill, StatusTone } from './ui/glass';

type Props = {
  title: string;
  description?: string;
  price: number;
  /** Расстояние до пользователя в метрах */
  distance?: number;
  /** Требуемая длительность видео, например «30–60 сек» */
  duration?: string;
  status?: { text: string; tone: StatusTone };
  actionTitle?: string;
  onAction?: () => void;
  actionLoading?: boolean;
  /** Без рамки и тени — для отображения внутри шторки */
  flat?: boolean;
};

export function formatDistance(m?: number) {
  if (m == null) return '';
  return m < 1000 ? `${Math.round(m)} м от вас` : `${(m / 1000).toFixed(1)} км от вас`;
}

/** Карточка задания в стеклянном стиле */
export function TaskCard({
  title,
  description,
  price,
  distance,
  duration = '30–60 сек',
  status,
  actionTitle,
  onAction,
  actionLoading,
  flat,
}: Props) {
  const renderWrapper = (children: ReactNode) =>
    flat ? <View>{children}</View> : <GlassCard style={styles.card}>{children}</GlassCard>;

  return renderWrapper(
    <>
      <View style={styles.header}>
        <View style={styles.labelRow}>
          <View style={styles.labelDot} />
          <Text style={styles.label}>ВИДЕОЗАДАНИЕ</Text>
        </View>
        <Text style={styles.price}>+{formatCoins(price)} монет</Text>
      </View>

      <Text style={styles.title}>{title}</Text>
      {!!description && (
        <Text style={styles.description} numberOfLines={3}>
          {description}
        </Text>
      )}

      <View style={styles.meta}>
        {distance != null && (
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={14} color={glassTokens.inkMuted} />
            <Text style={styles.metaText}>{formatDistance(distance)}</Text>
          </View>
        )}
        <View style={styles.metaItem}>
          <Ionicons name="time-outline" size={14} color={glassTokens.inkMuted} />
          <Text style={styles.metaText}>{duration}</Text>
        </View>
        {status && <StatusPill text={status.text} tone={status.tone} compact />}
      </View>

      {actionTitle && (
        <Button title={actionTitle} onPress={onAction} loading={actionLoading} style={styles.action} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  labelDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: glassTokens.accent },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.1, color: glassTokens.accent },
  price: { fontSize: 14.5, fontWeight: '700', color: glassTokens.ink, fontVariant: ['tabular-nums'] },
  title: { fontSize: 16.5, fontWeight: '700', letterSpacing: -0.3, color: glassTokens.ink, marginTop: 8 },
  description: { fontSize: 13.5, lineHeight: 19, color: glassTokens.inkSecondary, marginTop: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: glassTokens.inkMuted },
  action: { marginTop: 14 },
});
