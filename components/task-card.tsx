import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../constants/theme';
import { Button } from './ui/button';
import { Badge, Card } from './ui/card';

type Props = {
  title: string;
  description?: string;
  price: number;
  /** Расстояние до пользователя в метрах */
  distance?: number;
  /** Требуемая длительность видео, например «30–60 сек» */
  duration?: string;
  status?: { text: string; tone: 'primary' | 'neutral' | 'success' | 'danger' | 'info' };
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

/** Карточка задания (по референсу: лейбл, цена, заголовок, описание, мета, кнопка) */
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
  const Wrapper = flat ? View : Card;
  return (
    <Wrapper>
      <View style={styles.header}>
        <Text style={typography.label}>Видеозадание</Text>
        <Text style={styles.price}>+{price} монет</Text>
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
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <Text style={typography.caption}>{formatDistance(distance)}</Text>
          </View>
        )}
        <View style={styles.metaItem}>
          <Ionicons name="time-outline" size={14} color={colors.textMuted} />
          <Text style={typography.caption}>{duration}</Text>
        </View>
        {status && <Badge text={status.text} tone={status.tone} />}
      </View>

      {actionTitle && (
        <Button title={actionTitle} onPress={onAction} loading={actionLoading} style={styles.action} />
      )}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  price: { fontSize: 15, fontWeight: '700', color: colors.text },
  title: { ...typography.h3, marginTop: spacing.sm },
  description: { ...typography.bodySecondary, marginTop: spacing.xs, lineHeight: 20 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  action: { marginTop: spacing.lg },
});
