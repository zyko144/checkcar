import { Linking, Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import type { KnowledgeItem } from '@checkcar/api-client';
import { scopeLabel, SEVERITY_LABEL, type Severity } from '@checkcar/domain';
import { Card, Muted } from './ui';

const SEV_COLOR: Record<Severity, string> = {
  low: colors.textMuted,
  medium: colors.warning,
  high: colors.danger,
};

export function SeverityPill({ s }: { s: Severity }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.full,
        paddingHorizontal: 8,
        paddingVertical: 2,
      }}
    >
      <MaterialCommunityIcons name="alert-outline" size={12} color={SEV_COLOR[s]} />
      <Text style={{ color: SEV_COLOR[s], fontSize: fontSize.xs }}>{SEVERITY_LABEL[s]}</Text>
    </View>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{title}</Text>
      {children}
    </View>
  );
}

export function KnowledgeContent({ k }: { k: KnowledgeItem }) {
  const list = (a: string[]) => a.map((x) => <Muted key={x}>• {x}</Muted>);
  return (
    <View style={{ gap: spacing[4] }}>
      <Text style={{ color: colors.warning, fontSize: fontSize.sm }}>
        Point de vigilance documenté pour certaines versions : ce n’est pas un diagnostic du
        véhicule.
      </Text>
      {!!k.summary && (
        <Block title="En résumé">
          <Muted>{k.summary}</Muted>
        </Block>
      )}
      {!!k.symptoms && (
        <Block title="Symptômes possibles">
          <Muted>{k.symptoms}</Muted>
        </Block>
      )}
      {!!k.consequences && (
        <Block title="Conséquences potentielles">
          <Muted>{k.consequences}</Muted>
        </Block>
      )}
      {k.questions.length > 0 && (
        <Block title="Questions à poser au vendeur">{list(k.questions)}</Block>
      )}
      {k.checks.length > 0 && <Block title="Vérifications conseillées">{list(k.checks)}</Block>}
      {!!k.preventive && (
        <Block title="Entretien préventif">
          <Muted>{k.preventive}</Muted>
        </Block>
      )}
      <Block title="Véhicules concernés">{list(k.knowledge_item_scopes.map(scopeLabel))}</Block>
      <Block title="Sources">
        {k.knowledge_sources.map((s) => (
          <Pressable key={s.id} accessibilityRole="link" onPress={() => Linking.openURL(s.url)}>
            <Text style={{ color: colors.primaryLight }}>
              {s.title || s.publisher} <MaterialCommunityIcons name="open-in-new" size={13} />
            </Text>
            <Muted style={{ fontSize: fontSize.xs }}>
              {s.publisher} · consultée le {new Date(s.checked_at).toLocaleDateString('fr-FR')}
            </Muted>
          </Pressable>
        ))}
      </Block>
      {k.verified_at && (
        <Muted style={{ fontSize: fontSize.xs }}>
          Vérifiée le {new Date(k.verified_at).toLocaleDateString('fr-FR')}
        </Muted>
      )}
    </View>
  );
}

/** Points de vigilance applicables à un dossier. */
export function WatchPointsCard({
  items,
  engineKnown,
}: {
  items: (KnowledgeItem & { match: 'specific' | 'general' })[];
  engineKnown: boolean;
}) {
  return (
    <Card style={{ gap: spacing[3] }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>Points de vigilance documentés</Text>
      {items.length === 0 ? (
        <Muted style={{ fontSize: fontSize.sm }}>
          Information insuffisante : aucune fiche publiée ne couvre ce véhicule. Cela ne signifie
          pas qu’il est fiable.
          {!engineKnown ? ' Renseignez la motorisation pour plus de précision.' : ''}
        </Muted>
      ) : (
        items.map((k) => (
          <Pressable
            key={k.id}
            accessibilityRole="button"
            onPress={() => router.push(`/knowledge/${k.id}`)}
            style={{
              gap: 4,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              paddingTop: spacing[3],
            }}
          >
            <View style={{ flexDirection: 'row', gap: spacing[2], flexWrap: 'wrap' }}>
              <SeverityPill s={k.severity} />
              {k.match === 'general' && (
                <Muted style={{ fontSize: fontSize.xs }}>Variante exacte non confirmée</Muted>
              )}
            </View>
            <Text style={{ color: colors.primaryLight, fontWeight: '500' }}>{k.title}</Text>
          </Pressable>
        ))
      )}
    </Card>
  );
}
