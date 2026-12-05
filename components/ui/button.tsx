import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { glassTokens } from './glass';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: Props) {
  const isDisabled = disabled || loading;
  const textColor = textColors[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        pressed && !isDisabled && pressedStyles[variant],
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon && <Ionicons name={icon} size={17} color={textColor} />}
          <Text style={[styles.text, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const textColors: Record<ButtonVariant, string> = {
  primary: '#FFFFFF',
  accent: '#FFFFFF',
  secondary: glassTokens.ink,
  ghost: glassTokens.inkSecondary,
  danger: glassTokens.danger,
};

const variantStyles = StyleSheet.create({
  primary: {
    backgroundColor: glassTokens.ink,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(17, 19, 21, 0.22)' }],
  },
  accent: {
    backgroundColor: glassTokens.accent,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 20, color: 'rgba(244, 122, 53, 0.28)' }],
  },
  secondary: {
    borderColor: 'rgba(255, 255, 255, 0.78)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.58)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.28)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.90)', inset: true },
      { offsetX: 0, offsetY: 6, blurRadius: 16, color: 'rgba(17, 19, 21, 0.06)' },
    ],
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  danger: {
    backgroundColor: 'rgba(217, 56, 62, 0.13)',
    borderColor: 'rgba(217, 56, 62, 0.26)',
  },
});

const pressedStyles = StyleSheet.create({
  primary: { backgroundColor: '#242830', transform: [{ scale: 0.985 }] },
  accent: { backgroundColor: '#DE6624', transform: [{ scale: 0.985 }] },
  secondary: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  ghost: { backgroundColor: 'rgba(17, 19, 21, 0.06)', transform: [{ scale: 0.985 }] },
  danger: { backgroundColor: 'rgba(217, 56, 62, 0.20)', transform: [{ scale: 0.985 }] },
});

const styles = StyleSheet.create({
  base: {
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { fontSize: 14.5, fontWeight: '600' },
  disabled: { opacity: 0.5 },
});
