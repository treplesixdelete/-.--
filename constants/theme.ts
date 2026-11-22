/**
 * Дизайн-система приложения.
 * Светлая тема, оранжевый — только как акцент (главные кнопки, цены, активные элементы, маркеры).
 */
import { Platform } from 'react-native';

export const colors = {
  // Акцент
  primary: '#F47A35',
  primaryPressed: '#DE6624',
  primarySoft: '#FFF1E8', // фон для бейджей / подсветки

  // Фоны
  background: '#F5F6F8', // фон экранов
  surface: '#FFFFFF', // карточки, панели
  surfaceMuted: '#F0F1F4', // поля ввода, неактивные элементы

  // Текст
  text: '#1B1D21',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  textOnPrimary: '#FFFFFF',

  // Линии
  border: '#E6E8EC',

  // Статусы
  success: '#22A06B',
  successSoft: '#E6F6EF',
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  info: '#3B82F6',
  infoSoft: '#EAF2FF',
  neutralDark: '#2B2F36', // выполненные задания
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const, color: colors.text },
  h2: { fontSize: 22, fontWeight: '700' as const, color: colors.text },
  h3: { fontSize: 18, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 15, fontWeight: '400' as const, color: colors.text },
  bodySecondary: { fontSize: 14, fontWeight: '400' as const, color: colors.textSecondary },
  caption: { fontSize: 12, fontWeight: '400' as const, color: colors.textMuted },
  label: { fontSize: 13, fontWeight: '600' as const, color: colors.primary },
};

export const shadow = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  default: { elevation: 3 },
});

// ---- Ниже — совместимость со старыми шаблонными компонентами Expo (будут удалены) ----

export const Colors = {
  light: {
    text: colors.text,
    background: colors.surface,
    tint: colors.primary,
    icon: colors.textSecondary,
    tabIconDefault: colors.textMuted,
    tabIconSelected: colors.primary,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: '#fff',
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: '#fff',
  },
};

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
});
