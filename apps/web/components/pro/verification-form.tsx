'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Building2, FileText, ImagePlus, Trash2 } from 'lucide-react';
import {
  deleteOrgDocument,
  orgDocumentUrl,
  submitOrgVerification,
  updateOrgProfile,
  uploadOrgDocument,
  uploadOrgPhoto,
  type OrgDocument,
  type OrgProfile,
} from '@checkcar/api-client';
import { errorMessage, siretValid, VERIFICATION_STATUS_LABEL } from '@checkcar/domain';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { sanitizeImage } from '@/lib/images';
import { Button } from '../ui/button';
import { Badge } from '../ui/display';
import { Dropzone } from '../ui/dropzone';
import { Input } from '../ui/form';
import { useToast } from '../ui/toast';

const DOC_LABEL: Record<OrgDocument['doc_type'], string> = {
  kbis: 'Extrait Kbis',
  id_manager: 'Pièce d’identité du gérant',
  other: 'Autre justificatif',
};

export function VerificationForm({
  org,
  docs,
  photoUrl,
  canManage,
}: {
  org: OrgProfile;
  docs: OrgDocument[];
  photoUrl: string | null;
  canManage: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const locked = org.verification_status === 'pending' || org.verification_status === 'verified';
  const [v, setV] = useState({
    legal_name: org.legal_name ?? '',
    siret: org.siret ?? '',
    address: org.address ?? '',
    postal_code: org.postal_code ?? '',
    city: org.city ?? '',
    website: org.website ?? '',
    phone_public: org.phone_public ?? '',
    description: org.description ?? '',
  });
  const [busy, setBusy] = useState<string | null>(null);
  const sb = getBrowserSupabase();
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) =>
    setV((s) => ({ ...s, [k]: e.target.value }));
  const siretError =
    v.siret && !siretValid(v.siret.replace(/\s/g, ''))
      ? 'SIRET invalide (14 chiffres, clé de contrôle)'
      : undefined;

  async function run(key: string, fn: () => Promise<unknown>, ok?: string) {
    if (!sb) return;
    setBusy(key);
    try {
      await fn();
      if (ok) toast(ok, 'success');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(null);
    }
  }

  const profile = () => {
    const p: Record<string, string> = {
      address: v.address,
      postal_code: v.postal_code,
      city: v.city,
      website: v.website,
      phone_public: v.phone_public,
      description: v.description,
    };
    if (!locked) Object.assign(p, { legal_name: v.legal_name, siret: v.siret.replace(/\s/g, '') });
    return p;
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/15 via-surface/80 to-surface/60 p-5">
        <BadgeCheck
          className={`size-8 ${org.verification_status === 'verified' ? 'text-success' : 'text-primary-light'}`}
          aria-hidden
        />
        <div className="flex-1">
          <p className="text-lg font-semibold">
            {VERIFICATION_STATUS_LABEL[org.verification_status]}
          </p>
          <p className="text-sm text-muted">
            {org.verification_status === 'verified' &&
              'Votre fiche publique est visible et les offres Pro sont accessibles.'}
            {org.verification_status === 'pending' &&
              'L’équipe CheckCar examine vos justificatifs. Vous serez prévenu dès la décision.'}
            {org.verification_status === 'unverified' &&
              'Renseignez votre entreprise et ajoutez un Kbis pour obtenir le badge « Professionnel vérifié ».'}
            {org.verification_status === 'rejected' &&
              `Motif : ${org.rejection_reason ?? '—'}. Corrigez puis renvoyez la demande.`}
          </p>
        </div>
        {org.verification_status === 'verified' && org.public_slug && (
          <a
            href={`/garages/${org.public_slug}`}
            target="_blank"
            className="text-sm text-primary-light hover:underline"
          >
            Voir ma fiche publique
          </a>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-white/5 bg-surface/70 p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Building2 className="size-5 text-primary-light" aria-hidden /> Entreprise
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Raison sociale"
            value={v.legal_name}
            onChange={set('legal_name')}
            disabled={locked || !canManage}
            maxLength={120}
          />
          <Input
            label="SIRET"
            value={v.siret}
            onChange={set('siret')}
            disabled={locked || !canManage}
            inputMode="numeric"
            error={siretError}
            hint={locked ? 'Figé pendant et après la vérification.' : '14 chiffres'}
          />
          <Input
            label="Adresse"
            value={v.address}
            onChange={set('address')}
            disabled={!canManage}
            maxLength={160}
          />
          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <Input
              label="Code postal"
              value={v.postal_code}
              onChange={set('postal_code')}
              disabled={!canManage}
              inputMode="numeric"
              maxLength={5}
            />
            <Input
              label="Ville"
              value={v.city}
              onChange={set('city')}
              disabled={!canManage}
              maxLength={80}
            />
          </div>
          <Input
            label="Site web (garage ou concession)"
            value={v.website}
            onChange={set('website')}
            disabled={!canManage}
            placeholder="https://"
          />
          <Input
            label="Téléphone affiché"
            value={v.phone_public}
            onChange={set('phone_public')}
            disabled={!canManage}
            maxLength={30}
          />
        </div>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Présentation (affichée sur la fiche publique)</span>
          <textarea
            value={v.description}
            onChange={set('description')}
            disabled={!canManage}
            maxLength={1500}
            rows={4}
            className="w-full rounded-md border border-border bg-bg-elevated px-3 py-2"
          />
        </label>
        {canManage && (
          <Button
            variant="dark"
            loading={busy === 'save'}
            disabled={!!siretError}
            onClick={() =>
              run(
                'save',
                () => updateOrgProfile(sb!, org.id, profile()),
                'Informations enregistrées',
              )
            }
          >
            Enregistrer
          </Button>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-white/5 bg-surface/70 p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ImagePlus className="size-5 text-primary-light" aria-hidden /> Photo du garage
        </h2>
        {photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- image publique stockée
          <img
            src={photoUrl}
            alt="Photo du garage"
            className="h-48 w-full rounded-xl object-cover sm:w-96"
          />
        )}
        {canManage && (
          <Dropzone
            title={photoUrl ? 'Remplacer la photo' : 'Importer une photo du garage'}
            hint="Façade, atelier ou showroom. Elle sera visible publiquement après vérification."
            accept="image/jpeg,image/png,image/webp"
            icon={ImagePlus}
            busy={busy === 'photo'}
            onFiles={(f) =>
              f[0] &&
              run(
                'photo',
                async () => {
                  const path = await uploadOrgPhoto(sb!, org.id, await sanitizeImage(f[0]!, 1600));
                  await updateOrgProfile(sb!, org.id, { photo_path: path });
                },
                'Photo enregistrée',
              )
            }
          />
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-white/5 bg-surface/70 p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <FileText className="size-5 text-primary-light" aria-hidden /> Justificatifs
        </h2>
        <p className="text-sm text-muted">
          Privés : visibles uniquement par les administrateurs de l’organisation et l’équipe
          CheckCar.
        </p>
        {docs.length > 0 && (
          <ul className="divide-y divide-white/5 text-sm">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                <button
                  className="text-left hover:underline"
                  onClick={async () =>
                    sb &&
                    window.open(await orgDocumentUrl(sb, d.storage_path), '_blank', 'noopener')
                  }
                >
                  {DOC_LABEL[d.doc_type]} · {d.file_name}
                </button>
                {canManage && !locked && (
                  <button
                    aria-label={`Supprimer ${d.file_name}`}
                    onClick={() => run('del', () => deleteOrgDocument(sb!, d))}
                    className="text-muted hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canManage && !locked && (
          <div className="grid gap-3 sm:grid-cols-2">
            {(['kbis', 'id_manager'] as const).map((t) => (
              <Dropzone
                key={t}
                title={`Importer : ${DOC_LABEL[t]}`}
                hint={t === 'kbis' ? 'Moins de 3 mois · PDF, JPG ou PNG' : 'Facultatif'}
                accept="application/pdf,image/jpeg,image/png"
                icon={FileText}
                busy={busy === t}
                onFiles={(f) => {
                  const file = f[0];
                  if (!file) return;
                  void run(
                    t,
                    async () => {
                      const img = file.type.startsWith('image/');
                      await uploadOrgDocument(sb!, org.id, img ? await sanitizeImage(file) : file, {
                        mime: img ? 'image/jpeg' : file.type,
                        fileName: file.name,
                        type: t,
                      });
                    },
                    'Justificatif ajouté',
                  );
                }}
              />
            ))}
          </div>
        )}
      </section>

      {canManage &&
        (org.verification_status === 'unverified' || org.verification_status === 'rejected') && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              loading={busy === 'submit'}
              onClick={() =>
                run(
                  'submit',
                  async () => {
                    await updateOrgProfile(sb!, org.id, profile());
                    await submitOrgVerification(sb!, org.id);
                  },
                  'Demande envoyée',
                )
              }
            >
              Envoyer la demande de vérification
            </Button>
            <Badge tone="neutral">Délai indicatif : quelques jours ouvrés</Badge>
          </div>
        )}
    </div>
  );
}
