import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { CarArt, Logo } from '@/art';
import { Card, Screen } from '@/ui';

const TILES = [
  { key: 'analyze', label: 'Analyser\nune annonce', icon: 'pulse' },
  { key: 'visits', label: 'Checklist\nde visite', icon: 'shield-check' },
  { key: 'compare', label: 'Comparer\ndes véhicules', icon: 'scale-balance' },
  { key: 'knowledge', label: 'Nos conseils', icon: 'book-open-variant' },
] as const;

export default function Home() {
  return (
    <Screen>
      <View style={st.top}>
        <Logo size={30} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => router.push('/notifications')}
          hitSlop={12}
        >
          <Ionicons name="notifications-outline" size={28} color={colors.text} />
        </Pressable>
      </View>

      <Text accessibilityRole="header" style={st.hero}>
        Achetez votre voiture{' '}
        <Text style={{ color: colors.primary }}>en connaissance de cause</Text>
      </Text>
      <Text style={st.sub}>Analysez, vérifiez, comparez.{'\n'}Décidez l’esprit tranquille.</Text>

      <View style={st.art}>
        <CarArt width={340} />
      </View>

      <View style={st.search}>
        <Ionicons name="search" size={22} color={colors.textMuted} />
        <TextInput
          placeholder="Rechercher une voiture…"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Rechercher dans vos véhicules"
          returnKeyType="search"
          onSubmitEditing={() => router.push('/vehicles')}
          style={st.searchInput}
        />
      </View>

      <View style={st.grid}>
        {TILES.map((t) => (
          <Card
            key={t.key}
            label={t.label.replace('\n', ' ')}
            onPress={() => router.push(`/${t.key}`)}
            style={st.tile}
          >
            <MaterialCommunityIcons name={t.icon} size={34} color={colors.primary} />
            <Text style={st.tileText}>{t.label}</Text>
          </Card>
        ))}
      </View>

      <Card label="Passez Premium" onPress={() => router.push('/premium')} style={st.premium}>
        <MaterialCommunityIcons name="crown" size={34} color={colors.warning} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.warning, fontWeight: '700', fontSize: fontSize.md }}>
            Passez Premium
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>
            Accédez à toutes les fonctionnalités
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color={colors.text} />
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: spacing[4],
  },
  hero: {
    color: colors.text,
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '800',
    letterSpacing: -1,
    marginTop: spacing[4],
  },
  sub: { color: colors.textMuted, fontSize: fontSize.lg, lineHeight: 26 },
  art: { alignItems: 'center', marginVertical: -spacing[2] },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    height: 58,
    paddingHorizontal: spacing[5],
    borderRadius: radius.full,
    backgroundColor: 'rgba(18,27,40,0.92)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: fontSize.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 76,
  },
  tileText: { color: colors.text, fontSize: fontSize.md, fontWeight: '500', flex: 1 },
  premium: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
});
