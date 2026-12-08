import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import '@/db/client';
import { NotificationBridge } from '@/notifications/NotificationBridge';
import { SyncBridge } from '@/sync/SyncBridge';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <NotificationBridge />
      <SyncBridge />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="bienvenida" options={{ headerShown: false }} />
        <Stack.Screen
          name="tarea/nueva"
          options={{ title: 'Nueva tarea', presentation: 'modal' }}
        />
        <Stack.Screen
          name="tarea/[id]"
          options={{ title: 'Editar tarea', presentation: 'modal' }}
        />
        <Stack.Screen
          name="habitacion/nueva"
          options={{ title: 'Nueva habitación', presentation: 'modal' }}
        />
        <Stack.Screen name="habitacion/[id]" options={{ title: 'Habitación' }} />
        <Stack.Screen
          name="temporizador"
          options={{ title: 'Temporizador', presentation: 'modal' }}
        />
        <Stack.Screen
          name="rutina/nueva"
          options={{ title: 'Nueva rutina', presentation: 'modal' }}
        />
        <Stack.Screen
          name="rutina/[id]"
          options={{ title: 'Editar rutina', presentation: 'modal' }}
        />
        <Stack.Screen name="rutina/recorrer" options={{ title: 'Rutina' }} />
        <Stack.Screen name="planificar" options={{ title: 'Planificar', presentation: 'modal' }} />
        <Stack.Screen name="estadisticas" options={{ title: 'Estadísticas' }} />
        <Stack.Screen name="unirse" options={{ title: 'Unirme a un hogar' }} />
        <Stack.Screen
          name="invitar"
          options={{ title: 'Invitar a alguien', presentation: 'modal' }}
        />
      </Stack>
    </>
  );
}
