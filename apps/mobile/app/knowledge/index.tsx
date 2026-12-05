import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect } from 'expo-router';
import { colors, radius, spacing } from '@checkcar/design-tokens';
import { listKnowledge, type KnowledgeItem } from '@checkcar/api-client';
import { errorMessage, scopeLabel } from '@checkcar/domain';
import { useAuth } from '@/auth';
import { SeverityPill } from '@/knowledge';
import { supabase } from '@/supabase';
import { Button, Card, EmptyState, Muted, s } from '@/ui';

export default function KnowledgeList() {
  const { session } = useAuth();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<KnowledgeItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!supabase || !session) return;
      listKnowledge(supabase, { search, status: 'published' })
        .then((r) => {
          setItems(r);
          setError(null);
        })
        .catch((e) => setError(errorMessage(e)));
    }, [search, session]),
  );

  const header = (
    <Stack.Screen
      options={{
        headerShown: true,
        title: 'Nos conseils',
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerBackTitle: 'Retour',
      }}
    />
  );

  let empty;
  if (!session)
    empty = (
      <EmptyState
        icon="account-lock-outline"
        title="Connectez-vous"
        description="La base de connaissances est réservée aux membres."
        action={<Button label="Se connecter" onPress={() => router.push('/login')} />}
      />
    );
  else if (error)
    empty = <EmptyState icon="wifi-off" title="Chargement impossible" description={error} />;
  else if (!items) empty = <ActivityIndicator color={colors.primary} />;
  else
    empty = (
      <EmptyState
        icon="book-open-variant"
        title={search ? 'Aucune fiche' : 'En cours de constitution'}
        description="Chaque fiche est sourcée et relue avant publication. L’absence de fiche ne signifie pas qu’un véhicule est fiable."
      />
    );

  return (
    <View style={s.screen}>
      {header}
      <FlatList
        data={session && items ? items : []}
        keyExtractor={(k) => k.id}
        contentContainerStyle={{ padding: spacing[5], gap: spacing[3] }}
        ListHeaderComponent={
          <View style={{ gap: spacing[3], marginBottom: spacing[2] }}>
            <Muted>
              Points de vigilance documentés par modèle et motorisation, relus et sourcés.
            </Muted>
            {session && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[2],
                  height: 48,
                  borderRadius: radius.full,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  paddingHorizontal: spacing[4],
                }}
              >
                <Ionicons name="search" size={18} color={colors.textMuted} />
                <TextInput
                  value={q}
                  onChangeText={setQ}
                  onSubmitEditing={() => setSearch(q)}
                  returnKeyType="search"
                  placeholder="Courroie, boîte auto, injecteurs…"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Rechercher une fiche"
                  style={{ flex: 1, color: colors.text }}
                />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <Card
            label={item.title}
            onPress={() => router.push(`/knowledge/${item.id}`)}
            style={{ gap: spacing[2] }}
          >
            <SeverityPill s={item.severity} />
            <Text style={{ color: colors.text, fontWeight: '600' }}>{item.title}</Text>
            <Muted style={{ fontSize: 13 }}>
              {item.knowledge_item_scopes.slice(0, 2).map(scopeLabel).join(' ; ')}
            </Muted>
          </Card>
        )}
      />
    </View>
  );
}
