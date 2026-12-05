'use client';

import { useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { myWaitlist, setWaitlist } from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { useToast } from '../ui/toast';

/** Bêta : « Me prévenir » à l'ouverture d'une offre payante (inscription réversible). */
export function WaitlistButton({ planId, planName }: { planId: string; planName: string }) {
  const toast = useToast();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const sb = getBrowserSupabase();
    if (sb)
      myWaitlist(sb).then(
        (ids) => setOn(ids.includes(planId)),
        () => setOn(false),
      );
  }, [planId]);
  return (
    <Button
      variant={on ? 'secondary' : 'dark'}
      className="w-full"
      loading={busy || on === null}
      onClick={async () => {
        const sb = getBrowserSupabase();
        if (!sb) return;
        setBusy(true);
        try {
          await setWaitlist(sb, planId, !on);
          setOn(!on);
          toast(
            on
              ? 'Vous ne serez plus prévenu.'
              : `C’est noté : vous serez prévenu à l’ouverture de ${planName}.`,
            'success',
          );
        } catch (e) {
          toast(errorMessage(e), 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      {on ? <BellRing className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
      {on ? 'Inscrit — se désinscrire' : 'Me prévenir à l’ouverture'}
    </Button>
  );
}
