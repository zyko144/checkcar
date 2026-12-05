import type { Metadata } from 'next';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import {
  listOrgDocuments,
  orgDocumentUrl,
  orgPhotoUrl,
  pendingOrgVerifications,
} from '@checkcar/api-client';
import { ReviewActions } from '@/components/pro/review-actions';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { getServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Vérification des professionnels' };

export default async function AdminOrganizations() {
  const sb = await getServerSupabase();
  if (!sb) return null;
  const pending = await pendingOrgVerifications(sb).catch(() => []);
  const docs = await Promise.all(pending.map((o) => listOrgDocuments(sb, o.id).catch(() => [])));
  const urls = await Promise.all(
    docs.map((ds) =>
      Promise.all(ds.map((d) => orgDocumentUrl(sb, d.storage_path).catch(() => null))),
    ),
  );
  return (
    <>
      <PageHeader
        title="Vérification des professionnels"
        description="Contrôlez le Kbis : raison sociale, SIRET et adresse doivent correspondre. Vérifiez aussi l’entreprise sur annuaire-entreprises.data.gouv.fr."
      />
      {pending.length === 0 ? (
        <EmptyState icon={BadgeCheck} title="Aucune demande en attente" />
      ) : (
        <ul className="space-y-6">
          {pending.map((o, i) => (
            <li
              key={o.id}
              className="grid gap-5 rounded-2xl border border-white/5 bg-surface/70 p-5 md:grid-cols-[1fr_320px]"
            >
              <div className="space-y-2 text-sm">
                <p className="text-lg font-semibold">{o.name}</p>
                <p>
                  <span className="text-muted">Raison sociale :</span> {o.legal_name}
                </p>
                <p>
                  <span className="text-muted">SIRET :</span>{' '}
                  <a
                    href={`https://annuaire-entreprises.data.gouv.fr/etablissement/${o.siret}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary-light hover:underline"
                  >
                    {o.siret} <ExternalLink className="size-3" aria-hidden />
                  </a>
                </p>
                <p>
                  <span className="text-muted">Adresse :</span> {o.address}, {o.postal_code}{' '}
                  {o.city}
                </p>
                {o.website && (
                  <p>
                    <span className="text-muted">Site :</span>{' '}
                    <a
                      href={o.website}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-primary-light hover:underline"
                    >
                      {o.website}
                    </a>
                  </p>
                )}
                <p className="text-muted">
                  Demande du{' '}
                  {o.verification_submitted_at
                    ? new Date(o.verification_submitted_at).toLocaleString('fr-FR')
                    : '—'}
                </p>
                <ul className="space-y-1 pt-2">
                  {docs[i]!.map((d, j) => (
                    <li key={d.id}>
                      {urls[i]![j] ? (
                        <a
                          href={urls[i]![j]!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary-light hover:underline"
                        >
                          {d.doc_type === 'kbis'
                            ? 'Kbis'
                            : d.doc_type === 'id_manager'
                              ? 'Pièce d’identité'
                              : 'Justificatif'}{' '}
                          · {d.file_name}
                        </a>
                      ) : (
                        d.file_name
                      )}
                    </li>
                  ))}
                </ul>
                {o.photo_path && (
                  // eslint-disable-next-line @next/next/no-img-element -- image publique stockée
                  <img
                    src={orgPhotoUrl(sb, o.photo_path)}
                    alt=""
                    className="mt-2 h-32 rounded-lg object-cover"
                  />
                )}
              </div>
              <ReviewActions orgId={o.id} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
