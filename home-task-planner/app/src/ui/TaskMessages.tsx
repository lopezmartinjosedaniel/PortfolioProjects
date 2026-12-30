import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAllMembers, useChat, useMe, useTaskMessages } from '@/db/hooks';
import { authorName } from '@/domain/chat';

import { colors, radius, spacing } from './theme';

/**
 * En la ficha de una tarea (0.104, CH2): los últimos mensajes del hogar sobre ella y el botón
 * para hablar de ella en el hilo. Solo si el hogar tiene los mensajes encendidos.
 */
export function TaskMessages({ taskId }: { taskId: string }) {
  const chat = useChat();
  const me = useMe();
  const people = useAllMembers();
  const list = useTaskMessages(taskId);
  if (!chat.visible) return null;
  const last = list.slice(-3);
  const open = () =>
    router.push({ pathname: '/peticiones', params: { tab: 'mensajes', task: taskId } });
  return (
    <View style={styles.box}>
      {last.length > 0 && (
        <Text style={styles.title} accessibilityRole="header">
          {list.length === 1
            ? '1 mensaje sobre esta tarea'
            : `${list.length} mensajes sobre esta tarea`}
        </Text>
      )}
      {last.map((m) => (
        <Text key={m.id} style={styles.line} numberOfLines={2}>
          <Text style={styles.who}>
            {m.memberId === me?.id ? 'Tú' : authorName(people.find((p) => p.id === m.memberId))}
            :{' '}
          </Text>
          {m.body}
        </Text>
      ))}
      <Pressable accessibilityRole="button" onPress={open} style={styles.button}>
        <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primaryDark} />
        <Text style={styles.buttonText}>Hablar de esta tarea en el hogar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontSize: 14, fontWeight: '700', color: colors.ink },
  line: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  who: { fontWeight: '700', color: colors.primaryDark },
  button: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  buttonText: { color: colors.primaryDark, fontWeight: '600', fontSize: 15 },
});
