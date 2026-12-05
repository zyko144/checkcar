import { Stack, useLocalSearchParams } from 'expo-router';
import { colors } from '@checkcar/design-tokens';
import { SECTIONS } from '@/sections';
import { EmptyState, Muted, Screen } from '@/ui';

/** Écran squelette honnête pour les fonctionnalités des phases suivantes. */
export default function SectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const s = SECTIONS[section ?? ''];
  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: s?.title ?? 'Introuvable',
          headerBackTitle: 'Retour',
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
      <Screen>
        {s ? (
          <>
            <Muted>{s.description}</Muted>
            <EmptyState
              icon={s.icon}
              title="Bientôt disponible"
              description={`Cet écran sera livré en phase ${s.phase}.`}
            />
          </>
        ) : (
          <EmptyState
            icon="map-marker-question-outline"
            title="Page introuvable"
            description="Cet écran n’existe pas."
          />
        )}
      </Screen>
    </>
  );
}
