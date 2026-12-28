import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { db } from '@/db/client';
import { setGroupLink } from '@/db/personalRepo';
import {
  GROUP_APP_NAME,
  GROUP_LINK_MAX,
  HOW_TO_COPY,
  parseGroupLink,
  shareTemplates,
  type GroupApp,
  type GroupLink,
} from '@/domain/groupChat';
import { hapticDone } from '@/lib/haptics';
import { syncSoon } from '@/sync/manager';

import { BottomSheet } from './BottomSheet';
import { Button, Chip, FieldLabel } from './components';
import { alertSheet, confirmSheet } from './confirm';
import { colors, radius, spacing } from './theme';

/** Abre el grupo del hogar en su app; si no se puede (no está instalada), lo dice. */
export async function openGroup(link: GroupLink) {
  try {
    await Linking.openURL(link.url);
  } catch {
    alertSheet(
      `No se pudo abrir ${GROUP_APP_NAME[link.app]}`,
      `Comprueba que ${GROUP_APP_NAME[link.app]} está instalada en este móvil.`,
    );
  }
}

const APPS: GroupApp[] = ['whatsapp', 'telegram', 'signal'];

/**
 * Conectar, cambiar o quitar el grupo del hogar (0.79, CH5): lo hace cualquiera del hogar y se
 * sincroniza; solo lo ve el hogar.
 */
export function GroupLinkSheet({
  visible,
  onClose,
  current,
}: {
  visible: boolean;
  onClose: () => void;
  current: GroupLink | null;
}) {
  const [app, setApp] = useState<GroupApp>(current?.app ?? 'whatsapp');
  const [text, setText] = useState('');
  const found = parseGroupLink(text);
  const save = (link: string | null) => {
    setGroupLink(db, link, new Date());
    syncSoon(300);
    hapticDone();
    setText('');
    onClose();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: spacing.md }}>
        <Text style={styles.title} accessibilityRole="header">
          {current ? 'Grupo del hogar' : 'Conectar el grupo del hogar'}
        </Text>
        {current && (
          <View style={styles.current}>
            <Ionicons name="chatbubbles-outline" size={22} color={colors.primaryDark} />
            <Text style={[styles.body, { flex: 1 }]}>
              Conectado a un grupo de {GROUP_APP_NAME[current.app]}.
            </Text>
            <Button label="Abrir" variant="secondary" onPress={() => void openGroup(current)} />
          </View>
        )}
        <Text style={styles.body}>
          {current ? 'Para cambiarlo, pega' : 'Pega'} el enlace de invitación de vuestro grupo de
          WhatsApp, Telegram o Signal. Hogarín no lee ni guarda los mensajes.
        </Text>
        <View style={styles.chips}>
          {APPS.map((a) => (
            <Chip
              key={a}
              label={GROUP_APP_NAME[a]}
              selected={app === a}
              onPress={() => setApp(a)}
            />
          ))}
        </View>
        <Text style={styles.help}>{HOW_TO_COPY[app]}</Text>
        <View style={{ gap: spacing.sm }}>
          <FieldLabel>Enlace del grupo</FieldLabel>
          <TextInput
            accessibilityLabel="Enlace del grupo"
            value={text}
            onChangeText={setText}
            placeholder="Mantén pulsado y pega aquí"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={GROUP_LINK_MAX + 200}
            style={styles.input}
          />
          {text.trim() !== '' && (
            <Text
              style={[styles.help, { color: found ? colors.primaryDark : colors.danger }]}
              accessibilityLiveRegion="polite"
            >
              {found
                ? `✓ Grupo de ${GROUP_APP_NAME[found.app]}`
                : 'No parece un enlace de grupo de WhatsApp, Telegram o Signal.'}
            </Text>
          )}
        </View>
        <Text style={styles.help}>
          El enlace lo verá todo tu hogar en Hogarín. Quien tenga el enlace puede pedir entrar en el
          grupo: no lo compartas fuera del hogar.
        </Text>
        <Button label="Guardar" disabled={!found} onPress={() => found && save(found.url)} />
        {current && (
          <Button
            label="Quitar el enlace"
            variant="secondary"
            onPress={() =>
              confirmSheet({
                title: '¿Quitar el grupo del hogar?',
                message: 'Se quita para todo el hogar. El grupo sigue existiendo en su app.',
                confirm: 'Quitar',
                danger: true,
                onConfirm: () => save(null),
              })
            }
          />
        )}
      </View>
    </BottomSheet>
  );
}

/**
 * «Enviar al grupo…» desde una tarea (0.79, CH4): tres textos listos y el «Compartir» de
 * Android. Funciona aunque no haya grupo conectado: se elige la app y el chat.
 */
export function GroupShareSheet({
  title,
  link,
  onClose,
  text,
}: {
  title: string | null;
  link: GroupLink | null;
  onClose: () => void;
  /** Un texto ya decidido (p. ej. pedir la tarea anterior de una encadenada, 0.80). */
  text?: string;
}) {
  const [pick, setPick] = useState(0);
  const templates = text
    ? [{ key: 'ask' as const, label: 'Pedir', text }]
    : shareTemplates(title ?? '');
  const chosen = templates[pick] ?? templates[0];
  return (
    <BottomSheet visible={title !== null} onClose={onClose}>
      <View style={{ gap: spacing.md }}>
        <Text style={styles.title} accessibilityRole="header">
          Enviar al grupo
        </Text>
        <View style={[styles.chips, text ? { display: 'none' } : null]}>
          {templates.map((t, i) => (
            <Chip key={t.key} label={t.label} selected={pick === i} onPress={() => setPick(i)} />
          ))}
        </View>
        <View style={styles.preview}>
          <Text style={styles.body}>{chosen.text}</Text>
        </View>
        <Text style={styles.help}>
          Se abre «Compartir» de Android: elige{' '}
          {link ? `${GROUP_APP_NAME[link.app]} y el grupo` : 'la app y el chat'}. Puedes cambiar el
          texto antes de enviarlo.
        </Text>
        <Button
          label="Compartir…"
          onPress={() => {
            onClose();
            setPick(0);
            void Share.share({ message: chosen.text });
          }}
        />
      </View>
    </BottomSheet>
  );
}

/** Tarjeta de Hoy en un hogar compartido sin grupo conectado (CH2); se puede cerrar. */
export function GroupCard({ onConnect, onClose }: { onConnect: () => void; onClose: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Ionicons name="chatbubbles-outline" size={22} color={colors.primaryDark} />
        <Text style={[styles.cardTitle, { flex: 1 }]}>¿Tenéis un grupo del hogar?</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar la tarjeta del grupo del hogar"
          onPress={onClose}
          hitSlop={12}
          style={styles.close}
        >
          <Ionicons name="close" size={22} color={colors.inkMuted} />
        </Pressable>
      </View>
      <Text style={styles.body}>
        Conecta vuestro grupo de WhatsApp, Telegram o Signal para abrirlo desde aquí y enviar tareas
        con un toque. Hogarín no lee ni guarda los mensajes.
      </Text>
      <Button label="Conectar el grupo" onPress={onConnect} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, fontWeight: '800', color: colors.ink },
  body: { fontSize: 14, lineHeight: 20, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  preview: { backgroundColor: colors.track, borderRadius: radius.md, padding: spacing.md },
  card: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.primaryDark },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', margin: -10 },
});
