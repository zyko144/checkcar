import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Share2 } from 'lucide-react';
import { listOrgShareLinks } from '@checkcar/api-client';
import { caseTitle, SHARE_SECTION_LABEL } from '@checkcar/domain';
import { Badge, EmptyState, PageHeader, Table } from '@/components/ui/display';
import { proContext } from '@/lib/pro';

export const metadata: Metadata = { title: 'Rapports partagés' };

export default async function SharedPage() {
  const ctx = await proContext();
  if (!ctx?.active) redirect('/pro');
  const links = await listOrgShareLinks(ctx.sb, ctx.active.id).catch(() => []);
  return (
    <>
      <PageHeader
        title="Rapports partagés"
        description="Liens créés pour les dossiers de l’organisation. La désactivation se fait depuis la fiche du véhicule."
      />
      <Table
        caption="Liens de partage"
        head={['Véhicule', 'Destinataire', 'Sections', 'État', 'Expire', 'Vues']}
        rows={links.map((l) => {
          const st = l.revoked_at
            ? 'Désactivé'
            : new Date(l.expires_at) < new Date()
              ? 'Expiré'
              : 'Actif';
          return [
            <Link
              key="v"
              href={`/vehicles/${l.case_id}`}
              className="text-primary-light hover:underline"
            >
              {caseTitle(l.vehicle_cases ?? {})}
            </Link>,
            l.label ?? '—',
            l.sections.map((s) => SHARE_SECTION_LABEL[s].split(' ')[0]).join(', '),
            <Badge key="s" tone={st === 'Actif' ? 'success' : 'neutral'}>
              {st}
            </Badge>,
            new Date(l.expires_at).toLocaleDateString('fr-FR'),
            l.view_count,
          ];
        })}
        empty={
          <EmptyState
            icon={Share2}
            title="Aucun partage"
            description="Créez un lien depuis la fiche d’un véhicule (section « Partager le rapport »)."
          />
        }
      />
    </>
  );
}
