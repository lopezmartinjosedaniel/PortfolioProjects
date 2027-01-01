import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { BackupBridge } from '@/backup/BackupBridge';
import { db } from '@/db/client';
import { loadCalm } from '@/ui/calm';
import { NotificationBridge } from '@/notifications/NotificationBridge';
import { MessagesBridge } from '@/notifications/MessagesBridge';
import { RequestsBridge } from '@/notifications/RequestsBridge';
import { ThanksBridge } from '@/notifications/ThanksBridge';
import { CalendarBridge } from '@/calendar/CalendarBridge';
import { SyncBridge } from '@/sync/SyncBridge';
import { WidgetBridge } from '@/widget/WidgetBridge';
import { ThemeBridge } from '@/ui/ThemeBridge';
import { UpdateBridge } from '@/lib/UpdateBridge';
import { UsageBridge } from '@/lib/UsageBridge';
import { AchievementWatcher } from '@/ui/AchievementWatcher';
import { SheetHost } from '@/ui/confirm';
import { UndoHost } from '@/ui/undoToast';
import { TrophyToast } from '@/ui/TrophyToast';
import { Confetti } from '@/ui/Confetti';
import { CostumeBridge } from '@/ui/CostumeBridge';
import { centeredStyle, useLayoutClass } from '@/ui/layout';
import { OrientationBridge } from '@/ui/OrientationBridge';
import { colors, isDark } from '@/ui/theme';

// Modo calma (0.99, QE2): se lee una vez al abrir.
loadCalm(db);

const base = isDark ? DarkTheme : DefaultTheme;
const navTheme = {
  ...base,
  colors: {
    ...base.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.ink,
    border: colors.divider,
  },
};

export default function RootLayout() {
  // Pantallas anchas (0.91, PA1): lo que no son pestañas, en una columna centrada.
  const layout = useLayoutClass();
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ThemeBridge />
      <UsageBridge />
      <NotificationBridge />
      <RequestsBridge />
      <MessagesBridge />
      <ThanksBridge />
      <CalendarBridge />
      <SyncBridge />
      <BackupBridge />
      <WidgetBridge />
      <UpdateBridge />
      <OrientationBridge />
      <AchievementWatcher />
      <CostumeBridge />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
          contentStyle: [{ backgroundColor: colors.background }, centeredStyle(layout)],
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
        />
        <Stack.Screen name="bienvenida" options={{ headerShown: false }} />
        <Stack.Screen name="widget" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="ficha" options={{ title: 'Hogarín', presentation: 'modal' }} />
        <Stack.Screen
          name="tarea/nueva"
          options={{ title: 'Nueva tarea', presentation: 'modal' }}
        />
        <Stack.Screen name="tarea/[id]" options={{ title: 'Tarea' }} />
        <Stack.Screen
          name="tarea/editar"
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
        <Stack.Screen name="habitacion/urgente" options={{ title: 'Lo urgente' }} />
        <Stack.Screen name="planificar" options={{ title: 'Planificar', presentation: 'modal' }} />
        <Stack.Screen name="estadisticas" options={{ title: 'Estadísticas' }} />
        <Stack.Screen name="analisis" options={{ title: 'Análisis de uso' }} />
        <Stack.Screen name="tu-ano" options={{ headerShown: false, title: 'Tu año en casa' }} />
        <Stack.Screen
          name="ajustes"
          options={{
            title: 'Ajustes',
            // En dos paneles con la tablet en horizontal (0.110, PL2 A): a todo el ancho.
            contentStyle:
              layout === 'expanded' ? { backgroundColor: colors.background } : undefined,
          }}
        />
        <Stack.Screen name="ayuda" options={{ title: 'Pregúntale a Hogarín' }} />
        <Stack.Screen name="guias" options={{ title: 'Cómo se hace' }} />
        <Stack.Screen name="ideas" options={{ title: 'Ideas para tu casa' }} />
        <Stack.Screen name="duplicados" options={{ title: 'Tareas repetidas' }} />
        <Stack.Screen name="buscar" options={{ title: 'Buscar' }} />
        <Stack.Screen name="importar" options={{ title: 'Importar tareas' }} />
        <Stack.Screen name="ritmo" options={{ title: 'Bajar el ritmo' }} />
        <Stack.Screen name="aligerar" options={{ title: 'Pasar lo que sobra' }} />
        <Stack.Screen name="ordenar" options={{ title: 'Mi orden' }} />
        <Stack.Screen name="varias" options={{ title: 'Elegir varias' }} />
        <Stack.Screen name="eliminadas" options={{ title: 'Eliminadas hace poco' }} />
        <Stack.Screen name="licencias" options={{ title: 'Licencias de código abierto' }} />
        <Stack.Screen name="licencia" options={{ title: 'Licencia' }} />
        <Stack.Screen
          name="sugerencia"
          options={{ title: 'Enviar una sugerencia', presentation: 'modal' }}
        />
        <Stack.Screen name="logros" options={{ title: 'Logros del hogar' }} />
        <Stack.Screen name="historia" options={{ title: 'Vuestra historia' }} />
        <Stack.Screen name="armario" options={{ title: 'El armario de Hogarín' }} />
        <Stack.Screen name="pruebas" options={{ title: 'Modo de prueba' }} />
        <Stack.Screen name="diagnostico" options={{ title: 'Registro' }} />
        <Stack.Screen name="unirse" options={{ title: 'Unirme a un hogar' }} />
        <Stack.Screen
          name="invitar"
          options={{ title: 'Invitar a alguien', presentation: 'modal' }}
        />
        <Stack.Screen name="perfil" options={{ title: 'Tu rutina y preferencias' }} />
        <Stack.Screen name="sugerencias" options={{ title: 'Sugerencias' }} />
        <Stack.Screen name="tu" options={{ title: 'Lo tuyo' }} />
        <Stack.Screen name="dispositivo-nuevo" options={{ title: 'Añadir otro dispositivo' }} />
        <Stack.Screen name="progreso" options={{ title: 'Progreso' }} />
        <Stack.Screen name="a-fondo" options={{ title: 'Limpieza a fondo' }} />
        <Stack.Screen name="frecuencia" options={{ title: 'Otro ritmo' }} />
        <Stack.Screen name="como-repartimos" options={{ title: 'Cómo repartimos' }} />
        <Stack.Screen name="ya-lo-hice" options={{ title: 'Ya lo hice', presentation: 'modal' }} />
        <Stack.Screen name="reportar" options={{ title: 'Reportar un error' }} />
        <Stack.Screen name="fiestas" options={{ title: 'Disfraces en fiestas' }} />
        <Stack.Screen name="no-se-ve" options={{ title: 'Lo que no se ve' }} />
        <Stack.Screen name="mantenimiento" options={{ title: 'Mantenimiento' }} />
        <Stack.Screen name="aparato" options={{ title: 'Aparato' }} />
        <Stack.Screen name="ausencias" options={{ title: 'Ausencias y vacaciones' }} />
        <Stack.Screen name="recuperar" options={{ title: 'Recuperar mi hogar' }} />
        <Stack.Screen name="copia" options={{ title: 'Copia de seguridad' }} />
        <Stack.Screen name="privacidad" options={{ title: 'Privacidad y tus datos' }} />
        <Stack.Screen name="comprobar-avisos" options={{ title: 'Comprobar avisos' }} />
        <Stack.Screen name="exportar" options={{ title: 'Exportar mis datos' }} />
        <Stack.Screen name="peticiones" options={{ title: 'Peticiones y avisos' }} />
        <Stack.Screen name="chat" options={{ title: 'Chat' }} />
        <Stack.Screen name="resumen" options={{ title: 'Resumen semanal' }} />
        <Stack.Screen name="resumen-mes" options={{ title: 'Resumen del mes' }} />
        <Stack.Screen name="reparto" options={{ title: 'Reparto de la semana' }} />
        <Stack.Screen name="gastos" options={{ title: 'Gastos del hogar' }} />
        <Stack.Screen name="cuentas-conjuntas" options={{ title: 'Cuentas conjuntas' }} />
        <Stack.Screen name="persona-sin-movil" options={{ title: 'Persona sin móvil' }} />
        <Stack.Screen
          name="registro"
          options={{ title: 'Corregir el día', presentation: 'modal' }}
        />
      </Stack>
      {/* Encima de todo: aviso emergente de trofeo. */}
      <TrophyToast />
      <Confetti />
      {/* Hojas de confirmación y avisos (en lugar de Alert.alert). */}
      <SheetHost />
      <UndoHost />
    </ThemeProvider>
  );
}
