import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import { listPlans, myEntitlements, type Entitlements, type Plan } from '@checkcar/api-client';
import { errorMessage, formatPlanPrice } from '@checkcar/domain';
import { webBilling } from '@/billing';
import { supabase } from '@/supabase';
import { Button, Card, H1, Muted, Screen } from '@/ui';

// Bêta gratuite : aucun lien vers un paiement tant que les abonnements ne sont pas ouverts.
const PAYMENTS = process.env.EXPO_PUBLIC_PAYMENTS_ENABLED === 'true';

export default function PremiumScreen() {
  const [ent, setEnt] = useState<Entitlements | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    Promise.all([myEntitlements(supabase), listPlans(supabase)])
      .then(([e, p]) => {
        setEnt(e);
        setPlans(p.filter((x) => x.audience === 'individual'));
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: 'Abonnement',
          headerShown: true,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
        }}
      />
      <H1>Votre offre</H1>
      {error && <Text style={{ color: colors.danger }}>{error}</Text>}
      {ent && (
        <Card style={{ gap: spacing[2] }}>
          <Text style={{ color: colors.text, fontSize: fontSize.xl, fontWeight: '700' }}>
            {ent.plan_name}
          </Text>
          <Muted>
            {ent.usage.vehicles} / {ent.limits.vehicles ?? '∞'} véhicules ·{' '}
            {ent.usage.analyses_per_month} / {ent.limits.analyses_per_month ?? '∞'} analyses ce mois
          </Muted>
        </Card>
      )}
      {plans.map((p) => (
        <Card
          key={p.id}
          style={{
            gap: spacing[2],
            borderColor: p.id === ent?.plan_id ? colors.primary : colors.border,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: fontSize.lg }}>
              {p.name}
            </Text>
            <Text style={{ color: colors.primaryLight, fontWeight: '700' }}>
              {formatPlanPrice(p.price_cents_month)}
              {p.price_cents_month ? ' / mois' : ''}
            </Text>
          </View>
          {p.features.map((f) => (
            <Muted key={f} style={{ fontSize: fontSize.sm }}>
              ✓ {f}
            </Muted>
          ))}
        </Card>
      ))}
      <View
        style={{
          gap: spacing[2],
          padding: spacing[3],
          borderRadius: radius.md,
          backgroundColor: colors.surface,
        }}
      >
        <Muted style={{ fontSize: fontSize.sm }}>
          {!PAYMENTS
            ? 'Veyro est entièrement gratuit pendant la bêta. Les abonnements ouvriront plus tard, sans engagement.'
            : Platform.OS === 'ios'
              ? 'Les abonnements ne sont pas vendus dans l’application. Un abonnement actif sur votre compte s’applique aussitôt ici.'
              : 'L’abonnement se gère sur le site Veyro (paiement sécurisé par Stripe). Il s’applique aussitôt dans l’application.'}
        </Muted>
      </View>
      {/* iOS : pas de lien vers un achat externe (App Store Review Guideline 3.1.1) */}
      {PAYMENTS && Platform.OS !== 'ios' && (
        <Button
          label="Gérer mon abonnement sur le site"
          variant="dark"
          onPress={() => webBilling.manage()}
        />
      )}
    </Screen>
  );
}
