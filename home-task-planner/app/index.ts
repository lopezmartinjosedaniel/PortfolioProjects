// localStorage síncrono antes que nada: el tema (ui/theme.ts) se elige al cargar.
import 'expo-sqlite/localStorage/install';
// Registro de errores y eventos (lib/log.ts) antes que el resto.
import './src/lib/installLog';
// La tarea en segundo plano de las notificaciones debe definirse antes de arrancar la app.
import './src/notifications/backgroundTask';
// Y la que pone al día avisos, calendario y widget sin abrir la app (0.82).
import { ensureRefreshTask } from './src/background/task';
import 'expo-router/entry';

import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/widget/taskHandler';

// El widget de la pantalla de inicio se atiende sin abrir la app.
registerWidgetTaskHandler(widgetTaskHandler);
void ensureRefreshTask();
