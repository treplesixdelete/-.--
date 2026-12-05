import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Tabs } from 'expo-router';
import { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { glassTokens } from '../../components/ui/glass';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const VISIBLE_TABS: Record<
  string,
  { label: string; icon: 'map-outline' | 'person-outline'; activeIcon: 'map' | 'person' }
> = {
  index: { label: 'Карта', icon: 'map-outline', activeIcon: 'map' },
  profile: { label: 'Профиль', icon: 'person-outline', activeIcon: 'person' },
};

function FloatingTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 10) + 6;

  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {state.routes.map((route, index) => {
          const meta = VISIBLE_TABS[route.name];
          if (!meta) return null;

          const focused = state.index === index;

          const onPress = () => {
            Haptics.selectionAsync().catch(() => {});
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={({ pressed }) => [
                styles.item,
                focused && styles.itemActive,
                !focused && pressed && styles.itemPressed,
              ]}
            >
              <Ionicons
                name={focused ? meta.activeIcon : meta.icon}
                size={17}
                color={focused ? '#FFFFFF' : glassTokens.inkSecondary}
              />
              <Text style={[styles.label, focused && styles.labelActive]}>{meta.label}</Text>
              {focused && <View style={styles.activeDot} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <FloatingTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Карта' }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль' }} />
      {/* Скрытые экраны (ЧС — не входит в MVP) */}
      <Tabs.Screen name="emergency" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.80)',
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: '145deg',
        colorStops: [
          { color: 'rgba(255, 255, 255, 0.72)', positions: ['0%'] },
          { color: 'rgba(255, 255, 255, 0.44)', positions: ['100%'] },
        ],
      },
    ],
    boxShadow: [
      { offsetX: 0, offsetY: 1, blurRadius: 0, color: 'rgba(255, 255, 255, 0.92)', inset: true },
      { offsetX: 0, offsetY: 12, blurRadius: 32, color: 'rgba(15, 17, 20, 0.16)' },
    ],
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
  },
  itemActive: {
    backgroundColor: glassTokens.ink,
    boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: 'rgba(17, 19, 21, 0.24)' }],
  },
  itemPressed: { opacity: 0.7 },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: glassTokens.inkSecondary,
  },
  labelActive: {
    color: '#FFFFFF',
  },
  activeDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    backgroundColor: glassTokens.accent,
  },
});
