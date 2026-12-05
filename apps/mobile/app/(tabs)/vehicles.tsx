import { router } from 'expo-router';
import { Button, EmptyState, H1, Screen } from '@/ui';

export default function Vehicles() {
  return (
    <Screen>
      <H1>Mes voitures</H1>
      <EmptyState
        icon="car-search-outline"
        title="Aucun véhicule pour l’instant"
        description="Ajoutez une annonce pour créer votre premier dossier (disponible en phase 4)."
        action={<Button label="Analyser une annonce" onPress={() => router.push('/analyze')} />}
      />
    </Screen>
  );
}
