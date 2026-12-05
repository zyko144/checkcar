import { Construction } from 'lucide-react';
import { EmptyState, PageHeader } from './ui/display';
import type { Section } from '@/lib/nav';

/** Écran squelette honnête : pas de fausses données, indique la phase de livraison. */
export function SectionPlaceholder({ section }: { section: Section }) {
  return (
    <>
      <PageHeader title={section.label} description={section.description} />
      <EmptyState
        icon={Construction}
        title="Bientôt disponible"
        description={`Cet écran sera livré en phase ${section.phase} de la roadmap.`}
      />
    </>
  );
}
