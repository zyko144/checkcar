import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, Text, TextInput, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import {
  knowledgeForCase,
  latestVisit,
  setVisitCompleted,
  setVisitItem,
  startVisit,
  uploadVisitPhoto,
  type Visit,
  type VisitItem,
} from '@checkcar/api-client';
import {
  buildVisitItems,
  needsProfessionalAdvice,
  visitProgress,
  visitSteps,
  VISIT_STATUS_LABEL,
  type VisitItemStatus,
} from '@checkcar/domain';
import { readFile, takeCleanPhoto } from '@/images';
import { friendlyError } from '@/inspection';
import { enqueue, flushQueue, keepPhoto, pendingCount, pendingPhotos } from '@/offline-visit';
import { isNetworkError } from '@/visit-queue';
import { supabase } from '@/supabase';
import { Button, Card, H1, Muted, Screen } from '@/ui';

const CHOICES: { s: VisitItemStatus; color: string }[] = [
  { s: 'checked_ok', color: colors.success },
  { s: 'issue_found', color: colors.danger },
  { s: 'not_verifiable', color: colors.warning },
];

function ItemCard({
  item,
  editable,
  onSave,
  busy,
  onPhoto,
  photoPending,
}: {
  item: VisitItem;
  editable: boolean;
  busy: boolean;
  photoPending?: boolean;
  onSave: (p: Partial<VisitItem>) => void;
  onPhoto: () => void;
}) {
  const [note, setNote] = useState(item.note ?? '');
  return (
    <Card style={{ gap: spacing[3] }}>
      <Text style={{ color: colors.text, fontSize: fontSize.lg, fontWeight: '600' }}>
        {item.label}
      </Text>
      {editable ? (
        <View style={{ gap: spacing[2] }}>
          {CHOICES.map(({ s, color }) => {
            const on = item.status === s;
            return (
              <Pressable
                key={s}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => onSave({ status: on ? 'not_checked' : s })}
                style={{
                  minHeight: 56,
                  justifyContent: 'center',
                  paddingHorizontal: spacing[4],
                  borderRadius: radius.md,
                  borderWidth: 2,
                  borderColor: on ? color : colors.border,
                  backgroundColor: on ? colors.surfaceHover : 'transparent',
                }}
              >
                <Text
                  style={{
                    color: on ? color : colors.text,
                    fontSize: fontSize.lg,
                    fontWeight: on ? '700' : '500',
                  }}
                >
                  {on ? '● ' : '○ '}
                  {VISIT_STATUS_LABEL[s]}
                </Text>
              </Pressable>
            );
          })}
          <TextInput
            value={note}
            onChangeText={setNote}
            onEndEditing={() =>
              note.trim() !== (item.note ?? '') && onSave({ note: note.trim() || null })
            }
            placeholder="Note (facultatif)"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={1000}
            accessibilityLabel={`Note : ${item.label}`}
            style={{
              minHeight: 56,
              color: colors.text,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing[3],
              fontSize: fontSize.md,
            }}
          />
          <Button
            label={item.photo_path ? 'Remplacer la photo' : 'Prendre une photo'}
            variant="secondary"
            onPress={onPhoto}
            loading={busy}
          />
        </View>
      ) : (
        <Muted>
          {VISIT_STATUS_LABEL[item.status]}
          {item.note ? ` — ${item.note}` : ''}
        </Muted>
      )}
      {photoPending ? (
        <Muted style={{ fontSize: fontSize.xs }}>📷 Photo en attente d’envoi (hors ligne)</Muted>
      ) : (
        item.photo_path && <Muted style={{ fontSize: fontSize.xs }}>📷 Photo enregistrée</Muted>
      )}
      {item.updated_at && (
        <Muted style={{ fontSize: fontSize.xs }}>
          Observé le {new Date(item.updated_at).toLocaleString('fr-FR')}
        </Muted>
      )}
    </Card>
  );
}

export default function VisitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [visit, setVisit] = useState<Visit | null | undefined>(undefined);
  const [items, setItems] = useState<VisitItem[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const steps = useMemo(() => visitSteps(items), [items]);

  const load = useCallback(() => {
    if (!supabase || !id) return;
    latestVisit(supabase, id)
      .then((v) => {
        setVisit(v);
        setItems(v?.visit_items ?? []);
        if (v) {
          const s = visitSteps(v.visit_items);
          const first = s.findIndex((x) =>
            v.visit_items.some((i) => i.step === x && i.status === 'not_checked'),
          );
          setStepIdx(first < 0 ? 0 : first);
        }
        setError(null);
      })
      .catch((e) => setError(friendlyError(e)));
  }, [id]);
  useFocusEffect(load);

  const [pending, setPending] = useState(0);
  const [localPhotos, setLocalPhotos] = useState<Set<string>>(new Set());
  const refreshPending = useCallback(() => {
    setPending(pendingCount(id));
    setLocalPhotos(pendingPhotos());
  }, [id]);
  useEffect(() => {
    const sync = () => flushQueue().then(refreshPending, refreshPending);
    sync();
    const t = setInterval(sync, 20_000);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && sync());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [refreshPending]);

  async function start() {
    if (!supabase || !id) return;
    setBusy('start');
    try {
      const watch = await knowledgeForCase(supabase, id).catch(() => []);
      await startVisit(
        supabase,
        id,
        buildVisitItems(watch.map((k) => ({ id: k.id, checks: k.checks }))),
      );
      load();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  async function save(item: VisitItem, patch: Partial<VisitItem>, localPhoto?: string) {
    if (!supabase || !id) return;
    const next = { ...item, ...patch, updated_at: new Date().toISOString() };
    setItems((all) => all.map((i) => (i.id === item.id ? next : i)));
    const queue = () => {
      enqueue({
        itemId: item.id,
        caseId: id,
        status: next.status,
        note: next.note,
        photoPath: next.photo_path,
        localPhoto,
        at: next.updated_at!,
      });
      refreshPending();
    };
    if (localPhoto) return queue();
    try {
      await setVisitItem(supabase, item.id, next.status, next.note, next.photo_path);
      setError(null);
    } catch (e) {
      if (isNetworkError(e)) return queue(); // hors ligne : gardé sur le téléphone, envoyé au retour du réseau
      setItems((all) => all.map((i) => (i.id === item.id ? item : i)));
      setError(friendlyError(e));
    }
  }

  async function photo(item: VisitItem) {
    if (!supabase || !id) return;
    const img = await takeCleanPhoto();
    if (!img) return;
    setBusy(item.id);
    try {
      await save(item, {
        photo_path: await uploadVisitPhoto(supabase, id, await readFile(img.uri)),
      });
    } catch (e) {
      if (isNetworkError(e)) await save(item, {}, keepPhoto(img.uri));
      else setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  async function finish(done: boolean) {
    if (!supabase || !visit) return;
    setBusy('finish');
    try {
      if (done && (await flushQueue()) > 0) {
        refreshPending();
        setError('Des réponses attendent encore le réseau : terminez la visite une fois en ligne.');
        return;
      }
      await setVisitCompleted(supabase, visit.id, done);
      if (done) router.back();
      else load();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  const header = (
    <Stack.Screen
      options={{
        title: 'Visite',
        headerShown: true,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
      }}
    />
  );
  if (visit === undefined)
    return (
      <Screen>
        {header}
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : <Muted>Chargement…</Muted>}
        {error && <Button label="Réessayer" onPress={load} />}
      </Screen>
    );

  if (!visit)
    return (
      <Screen>
        {header}
        <H1>Visite du véhicule</H1>
        <Muted>
          Étapes courtes : documents, extérieur, intérieur, moteur, essai routier, puis les points
          de vigilance du modèle. Tout est enregistré au fur et à mesure.
        </Muted>
        <Muted style={{ fontSize: fontSize.xs }}>
          Ce n’est pas un contrôle technique réglementaire.
        </Muted>
        {error && <Text style={{ color: colors.danger }}>{error}</Text>}
        <Button label="Commencer la visite" onPress={start} loading={busy === 'start'} />
      </Screen>
    );

  const done = !!visit.completed_at;
  const p = visitProgress(items);
  const step = steps[stepIdx] ?? steps[0];
  return (
    <Screen>
      {header}
      <View style={{ gap: spacing[1] }}>
        <Muted style={{ fontSize: fontSize.sm }}>
          Étape {stepIdx + 1}/{steps.length} · {p.done}/{p.total} points · {p.issues} problème(s)
          {done ? ' · Terminée' : ''}
        </Muted>
        <H1>{step}</H1>
        <View
          style={{
            height: 8,
            borderRadius: 4,
            backgroundColor: colors.surface,
            overflow: 'hidden',
          }}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: p.percent }}
        >
          <View
            style={{ width: `${p.percent}%`, height: '100%', backgroundColor: colors.action }}
          />
        </View>
      </View>
      {error && <Text style={{ color: colors.danger, fontSize: fontSize.md }}>{error}</Text>}
      {pending > 0 && (
        <Card style={{ borderColor: colors.warning }}>
          <Text accessibilityRole="alert" style={{ color: colors.warning }}>
            Hors ligne : {pending} réponse(s) gardée(s) sur le téléphone, envoyée(s) dès le retour
            du réseau.
          </Text>
        </Card>
      )}
      {needsProfessionalAdvice(items) && (
        <Card style={{ borderColor: colors.danger }}>
          <Text style={{ color: colors.danger }}>
            Problème sur un point important : faites examiner le véhicule par un professionnel avant
            de vous engager.
          </Text>
        </Card>
      )}
      {items
        .filter((i) => i.step === step)
        .map((i) => (
          <ItemCard
            key={i.id}
            item={i}
            editable={!done}
            busy={busy === i.id}
            onSave={(patch) => save(i, patch)}
            onPhoto={() => photo(i)}
            photoPending={localPhotos.has(i.id)}
          />
        ))}
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <View style={{ flex: 1 }}>
          <Button
            label="‹ Précédente"
            variant="secondary"
            onPress={() => setStepIdx((x) => Math.max(0, x - 1))}
            disabled={stepIdx === 0}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Suivante ›"
            onPress={() => setStepIdx((x) => Math.min(steps.length - 1, x + 1))}
            disabled={stepIdx >= steps.length - 1}
          />
        </View>
      </View>
      <Button
        label={done ? 'Rouvrir la visite' : 'Terminer la visite'}
        variant={done ? 'secondary' : 'tertiary'}
        onPress={() => finish(!done)}
        loading={busy === 'finish'}
      />
    </Screen>
  );
}
