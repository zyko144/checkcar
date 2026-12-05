import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { colors, fontSize, spacing } from '@checkcar/design-tokens';
import {
  listNotifications,
  markNotificationsRead,
  type AppNotification,
} from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { Header } from '@/header';
import { supabase } from '@/supabase';
import { Button, Card, EmptyState, Muted, Screen } from '@/ui';

// Liens web → écrans mobiles équivalents (les autres restent informatifs)
const mobileLink = (link: string | null): Href | null => {
  const m = link?.match(/^\/(vehicles|support)\/([0-9a-f-]{36})/);
  return m ? (`/${m[1] === 'vehicles' ? 'vehicle' : 'support'}/${m[2]}` as Href) : null;
};

export default function Notifications() {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    if (!supabase) return;
    listNotifications(supabase)
      .then((r) => (setItems(r), setError(null)))
      .catch((e) => setError(errorMessage(e)));
  }, []);
  useFocusEffect(load);

  return (
    <>
      <Header title="Notifications" />
      <Screen>
        {error ? (
          <Muted style={{ color: colors.danger }}>{error}</Muted>
        ) : !items ? (
          <ActivityIndicator color={colors.primary} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="bell-outline"
            title="Aucune notification"
            description="Rapports prêts, réponses du support et décisions de vérification apparaîtront ici."
          />
        ) : (
          <>
            {items.some((n) => !n.read_at) && (
              <Button
                label="Tout marquer comme lu"
                variant="secondary"
                onPress={() =>
                  supabase &&
                  markNotificationsRead(supabase).then(load, (e) => setError(errorMessage(e)))
                }
              />
            )}
            {items.map((n) => {
              const href = mobileLink(n.link);
              return (
                <Card
                  key={n.id}
                  onPress={href ? () => router.push(href) : undefined}
                  label={n.title}
                  style={!n.read_at ? { borderColor: colors.primary } : undefined}
                >
                  <View style={{ gap: spacing[1] }}>
                    <Text style={{ color: colors.text, fontWeight: '600', fontSize: fontSize.md }}>
                      {n.title}
                    </Text>
                    {n.body ? <Muted>{n.body}</Muted> : null}
                    <Muted style={{ fontSize: fontSize.xs }}>
                      {new Date(n.created_at).toLocaleString('fr-FR')}
                    </Muted>
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </Screen>
    </>
  );
}
