import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@checkcar/design-tokens';
import { useAuth } from '@/auth';
import { CaseRow, useCases } from '@/cases';
import { Button, EmptyState, H1, Muted, s } from '@/ui';

export function CaseListScreen({
  title,
  favoritesOnly,
}: {
  title: string;
  favoritesOnly?: boolean;
}) {
  const { session } = useAuth();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const { data, error, loading, reload } = useCases(
    { search, favoritesOnly, status: 'open' },
    !!session,
  );

  const header = (
    <View style={{ gap: spacing[4], marginBottom: spacing[4] }}>
      <H1>{title}</H1>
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
            placeholder="Marque, modèle, version…"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Rechercher un véhicule"
            style={{ flex: 1, color: colors.text }}
          />
        </View>
      )}
    </View>
  );

  let empty;
  if (!session)
    empty = (
      <EmptyState
        icon="account-lock-outline"
        title="Connectez-vous"
        description="Vos dossiers sont enregistrés dans votre compte."
        action={<Button label="Se connecter" onPress={() => router.push('/login')} />}
      />
    );
  else if (error)
    empty = (
      <EmptyState
        icon="wifi-off"
        title="Chargement impossible"
        description={error}
        action={<Button label="Réessayer" variant="secondary" onPress={reload} />}
      />
    );
  else if (!data)
    empty = <ActivityIndicator color={colors.primary} style={{ marginTop: spacing[8] }} />;
  else
    empty = favoritesOnly ? (
      <EmptyState
        icon="heart-outline"
        title="Aucun favori"
        description="Ajoutez des véhicules à vos favoris depuis leur fiche."
      />
    ) : (
      <EmptyState
        icon="car-search-outline"
        title={search ? 'Aucun résultat' : 'Aucun véhicule pour l’instant'}
        description={
          search
            ? 'Essayez une autre recherche.'
            : 'Ajoutez une annonce pour créer votre premier dossier.'
        }
        action={<Button label="Analyser une annonce" onPress={() => router.push('/analyze')} />}
      />
    );

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <FlatList
        data={session && data ? data : []}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <CaseRow c={item} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing[3] }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          data && data.length > 0 && !favoritesOnly ? (
            <Muted style={{ textAlign: 'center', marginTop: spacing[4], fontSize: 12 }}>
              {data.length} dossier(s)
            </Muted>
          ) : undefined
        }
        contentContainerStyle={{ padding: spacing[5], paddingBottom: spacing[16] }}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.primary} />
        }
      />
    </SafeAreaView>
  );
}

export default function Vehicles() {
  return <CaseListScreen title="Mes voitures" />;
}
