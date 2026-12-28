import { Redirect } from 'expo-router';

import { db } from '@/db/client';
import { roomsQuery } from '@/db/queries';
import { viewsOn } from '@/db/timerCommands';
import { buildRoomViews } from '@/db/views';
import { toISODate } from '@/domain/dates';
import { neediestRoom } from '@/domain/urgentRun';

/**
 * Acceso directo «Lo urgente» del icono (0.63, `hogarin://urgente`): abre «Hacer lo urgente»
 * en la habitación que más lo necesita; si no queda nada urgente, Hoy. Lee la base al momento,
 * para no ir a Hoy mientras cargan las consultas vivas.
 */
export default function LoUrgente() {
  const today = toISODate(new Date());
  const room = neediestRoom(buildRoomViews(roomsQuery(db).all(), viewsOn(db, today)));
  if (!room) return <Redirect href="/" />;
  return <Redirect href={{ pathname: '/habitacion/urgente', params: { id: room.id } }} />;
}
