// Se importa al principio de index.ts: registra desde el arranque, también en las tareas
// en segundo plano (widget y botones de las notificaciones).
import Constants from 'expo-constants';

import { db } from '@/db/client';

import { installLogging, log } from './log';

installLogging(db);
log.info('app', `Arranque de Hogarín ${Constants.expoConfig?.version ?? '?'}`);
