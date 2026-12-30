import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useChat, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { CHAT_SEEN_KEY } from '@/domain/chat';
import { useToday } from '@/lib/useToday';
import { clearMessagesNotice } from '@/notifications/messageNotices';
import { setThreadOpen } from '@/notifications/MessagesBridge';
import { MessagesThread } from '@/ui/MessagesThread';
import { colors, spacing } from '@/ui/theme';

/**
 * Chat del hogar (0.104.4): pantalla propia, con su cabecera, en lugar de una pestaña dentro de
 * Peticiones y avisos. Solo se entra con el bocadillo de la cabecera de Hoy (o tocando el aviso
 * de un mensaje nuevo).
 */
export default function ChatScreen() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const chat = useChat();
  const lastMessage = chat.list.at(-1)?.createdAt ?? '';
  useEffect(() => {
    if (!chat.on) return;
    setThreadOpen(true);
    clearMessagesNotice();
    setLocal(db, CHAT_SEEN_KEY, new Date().toISOString());
    return () => setThreadOpen(false);
  }, [chat.on, lastMessage]);

  return (
    <View style={styles.safe}>
      <Stack.Screen options={{ title: 'Chat' }} />
      {chat.on ? (
        <MessagesThread list={chat.list} views={views} days={chat.days ?? 90} />
      ) : (
        <Text style={styles.off}>
          El chat del hogar está apagado. Quien administra el hogar puede encenderlo en Ajustes ›
          Mensajes del hogar.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  off: { color: colors.textSecondary, padding: spacing.xl, textAlign: 'center', lineHeight: 21 },
});
