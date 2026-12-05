'use client';

import { useState } from 'react';
import { setFavoriteNote } from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Card } from '../ui/display';
import { useToast } from '../ui/toast';

/** Note personnelle sur un favori : visible par vous seul, jamais partagée. */
export function FavoriteNote({ caseId, initial }: { caseId: string; initial: string | null }) {
  const toast = useToast();
  const [saved, setSaved] = useState(initial ?? '');
  return (
    <Card className="space-y-2">
      <label htmlFor="fav-note" className="font-semibold">
        Ma note sur ce favori
      </label>
      <p className="text-xs text-muted">Visible par vous seul, jamais incluse dans un partage.</p>
      <textarea
        id="fav-note"
        defaultValue={saved}
        maxLength={1000}
        rows={3}
        placeholder="Ex. rappeler samedi, négocier les pneus…"
        className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm"
        onBlur={async (e) => {
          const v = e.target.value.trim();
          const sb = getBrowserSupabase();
          if (!sb || v === saved) return;
          try {
            await setFavoriteNote(sb, caseId, v);
            setSaved(v);
            toast('Note enregistrée', 'success');
          } catch (err) {
            toast(errorMessage(err), 'danger');
          }
        }}
      />
    </Card>
  );
}
