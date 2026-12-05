'use client';

import { useState } from 'react';
import { assignCase } from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { useToast } from '../ui/toast';

export function AssignSelect({
  caseId,
  value,
  members,
}: {
  caseId: string;
  value: string | null;
  members: { user_id: string; name: string }[];
}) {
  const toast = useToast();
  const [v, setV] = useState(value ?? '');
  return (
    <select
      value={v}
      aria-label="Affecter à"
      className="h-9 max-w-44 rounded-md border border-border bg-bg px-2 text-sm"
      onChange={async (e) => {
        const prev = v;
        const next = e.target.value;
        setV(next); // affichage immédiat
        const sb = getBrowserSupabase();
        try {
          if (sb) await assignCase(sb, caseId, next || null);
        } catch (err) {
          setV(prev);
          toast(errorMessage(err), 'danger');
        }
      }}
    >
      <option value="">Non affecté</option>
      {members.map((m) => (
        <option key={m.user_id} value={m.user_id}>
          {m.name}
        </option>
      ))}
    </select>
  );
}
