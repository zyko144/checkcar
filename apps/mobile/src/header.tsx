import { Stack } from 'expo-router';
import { colors } from '@checkcar/design-tokens';

/** En-tête standard des écrans empilés. */
export function Header({ title }: { title: string }) {
  return (
    <Stack.Screen
      options={{
        headerShown: true,
        title,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerBackTitle: 'Retour',
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}
