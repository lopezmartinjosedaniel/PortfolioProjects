import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import Analisis from '@/app/analisis';
import Ayuda from '@/app/ayuda';
import ComprobarAvisos from '@/app/comprobar-avisos';
import Copia from '@/app/copia';
import Fiestas from '@/app/fiestas';
import Gastos from '@/app/gastos';
import Privacidad from '@/app/privacidad';
import Reparto from '@/app/reparto';
import Tu from '@/app/tu';
import { useMascotOn } from '@/db/hooks';
import { isPaneRoute, PANE_TITLES, type PaneRoute } from '@/ui/paneRoutes';

import { EmptyState } from './components';
import { colors, fonts, heading, spacing } from './theme';

/** Con paneles, lo que cabe a la derecha se abre allí; si no, se navega como siempre. */
export function usePaneNav(enabled: boolean) {
  const [route, setRoute] = useState<PaneRoute | null>(null);
  const open = (to: string) => {
    if (enabled && isPaneRoute(to)) setRoute(to);
    else router.push(to as Href);
  };
  return { route: enabled ? route : null, open };
}

export function RoutePane({ route }: { route: PaneRoute | null }) {
  const mascot = useMascotOn();
  if (!route) {
    return (
      <ScrollView contentContainerStyle={styles.empty}>
        <EmptyState
          mascot={mascot ? 'happy' : null}
          title="Elige algo de la lista"
          body="Se abre aquí, al lado, sin perder de vista la lista."
        />
      </ScrollView>
    );
  }
  return (
    <View style={{ flex: 1 }} key={route}>
      <Text style={styles.title} accessibilityRole="header">
        {PANE_TITLES[route]}
      </Text>
      <View style={{ flex: 1 }}>
        <PaneScreen route={route} />
      </View>
    </View>
  );
}

function PaneScreen({ route }: { route: PaneRoute }) {
  switch (route) {
    case '/gastos':
      return <Gastos />;
    case '/reparto':
      return <Reparto />;
    case '/ayuda':
      return <Ayuda />;
    case '/tu':
      return <Tu />;
    case '/privacidad':
      return <Privacidad />;
    case '/copia':
      return <Copia />;
    case '/analisis':
      return <Analisis />;
    case '/comprobar-avisos':
      return <ComprobarAvisos />;
    case '/fiestas':
      return <Fiestas />;
  }
}

const styles = StyleSheet.create({
  empty: { padding: spacing.lg },
  title: {
    fontSize: heading(22),
    fontFamily: fonts.heading,
    color: colors.ink,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
});
