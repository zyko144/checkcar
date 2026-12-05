'use client';

import { useState } from 'react';
import { Dropdown } from '../ui/dropdown';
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
    <Dropdown
      value={v}
      aria-label="Affecter à"
      size="sm"
      className="min-w-40 max-w-48"
      options={[
        { value: '', label: 'Non affecté' },
        ...members.map((m) => ({ value: m.user_id, label: m.name })),
      ]}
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
    />
  );
}
