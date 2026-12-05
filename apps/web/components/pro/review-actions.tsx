'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { reviewOrgVerification } from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { useToast } from '../ui/toast';

export function ReviewActions({ orgId }: { orgId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  async function decide(d: 'verified' | 'rejected') {
    const sb = getBrowserSupabase();
    if (!sb) return;
    setBusy(d);
    try {
      await reviewOrgVerification(sb, orgId, d, reason);
      toast(d === 'verified' ? 'Entreprise validée' : 'Demande refusée', 'success');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="space-y-2">
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Motif (obligatoire en cas de refus, visible par l’entreprise)"
        aria-label="Motif"
        className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm"
      />
      <div className="flex gap-2">
        <Button loading={busy === 'verified'} onClick={() => decide('verified')}>
          Valider
        </Button>
        <Button variant="danger" loading={busy === 'rejected'} onClick={() => decide('rejected')}>
          Refuser
        </Button>
      </div>
    </div>
  );
}
