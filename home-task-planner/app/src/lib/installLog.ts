// Se importa al principio de index.ts: registra desde el arranque, también en las tareas
// en segundo plano (widget y botones de las notificaciones).
import Constants from 'expo-constants';

import { db } from '@/db/client';

import { installLogging, log } from './log';
import { Platform } from 'react-native';

import { ensureUserId, recordUsage, syncConfigured } from '@/sync/supabase';
import { fontScale, look } from '@/ui/theme';

import { installUsage } from './usage';

installLogging(db);
installUsage(db, {
  appVersion: Constants.expoConfig?.version ?? '0.0.0',
  os: Platform.OS === 'android' && typeof Platform.Version === 'number' ? Platform.Version : null,
  theme: look,
  bigFont: fontScale > 1.15,
  send: syncConfigured
    ? async (events) => {
        await ensureUserId();
        return recordUsage(events);
      }
    : null,
});
log.info('app', `Arranque de Hogarín ${Constants.expoConfig?.version ?? '?'}`);
