import { StyleSheet, Text, View } from 'react-native';

import { isAdmin } from '@/db/admin';
import { db } from '@/db/client';
import { useChatDays, useLocalSetting } from '@/db/hooks';
import { setChatDays } from '@/db/messages';
import { setLocal } from '@/db/personalRepo';
import {
  CHAT_DAYS,
  CHAT_NOTICES_KEY,
  CHAT_TAB_KEY,
  DEFAULT_CHAT_DAYS,
  parseChatNotices,
  type ChatNotices,
} from '@/domain/chat';
import { syncSoon } from '@/sync/manager';

import { Card, Chip, FieldLabel } from './components';
import { Segmented } from './Segmented';
import { colors, spacing } from './theme';
import { Toggle } from './Toggle';

/**
 * Ajustes de los mensajes del hogar (0.104, CH0, CH5, CH6). Encenderlos y el plazo de borrado
 * son de quien administra; los avisos y ver la pestaña, de cada móvil.
 */
export function ChatSettings() {
  const days = useChatDays();
  const admin = isAdmin(db);
  const notices = parseChatNotices(useLocalSetting(CHAT_NOTICES_KEY));
  const tabShown = useLocalSetting(CHAT_TAB_KEY) !== 'hidden';
  const on = days !== null;
  const change = (value: (typeof CHAT_DAYS)[number] | null) => {
    setChatDays(db, value, new Date());
    syncSoon(300);
  };
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <FieldLabel>Mensajes del hogar</FieldLabel>
          <Text style={styles.help}>
            {on
              ? 'Un hilo para hablar de las tareas y del reparto sin daros el teléfono. Está en Peticiones y avisos.'
              : admin
                ? 'Apagado. Enciéndelo para tener un hilo del hogar sin daros el teléfono.'
                : 'Apagado. Lo enciende quien administra el hogar.'}
          </Text>
        </View>
        {admin && (
          <Toggle
            accessibilityLabel="Mensajes del hogar"
            value={on}
            onValueChange={(v) => change(v ? DEFAULT_CHAT_DAYS : null)}
          />
        )}
      </View>
      {on && admin && (
        <View style={{ gap: spacing.sm }}>
          <FieldLabel>Se borran solos a los</FieldLabel>
          <View style={styles.chips}>
            {CHAT_DAYS.map((d) => (
              <Chip
                key={d}
                label={d === 365 ? '1 año' : `${d} días`}
                selected={days === d}
                onPress={() => change(d)}
              />
            ))}
          </View>
        </View>
      )}
      {on && !admin && <Text style={styles.help}>Se borran solos a los {days} días.</Text>}
      {on && (
        <>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <FieldLabel>Ver el chat en este móvil</FieldLabel>
              <Text style={styles.help}>Solo en este móvil. Sin ella no te llegan avisos.</Text>
            </View>
            <Toggle
              accessibilityLabel="Ver el chat en este móvil"
              value={tabShown}
              onValueChange={(v) => setLocal(db, CHAT_TAB_KEY, v ? null : 'hidden')}
            />
          </View>
          {tabShown && (
            <View style={{ gap: spacing.sm }}>
              <FieldLabel>Avisarme de los mensajes</FieldLabel>
              <Segmented<ChatNotices>
                label="Avisarme de los mensajes"
                value={notices}
                onChange={(v) => setLocal(db, CHAT_NOTICES_KEY, v === 'all' ? null : v)}
                options={[
                  { value: 'all', label: 'Todos' },
                  { value: 'mine', label: 'Solo lo mío' },
                  { value: 'off', label: 'No' },
                ]}
              />
              <Text style={styles.help}>
                {notices === 'mine'
                  ? 'Solo si te nombran o hablan de una tarea tuya.'
                  : 'Van en un solo aviso y nunca mientras duermes (tus horas en Tu rutina).'}
              </Text>
            </View>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
});
