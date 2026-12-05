import { useCallback, useState } from 'react';
import { Alert, Pressable, Share, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import {
  createShareLink,
  listShareLinks,
  revokeShareLink,
  type ShareLink,
} from '@checkcar/api-client';
import {
  SHARE_DURATIONS,
  SHARE_SECTION_LABEL,
  SHARE_SECTIONS,
  type ShareSection,
} from '@checkcar/domain';
import { Chips } from '@/cases';
import { friendlyError } from '@/inspection';
import { supabase, WEB_URL } from '@/supabase';
import { Button, Card, H1, Muted, Screen } from '@/ui';

const DUR_LABEL: Record<string, string> = { '1': '24 h', '7': '7 jours', '30': '30 jours' };

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [sections, setSections] = useState<ShareSection[]>(['vehicle', 'analysis']);
  const [days, setDays] = useState('7');
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (supabase && id)
      listShareLinks(supabase, id)
        .then(setLinks)
        .catch((e) => setError(friendlyError(e)));
  }, [id]);
  useFocusEffect(load);

  async function create() {
    if (!supabase || !id) return;
    setBusy(true);
    setError(null);
    try {
      const l = await createShareLink(supabase, id, sections, Number(days));
      load();
      await Share.share({
        message: `Rapport CheckCar (valable ${DUR_LABEL[days]}) : ${WEB_URL}/s/${l.token}`,
      });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  function revoke(l: ShareLink) {
    Alert.alert('Désactiver ce lien ?', 'Le destinataire ne pourra plus l’ouvrir.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Désactiver',
        style: 'destructive',
        onPress: () =>
          supabase && revokeShareLink(supabase, l.id).then(load, (e) => setError(friendlyError(e))),
      },
    ]);
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: 'Partager',
          headerShown: true,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
        }}
      />
      <H1>Partager le rapport</H1>
      <Muted style={{ fontSize: fontSize.sm }}>
        Lien privé, expirant et désactivable. Jamais partagés : vos notes, le lien de l’annonce, les
        fichiers, les noms et coordonnées.
      </Muted>
      <Text style={{ color: colors.text, fontWeight: '600' }}>Ce que le destinataire verra</Text>
      {SHARE_SECTIONS.map((s) => {
        const on = sections.includes(s);
        return (
          <Pressable
            key={s}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => setSections((all) => (on ? all.filter((x) => x !== s) : [...all, s]))}
            style={{
              minHeight: 52,
              justifyContent: 'center',
              paddingHorizontal: spacing[4],
              borderRadius: radius.md,
              borderWidth: 2,
              borderColor: on ? colors.action : colors.border,
            }}
          >
            <Text style={{ color: colors.text }}>
              {on ? '☑ ' : '☐ '}
              {SHARE_SECTION_LABEL[s]}
            </Text>
          </Pressable>
        );
      })}
      <Text style={{ color: colors.text, fontWeight: '600' }}>Validité</Text>
      <Chips
        value={days}
        options={SHARE_DURATIONS.map(String)}
        labels={DUR_LABEL}
        onChange={(v) => v && setDays(v)}
      />
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      <Button
        label="Créer et envoyer le lien"
        onPress={create}
        loading={busy}
        disabled={!sections.length}
      />
      {links.length > 0 && (
        <Card style={{ gap: spacing[3] }}>
          <Text style={{ color: colors.text, fontWeight: '600' }}>Liens créés</Text>
          {links.map((l) => {
            const active = !l.revoked_at && new Date(l.expires_at) > new Date();
            return (
              <View
                key={l.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[2],
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  paddingTop: spacing[2],
                }}
              >
                <Muted style={{ flex: 1, fontSize: fontSize.sm }}>
                  {active ? 'Actif' : l.revoked_at ? 'Désactivé' : 'Expiré'} · {l.sections.length}{' '}
                  section(s) · jusqu’au {new Date(l.expires_at).toLocaleDateString('fr-FR')} ·{' '}
                  {l.view_count} vue(s)
                </Muted>
                {active && (
                  <Button label="Désactiver" variant="tertiary" onPress={() => revoke(l)} />
                )}
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
