import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { useHousehold } from '@/db/hooks';
import { colors } from '@/ui/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Hoy', icon: 'checkbox-outline' },
  { name: 'calendario', title: 'Calendario', icon: 'calendar-outline' },
  { name: 'rutinas', title: 'Rutinas', icon: 'time-outline' },
  { name: 'habitaciones', title: 'Habitaciones', icon: 'grid-outline' },
  { name: 'hogar', title: 'Hogar', icon: 'home-outline' },
];

export default function TabsLayout() {
  const { household, loaded } = useHousehold();
  if (!loaded) return null;
  if (!household) return <Redirect href="/bienvenida" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.divider },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name={icon}
                color={typeof color === 'string' ? color : undefined}
                size={size}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
