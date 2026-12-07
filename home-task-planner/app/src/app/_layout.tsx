import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import '@/db/client';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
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
      </Stack>
    </>
  );
}
