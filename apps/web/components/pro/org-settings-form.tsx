'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateOrganization } from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Input } from '../ui/form';
import { useToast } from '../ui/toast';

export function OrgSettingsForm({ orgId, name }: { orgId: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState(name);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const sb = getBrowserSupabase();
        if (!sb) return;
        setBusy(true);
        try {
          await updateOrganization(sb, orgId, v);
          toast('Organisation mise à jour', 'success');
          router.refresh();
        } catch (err) {
          toast(errorMessage(err), 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="min-w-64 flex-1">
        <Input
          label="Nom de l’organisation"
          value={v}
          minLength={2}
          maxLength={80}
          required
          onChange={(e) => setV(e.target.value)}
        />
      </div>
      <Button type="submit" loading={busy} disabled={v.trim() === name}>
        Enregistrer
      </Button>
    </form>
  );
}
