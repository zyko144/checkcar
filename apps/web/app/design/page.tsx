'use client';

import { useState } from 'react';
import { PROVENANCE, PROVENANCE_LABEL } from '@checkcar/domain';
import { colors as c } from '@checkcar/design-tokens';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState, PageHeader, Skeleton, Table } from '@/components/ui/display';
import { Checkbox, Input, Select } from '@/components/ui/form';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { Logo } from '@/components/logo';

/** Vitrine interne du design system (non liée dans la navigation). */
export default function DesignPage() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <main id="main" className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <Logo className="text-xl" />
      <PageHeader title="Design system" description="Composants de base CheckCar — dark premium." />

      <section className="space-y-3">
        <h2 className="font-semibold">Couleurs</h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {Object.entries(c).map(([k, v]) => (
            <div key={k} className="text-xs">
              <div className="h-12 rounded-md border border-border" style={{ background: v }} />
              <p className="mt-1">{k}</p>
              <p className="font-mono text-muted">{v}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap gap-3">
        <Button>Primaire</Button>
        <Button variant="secondary">Secondaire</Button>
        <Button variant="tertiary">Tertiaire</Button>
        <Button variant="danger">Danger</Button>
        <Button loading>Chargement</Button>
        <Button onClick={() => setOpen(true)}>Ouvrir une modale</Button>
        <Button variant="secondary" onClick={() => toast('Dossier enregistré', 'success')}>
          Toast
        </Button>
      </section>

      <section className="flex flex-wrap gap-2">
        <Badge tone="success">Vérifié</Badge>
        <Badge tone="warning">À vérifier</Badge>
        <Badge tone="danger">Anomalie constatée</Badge>
        <Badge tone="unknown">Non vérifiable</Badge>
        {PROVENANCE.map((p) => (
          <Badge key={p} tone={p === 'unknown' ? 'unknown' : 'info'}>
            {PROVENANCE_LABEL[p]}
          </Badge>
        ))}
      </section>

      <Card className="grid gap-4 sm:grid-cols-2">
        <Input label="Marque" placeholder="Ex. Peugeot" />
        <Input label="Kilométrage" error="Valeur invalide" />
        <Select
          label="Boîte"
          options={[
            { value: '', label: 'Je ne sais pas' },
            { value: 'manual', label: 'Manuelle' },
            { value: 'auto', label: 'Automatique' },
          ]}
        />
        <Checkbox label="Version à confirmer" />
      </Card>

      <Card className="space-y-3">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </Card>

      <Table
        caption="Exemple"
        head={['Champ', 'Valeur', 'Provenance']}
        rows={[
          [
            'Kilométrage',
            'Inconnu',
            <Badge key="u" tone="unknown">
              Inconnu / non vérifié
            </Badge>,
          ],
        ]}
      />
      <EmptyState
        title="État vide"
        description="Aucun élément pour l’instant."
        action={<Button>Action</Button>}
      />

      <Modal open={open} onClose={() => setOpen(false)} title="Exemple de modale">
        <p className="text-sm text-muted">Les modales utilisent l’élément natif dialog.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Annuler
          </Button>
          <Button onClick={() => setOpen(false)}>Confirmer</Button>
        </div>
      </Modal>
    </main>
  );
}
