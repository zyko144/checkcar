'use client';

import { useState } from 'react';
import { openBillingPortal, startCheckout } from '@checkcar/api-client';
import { errorMessage } from '@checkcar/domain';
import { Button } from '../ui/button';
import { useToast } from '../ui/toast';

export function PlanButton({
  planId,
  orgId,
  label,
  variant = 'primary',
}: {
  planId: string;
  orgId?: string | null;
  label: string;
  variant?: 'primary' | 'dark' | 'secondary';
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={variant}
      className="w-full"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          window.location.href = await startCheckout('/api/v1/billing/checkout', planId, orgId);
        } catch (e) {
          toast(errorMessage(e), 'danger');
          setBusy(false);
        }
      }}
    >
      {label}
    </Button>
  );
}

export function PortalButton({ orgId }: { orgId?: string | null }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="dark"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          window.location.href = await openBillingPortal('/api/v1/billing/portal', orgId);
        } catch (e) {
          toast(errorMessage(e), 'danger');
          setBusy(false);
        }
      }}
    >
      Gérer le paiement et les factures
    </Button>
  );
}
