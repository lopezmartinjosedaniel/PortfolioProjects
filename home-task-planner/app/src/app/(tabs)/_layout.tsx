import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { useHousehold } from '@/db/hooks';
import { useInbox } from '@/lib/useInbox';
import { colors } from '@/ui/theme';
import { TourHost } from '@/ui/TourHost';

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
  const { unseen } = useInbox();
  if (!loaded) return null;
  if (!household) return <Redirect href="/bienvenida" />;

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.divider },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        }}
      >
        {tabs.map(({ name, title, icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarBadge: name === 'index' && unseen > 0 ? unseen : undefined,
              tabBarBadgeStyle: { backgroundColor: colors.primary, fontSize: 12 },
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
      {/* El tutorial va por las pestañas (0.43). */}
      <TourHost />
    </>
  );
}
