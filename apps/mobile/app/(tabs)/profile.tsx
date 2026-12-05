import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { Card, Screen } from '@/ui';
import type { IconName } from '@/ui';

const MENU: { label: string; icon: IconName; href: Href }[] = [
  { label: 'Mes favoris', icon: 'heart-outline', href: '/favorites' },
  { label: 'Mes rapports', icon: 'file-document-outline', href: '/reports' },
  { label: 'Mes véhicules', icon: 'car-outline', href: '/vehicles' },
  { label: 'Notifications', icon: 'bell-outline', href: '/notifications' },
  { label: 'Aide & contact', icon: 'help-circle-outline', href: '/help' },
  { label: 'Se connecter', icon: 'login', href: '/login' },
];

export default function Profile() {
  return (
    <Screen>
      <View style={st.head}>
        <View style={st.avatar}>
          <Ionicons name="person" size={26} color={colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.name}>Invité</Text>
          <Text style={{ color: colors.textMuted }}>
            Connectez-vous pour sauvegarder vos dossiers
          </Text>
        </View>
      </View>

      <Card label="Abonnement Premium" onPress={() => router.push('/premium')} style={st.premium}>
        <MaterialCommunityIcons name="crown" size={30} color={colors.warning} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.warning, fontWeight: '700' }}>Découvrir Premium</Text>
          <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>
            Offre gratuite active
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.text} />
      </Card>

      <Card style={{ paddingVertical: spacing[1] }}>
        {MENU.map((m, i) => (
          <Pressable
            key={m.label}
            accessibilityRole="button"
            onPress={() => router.push(m.href)}
            style={({ pressed }) => [
              st.row,
              i < MENU.length - 1 && st.sep,
              pressed && { opacity: 0.6 },
            ]}
          >
            <MaterialCommunityIcons name={m.icon} size={22} color={colors.text} />
            <Text style={st.rowText}>{m.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing[4], marginTop: spacing[4] },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontSize: fontSize.xl, fontWeight: '700' },
  premium: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 52 },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowText: { color: colors.text, fontSize: fontSize.md, flex: 1 },
});
