import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { colors } from '@checkcar/design-tokens';
import { getKnowledge, type KnowledgeItem } from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { KnowledgeContent, SeverityPill } from '@/knowledge';
import { supabase } from '@/supabase';
import { EmptyState, H1, Screen } from '@/ui';

export default function KnowledgeItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [k, setK] = useState<KnowledgeItem | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase || !id) return;
    getKnowledge(supabase, id)
      .then(setK)
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Fiche',
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerBackTitle: 'Retour',
        }}
      />
      {error ? (
        <EmptyState icon="wifi-off" title="Chargement impossible" description={error} />
      ) : k === undefined ? (
        <ActivityIndicator color={colors.primary} />
      ) : !k || k.status !== 'published' ? (
        <EmptyState icon="file-hidden" title="Fiche introuvable" />
      ) : (
        <>
          <SeverityPill s={k.severity} />
          <H1>{k.title}</H1>
          <KnowledgeContent k={k} />
        </>
      )}
    </Screen>
  );
}
