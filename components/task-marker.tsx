import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { colors } from '../constants/theme';

/**
 * active    — чужое активное задание (оранжевый, можно выполнить)
 * mine      — моё задание или взятое мной (белый с оранжевой обводкой)
 * completed — выполненное (тёмный с галочкой)
 * draft     — точка, где сейчас создаётся задание
 * video     — свободное видео на карте (синий с play)
 */
export type MarkerVariant = 'active' | 'mine' | 'completed' | 'draft' | 'video';

type Props = {
  coordinate: { latitude: number; longitude: number };
  variant: MarkerVariant;
  selected?: boolean;
  onPress?: () => void;
};

export function TaskMarker({ coordinate, variant, selected, onPress }: Props) {
  // На Android кастомный маркер нужно перерисовать один раз, потом отключить
  // tracksViewChanges — иначе карта тормозит.
  const trackKey = `${variant}-${selected ? 1 : 0}`;
  const [prevKey, setPrevKey] = useState(trackKey);
  const [track, setTrack] = useState(true);
  if (prevKey !== trackKey) {
    setPrevKey(trackKey);
    setTrack(true);
  }
  useEffect(() => {
    const t = setTimeout(() => setTrack(false), 400);
    return () => clearTimeout(t);
  }, [trackKey]);

  const v = variants[variant];

  return (
    <Marker
      coordinate={coordinate}
      onPress={onPress}
      tracksViewChanges={track}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 10 : 1}
    >
      <View style={[styles.outer, selected && styles.outerSelected]}>
        <View style={[styles.circle, { backgroundColor: v.bg, borderColor: v.border }, selected && styles.selected]}>
          <Ionicons
            name={v.icon}
            size={selected ? 20 : 16}
            color={v.iconColor}
            style={variant === 'video' ? { marginLeft: 2 } : undefined}
          />
        </View>
      </View>
    </Marker>
  );
}

const variants = {
  active: { bg: colors.primary, border: colors.surface, icon: 'videocam', iconColor: colors.textOnPrimary },
  mine: { bg: colors.surface, border: colors.primary, icon: 'videocam', iconColor: colors.primary },
  completed: { bg: colors.neutralDark, border: colors.surface, icon: 'checkmark', iconColor: colors.textOnPrimary },
  draft: { bg: colors.surface, border: colors.primary, icon: 'add', iconColor: colors.primary },
  video: { bg: colors.info, border: colors.surface, icon: 'play', iconColor: colors.textOnPrimary },
} as const;

const styles = StyleSheet.create({
  outer: { padding: 4 },
  outerSelected: { padding: 2 },
  circle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  selected: { width: 42, height: 42, borderRadius: 21 },
});
