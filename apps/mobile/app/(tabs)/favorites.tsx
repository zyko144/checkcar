import { EmptyState, H1, Screen } from '@/ui';

export default function Favorites() {
  return (
    <Screen>
      <H1>Favoris</H1>
      <EmptyState
        icon="heart-outline"
        title="Aucun favori"
        description="Ajoutez des véhicules à vos favoris pour les suivre et les comparer."
      />
    </Screen>
  );
}
