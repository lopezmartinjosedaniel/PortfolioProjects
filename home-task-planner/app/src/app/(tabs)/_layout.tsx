import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { useHousehold } from '@/db/hooks';
import { useInbox } from '@/lib/useInbox';
import { centeredStyle, tabBarOnSide, tabUsesTwoPanes, useLayoutClass } from '@/ui/layout';
import { useReduceMotion } from '@/ui/motion';
import { colors } from '@/ui/theme';
import { TourHost } from '@/ui/TourHost';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Icono relleno en la pestaña activa, dentro de una píldora (0.57, Material 3).
const tabs: { name: string; title: string; icon: IconName; active: IconName }[] = [
  { name: 'index', title: 'Hoy', icon: 'checkbox-outline', active: 'checkbox' },
  { name: 'calendario', title: 'Calendario', icon: 'calendar-outline', active: 'calendar' },
  { name: 'rutinas', title: 'Rutinas', icon: 'time-outline', active: 'time' },
  { name: 'habitaciones', title: 'Casa', icon: 'grid-outline', active: 'grid' },
  { name: 'hogar', title: 'Hogar', icon: 'home-outline', active: 'home' },
];

export default function TabsLayout() {
  const { household, loaded } = useHousehold();
  const { unseen } = useInbox();
  const still = useReduceMotion();
  // Pantallas anchas (0.91, PA1): Hoy, Casa y Calendario en dos paneles; el resto, centrado.
  const layout = useLayoutClass();
  if (!loaded) return null;
  if (!household) return <Redirect href="/bienvenida" />;

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          // Al cambiar de pestaña, el contenido entra un poco de lado (0.75).
          animation: still ? 'none' : 'shift',
          tabBarActiveTintColor: colors.primaryDark,
          tabBarInactiveTintColor: colors.textSecondary,
          // Tablet (0.110, PL2 A): la barra va al lado, como un riel.
          tabBarPosition: tabBarOnSide(layout) ? 'left' : 'bottom',
          tabBarVariant: tabBarOnSide(layout) ? 'material' : 'uikit',
          tabBarLabelPosition: tabBarOnSide(layout) ? 'below-icon' : undefined,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopWidth: 0,
            borderRightWidth: 0,
            elevation: 8,
          },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600', marginTop: 2 },
        }}
      >
        {tabs.map(({ name, title, icon, active }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              sceneStyle: tabUsesTwoPanes(layout, name) ? undefined : centeredStyle(layout),
              tabBarBadge: name === 'index' && unseen > 0 ? unseen : undefined,
              tabBarBadgeStyle: { backgroundColor: colors.primary, fontSize: 12 },
              tabBarIcon: ({ color, focused }) => (
                <View
                  style={{
                    width: 56,
                    height: 30,
                    borderRadius: 15,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: focused ? colors.primarySoft : 'transparent',
                  }}
                >
                  <Ionicons
                    name={focused ? active : icon}
                    color={typeof color === 'string' ? color : undefined}
                    size={22}
                  />
                </View>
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
