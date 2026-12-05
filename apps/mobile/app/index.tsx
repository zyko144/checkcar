import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '@checkcar/design-tokens';
import { useAuth } from '@/auth';

/** Session existante → accueil ; sinon onboarding. */
export default function Index() {
  const { session, loading } = useAuth();
  if (loading)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  return <Redirect href={session ? '/home' : '/onboarding'} />;
}
