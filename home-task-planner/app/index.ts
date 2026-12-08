// La tarea en segundo plano de las notificaciones debe definirse antes de arrancar la app.
import './src/notifications/backgroundTask';
import 'expo-router/entry';

import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/widget/taskHandler';

// El widget de la pantalla de inicio se atiende sin abrir la app.
registerWidgetTaskHandler(widgetTaskHandler);
