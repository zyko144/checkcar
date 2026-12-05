import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { createTicket, listTickets, type Ticket } from '@checkcar/api-client';
import { errorMessage, TICKET_CATEGORY_LABEL, TICKET_STATUS_LABEL } from '@checkcar/domain';
import { Header } from '@/header';
import { supabase } from '@/supabase';
import { Button, Card, Field, Muted, Screen, s } from '@/ui';

export default function Help() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [v, setV] = useState({ category: 'analysis', subject: '', body: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (supabase) listTickets(supabase).then(setTickets, (e) => setError(errorMessage(e)));
    }, []),
  );

  async function send() {
    if (!supabase || v.subject.trim().length < 3 || !v.body.trim())
      return setError('Indiquez un titre et un message.');
    setBusy(true);
    try {
      const id = await createTicket(supabase, v);
      router.push(`/support/${id}`);
      setV({ ...v, subject: '', body: '' });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Header title="Aide & contact" />
      <Screen>
        <Text style={s.h2}>Nouvelle demande</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
          {Object.entries(TICKET_CATEGORY_LABEL).map(([k, label]) => (
            <Pressable
              key={k}
              accessibilityRole="radio"
              accessibilityState={{ selected: v.category === k }}
              onPress={() => setV({ ...v, category: k })}
              style={{
                paddingHorizontal: spacing[3],
                paddingVertical: spacing[2],
                borderRadius: radius.full,
                borderWidth: 1,
                borderColor: v.category === k ? colors.primary : colors.border,
                backgroundColor: v.category === k ? colors.surface : 'transparent',
              }}
            >
              <Text style={{ color: colors.text, fontSize: fontSize.sm }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Field
          label="Titre"
          value={v.subject}
          onChangeText={(subject) => setV({ ...v, subject })}
          maxLength={140}
        />
        <Field
          label="Votre message"
          value={v.body}
          onChangeText={(body) => setV({ ...v, body })}
          multiline
          maxLength={5000}
          style={[s.input, { minHeight: 120, textAlignVertical: 'top' }]}
        />
        {error ? <Muted style={{ color: colors.danger }}>{error}</Muted> : null}
        <Button label="Envoyer" loading={busy} onPress={send} />

        <Text style={[s.h2, { marginTop: spacing[4] }]}>Mes demandes</Text>
        {tickets.length === 0 ? (
          <Muted>Aucune demande pour l’instant.</Muted>
        ) : (
          tickets.map((t) => (
            <Card key={t.id} label={t.subject} onPress={() => router.push(`/support/${t.id}`)}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>{t.subject}</Text>
              <Muted style={{ fontSize: fontSize.sm }}>
                {TICKET_STATUS_LABEL[t.status]} · {TICKET_CATEGORY_LABEL[t.category]} ·{' '}
                {new Date(t.updated_at).toLocaleDateString('fr-FR')}
              </Muted>
            </Card>
          ))
        )}
      </Screen>
    </>
  );
}
