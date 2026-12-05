import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import {
  getTicket,
  replyTicket,
  setTicketStatus,
  type Ticket,
  type TicketMessage,
} from '@checkcar/api-client';
import { errorMessage, TICKET_STATUS_LABEL } from '@checkcar/domain';
import { Header } from '@/header';
import { supabase } from '@/supabase';
import { Button, Field, Muted, Screen, s } from '@/ui';

export default function TicketScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [t, setT] = useState<{ ticket: Ticket; messages: TicketMessage[] } | null | undefined>(
    undefined,
  );
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    if (supabase && id) getTicket(supabase, id).then(setT, (e) => setError(errorMessage(e)));
  }, [id]);
  useFocusEffect(load);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      setBody('');
      load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Header title="Demande" />
      <Screen>
        {t === undefined ? (
          <ActivityIndicator color={colors.primary} />
        ) : t === null ? (
          <Muted>Demande introuvable.</Muted>
        ) : (
          <>
            <Text style={s.h2}>{t.ticket.subject}</Text>
            <Muted>{TICKET_STATUS_LABEL[t.ticket.status]}</Muted>
            {t.messages.map((m) => (
              <View
                key={m.id}
                style={{
                  alignSelf: m.from_staff ? 'flex-start' : 'flex-end',
                  maxWidth: '88%',
                  padding: spacing[3],
                  borderRadius: radius.lg,
                  backgroundColor: m.from_staff ? colors.surface : colors.bgElevated,
                  gap: 4,
                }}
              >
                <Muted style={{ fontSize: fontSize.xs }}>
                  {m.from_staff ? 'Support CheckCar' : 'Vous'} ·{' '}
                  {new Date(m.created_at).toLocaleString('fr-FR')}
                </Muted>
                <Text style={{ color: colors.text }}>{m.body}</Text>
              </View>
            ))}
            {error ? <Muted style={{ color: colors.danger }}>{error}</Muted> : null}
            {t.ticket.status === 'closed' ? (
              <Muted>Ce ticket est fermé.</Muted>
            ) : (
              <>
                <Field
                  label="Votre réponse"
                  value={body}
                  onChangeText={setBody}
                  multiline
                  maxLength={5000}
                  style={[s.input, { minHeight: 100, textAlignVertical: 'top' }]}
                />
                <Button
                  label="Envoyer"
                  loading={busy}
                  disabled={!body.trim()}
                  onPress={() => supabase && act(() => replyTicket(supabase!, t.ticket.id, body))}
                />
                <Button
                  label="Fermer le ticket"
                  variant="secondary"
                  onPress={() =>
                    supabase && act(() => setTicketStatus(supabase!, t.ticket.id, 'closed'))
                  }
                />
              </>
            )}
          </>
        )}
      </Screen>
    </>
  );
}
