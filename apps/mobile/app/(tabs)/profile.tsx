import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { Card, Screen } from '@/ui';
import type { IconName } from '@/ui';
import { useAuth } from '@/auth';
import { supabase, WEB_URL } from '@/supabase';

const MENU: { label: string; icon: IconName; href: Href }[] = [
  { label: 'Mes favoris', icon: 'heart-outline', href: '/favorites' },
  { label: 'Mes rapports', icon: 'file-document-outline', href: '/reports' },
  { label: 'Mes véhicules', icon: 'car-outline', href: '/vehicles' },
  { label: 'Notifications', icon: 'bell-outline', href: '/notifications' },
  { label: 'Aide & contact', icon: 'help-circle-outline', href: '/help' },
];

export default function Profile() {
  const { session, profile, signOut } = useAuth();
  const name = profile?.display_name || session?.user.email?.split('@')[0];
  const initials = (name ?? '').slice(0, 2).toUpperCase();
  const askDeletion = () =>
    Alert.alert(
      'Supprimer mon compte ?',
      'Votre compte, vos dossiers et vos documents seront supprimés définitivement (sous 30 jours au plus).',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Demander la suppression',
          style: 'destructive',
          onPress: async () => {
            const { error } = (await supabase?.rpc('request_data', { p_type: 'deletion' })) ?? {
              error: true,
            };
            Alert.alert(
              error ? 'Échec, réessayez.' : 'Demande enregistrée. Vous recevrez une confirmation.',
            );
          },
        },
      ],
    );
  const items = [
    ...MENU,
    {
      label: 'Confidentialité et CGU',
      icon: 'shield-lock-outline' as IconName,
      onPress: () => Linking.openURL(`${WEB_URL}/legal/confidentialite`),
    },
    ...(session
      ? [
          {
            label: 'Exporter mes données',
            icon: 'download' as IconName,
            onPress: () => Linking.openURL(`${WEB_URL}/settings`),
          },
          {
            label: 'Supprimer mon compte',
            icon: 'delete-outline' as IconName,
            onPress: askDeletion,
          },
          { label: 'Se déconnecter', icon: 'logout' as IconName, onPress: signOut },
        ]
      : [
          {
            label: 'Se connecter',
            icon: 'login' as IconName,
            onPress: () => router.push('/login'),
          },
        ]),
  ];
  return (
    <Screen>
      <View style={st.head}>
        <View style={st.avatar}>
          {session ? (
            <Text style={st.initials}>{initials}</Text>
          ) : (
            <Ionicons name="person" size={26} color={colors.text} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.name}>{session ? name : 'Invité'}</Text>
          <Text style={{ color: colors.textMuted }}>
            {session ? session.user.email : 'Connectez-vous pour sauvegarder vos dossiers'}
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
        {items.map((m, i) => (
          <Pressable
            key={m.label}
            accessibilityRole="button"
            onPress={'href' in m ? () => router.push(m.href) : m.onPress}
            style={({ pressed }) => [
              st.row,
              i < items.length - 1 && st.sep,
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
  initials: { color: colors.onAction, fontSize: fontSize.lg, fontWeight: '700' },
  name: { color: colors.text, fontSize: fontSize.xl, fontWeight: '700' },
  premium: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 52 },
  sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowText: { color: colors.text, fontSize: fontSize.md, flex: 1 },
});
