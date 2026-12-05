import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { colors, spacing } from '@checkcar/design-tokens';
import { CarArt, Logo } from '@/art';
import { Button, Muted, Screen } from '@/ui';

const points = [
  {
    icon: 'file-search-outline',
    text: 'Comprenez l’annonce : faits, incohérences et inconnues séparés.',
  },
  { icon: 'clipboard-check-outline', text: 'Sachez quoi vérifier pendant la visite.' },
  { icon: 'folder-multiple-outline', text: 'Gardez documents et rapports au même endroit.' },
] as const;

export default function Onboarding() {
  return (
    <Screen>
      <Logo size={30} />
      <View style={{ alignItems: 'center', marginVertical: spacing[4] }}>
        <CarArt width={320} />
      </View>
      <Text
        accessibilityRole="header"
        style={{ color: colors.text, fontSize: 30, fontWeight: '800', lineHeight: 36 }}
      >
        Votre prochain achat, <Text style={{ color: colors.primary }}>sans angle mort</Text>
      </Text>
      <View style={{ gap: spacing[3] }}>
        {points.map((p) => (
          <View
            key={p.icon}
            style={{ flexDirection: 'row', gap: spacing[3], alignItems: 'center' }}
          >
            <MaterialCommunityIcons name={p.icon} size={22} color={colors.primary} />
            <Muted style={{ flex: 1 }}>{p.text}</Muted>
          </View>
        ))}
      </View>
      <View style={{ gap: spacing[2], marginTop: spacing[4] }}>
        <Button label="Se connecter" onPress={() => router.push('/login')} />
        <Button
          label="Continuer sans compte"
          variant="secondary"
          onPress={() => router.replace('/home')}
        />
      </View>
      <Muted style={{ fontSize: 12, textAlign: 'center' }}>
        CheckCar est une aide à la décision, pas une expertise mécanique.
      </Muted>
    </Screen>
  );
}
