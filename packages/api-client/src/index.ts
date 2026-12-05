/**
 * Accès aux données partagé web/mobile. Toutes les fonctions reçoivent un client Supabase porteur du JWT
 * de l'utilisateur : la RLS et les fonctions SQL restent l'autorité (ADR-0009).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CaseField, CaseValues, PhotoKind, Provenance } from '@checkcar/domain';

export type CaseStatus = 'draft' | 'active' | 'archived';
export type TrackingStatus = 'watching' | 'visit_planned' | 'negotiating' | 'bought' | 'dropped';

export type VehicleCase = CaseValues & {
  id: string;
  owner_id: string | null;
  organization_id: string | null;
  assigned_to: string | null;
  created_by: string | null;
  listing_adapter: string | null;
  private_notes: string | null;
  status: CaseStatus;
  tracking_status: TrackingStatus;
  created_at: string;
  updated_at: string;
};

export type FieldSource = {
  source_type: Exclude<Provenance, 'unknown'>;
  source_ref: string | null;
  updated_at: string;
};
export type CasePhoto = { id: string; storage_path: string; kind: PhotoKind; created_at: string };

const CASE_COLUMNS =
  'id, owner_id, organization_id, assigned_to, created_by, make, model, generation, year, first_registration_date, trim, engine, fuel, power_hp, gearbox, mileage_km, price_eur, seller_type, approx_location, source_url, listing_adapter, private_notes, status, tracking_status, created_at, updated_at';

export const PHOTO_BUCKET = 'case-photos';
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

export type CaseScope =
  { kind: 'all' } | { kind: 'personal' } | { kind: 'organization'; id: string };
export type ListCasesOptions = {
  scope?: CaseScope;
  search?: string;
  status?: CaseStatus | 'open';
  favoritesOnly?: boolean;
  limit?: number;
};

/** Dossiers visibles (RLS), triés par dernière modification. `status: 'open'` = brouillons + actifs. */
export async function listCases(sb: SupabaseClient, o: ListCasesOptions = {}) {
  let q = sb
    .from('vehicle_cases')
    .select(`${CASE_COLUMNS}, case_photos(count), saved_cases(user_id)`)
    .order('updated_at', { ascending: false })
    .limit(o.limit ?? 100);
  const scope = o.scope ?? { kind: 'all' };
  if (scope.kind === 'personal') q = q.not('owner_id', 'is', null);
  if (scope.kind === 'organization') q = q.eq('organization_id', scope.id);
  if (o.status === 'open') q = q.in('status', ['draft', 'active']);
  else if (o.status) q = q.eq('status', o.status);
  const terms = o.search
    ?.trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/[^\p{L}\p{N}-]/gu, ''))
    .filter(Boolean);
  if (terms?.length)
    q = q.textSearch('search', terms.map((w) => `${w}:*`).join(' & '), { config: 'simple' });
  type Row = VehicleCase & { case_photos: { count: number }[]; saved_cases: { user_id: string }[] };
  const rows = check(await q) as unknown as Row[];
  // saved_cases est filtré par la RLS sur l'utilisateur courant : une ligne = favori
  const list = rows.map(({ case_photos, saved_cases, ...c }) => ({
    ...c,
    photoCount: case_photos?.[0]?.count ?? 0,
    saved: (saved_cases?.length ?? 0) > 0,
  }));
  return o.favoritesOnly ? list.filter((c) => c.saved) : list;
}
export type CaseListItem = Awaited<ReturnType<typeof listCases>>[number];

/** Dossier complet : valeurs, provenance par champ, photos, favori. `null` si introuvable ou non autorisé. */
export async function getCase(sb: SupabaseClient, id: string) {
  const c = check(
    await sb.from('vehicle_cases').select(CASE_COLUMNS).eq('id', id).maybeSingle(),
  ) as VehicleCase | null;
  if (!c) return null;
  const [sources, photos, saved, canWrite] = await Promise.all([
    sb
      .from('vehicle_field_sources')
      .select('field_name, source_type, source_ref, updated_at')
      .eq('case_id', id),
    sb
      .from('case_photos')
      .select('id, storage_path, kind, created_at')
      .eq('case_id', id)
      .order('created_at'),
    sb.from('saved_cases').select('case_id').eq('case_id', id).maybeSingle(),
    sb.rpc('can_write_case', { p_case: id }),
  ]);
  const bySource = Object.fromEntries(
    (check(sources) ?? []).map((s: { field_name: string } & FieldSource) => [
      s.field_name,
      { source_type: s.source_type, source_ref: s.source_ref, updated_at: s.updated_at },
    ]),
  ) as Partial<Record<CaseField, FieldSource>>;
  return {
    case: c,
    sources: bySource,
    photos: (check(photos) ?? []) as CasePhoto[],
    saved: !!check(saved),
    canWrite: !!check(canWrite),
  };
}
export type CaseDetail = NonNullable<Awaited<ReturnType<typeof getCase>>>;

/** Provenance affichée d'un champ : absence de valeur = inconnu, quelle que soit la ligne de provenance. */
export function fieldProvenance(
  detail: Pick<CaseDetail, 'case' | 'sources'>,
  field: CaseField,
): Provenance {
  const v = detail.case[field];
  if (v === null || v === undefined || v === '') return 'unknown';
  return detail.sources[field]?.source_type ?? 'user_input';
}

export type SaveCaseInput = {
  id?: string | null;
  organizationId?: string | null;
  values: Record<string, unknown>;
  sources?: Partial<
    Record<CaseField, { source_type: FieldSource['source_type']; source_ref?: string }>
  >;
};

/** Crée ou met à jour un dossier ; valeurs et provenance enregistrées dans la même transaction (fonction SQL). */
export async function saveCase(sb: SupabaseClient, input: SaveCaseInput): Promise<string> {
  return check(
    await sb.rpc('save_case', {
      p_case_id: input.id ?? null,
      p_organization_id: input.organizationId ?? null,
      p_values: input.values,
      p_sources: input.sources ?? {},
    }),
  ) as string;
}

export async function deleteCase(sb: SupabaseClient, id: string) {
  check(await sb.rpc('delete_case', { p_case_id: id }));
}

export async function setFavorite(sb: SupabaseClient, caseId: string, on: boolean) {
  if (on) {
    const { error } = await sb.from('saved_cases').insert({ case_id: caseId });
    if (error && error.code !== '23505') throw error; // déjà en favori
  } else check(await sb.from('saved_cases').delete().eq('case_id', caseId));
}

/** Upload privé : cases/{caseId}/{uuid}.{ext}, puis enregistrement. Le fichier doit déjà être nettoyé (EXIF). */
export async function uploadCasePhoto(
  sb: SupabaseClient,
  caseId: string,
  file: Blob | ArrayBuffer,
  contentType: string,
  kind: PhotoKind = 'other',
) {
  if (!(PHOTO_MIME as readonly string[]).includes(contentType))
    throw Object.assign(new Error('photo_type'), { code: 'photo_type' });
  const size = file instanceof Blob ? file.size : file.byteLength;
  if (size > MAX_PHOTO_BYTES)
    throw Object.assign(new Error('photo_too_large'), { code: 'photo_too_large' });
  const ext = contentType.split('/')[1] === 'jpeg' ? 'jpg' : contentType.split('/')[1];
  const path = `cases/${caseId}/${crypto.randomUUID()}.${ext}`;
  check(await sb.storage.from(PHOTO_BUCKET).upload(path, file, { contentType, upsert: false }));
  const { error } = await sb
    .from('case_photos')
    .insert({ case_id: caseId, storage_path: path, kind });
  if (error) {
    await sb.storage.from(PHOTO_BUCKET).remove([path]); // pas de fichier orphelin
    throw error;
  }
  return path;
}

export async function deleteCasePhoto(
  sb: SupabaseClient,
  photo: Pick<CasePhoto, 'id' | 'storage_path'>,
) {
  check(await sb.from('case_photos').delete().eq('id', photo.id));
  await sb.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
}

/** URL signées courtes (5 min) : les photos ne sont jamais publiques. */
export async function signedPhotoUrls(
  sb: SupabaseClient,
  paths: string[],
  expiresIn = 300,
): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const data = check(await sb.storage.from(PHOTO_BUCKET).createSignedUrls(paths, expiresIn)) ?? [];
  return Object.fromEntries(
    data.filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]),
  );
}

export async function listListingAdapters(sb: SupabaseClient) {
  return (check(await sb.from('listing_adapters').select('key, kind, status, domains')) ?? []) as {
    key: string;
    kind: 'manual-entry' | 'authorized-provider' | 'user-supplied-data' | 'url-reference';
    status: 'active' | 'disabled';
    domains: string[];
  }[];
}

export type ListingExtractionResult = {
  suggestions: Partial<CaseValues>;
  provider: string;
  model: string;
  prompt_version: string;
};

/**
 * Envoie des captures d'annonce au serveur CheckCar, qui les fait lire par l'IA (la clé n'est jamais côté client).
 * `form` contient 1 à 4 entrées « images ». Lève une erreur `{ code }` traduisible par errorMessage().
 */
export async function extractListingFromScreenshots(
  endpoint: string,
  form: FormData,
  accessToken?: string,
): Promise<ListingExtractionResult> {
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      body: form,
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      credentials: 'include',
    });
  } catch {
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  const body = (await res.json().catch(() => ({}))) as Partial<ListingExtractionResult> & {
    error?: string;
  };
  if (!res.ok)
    throw Object.assign(new Error(body.error ?? 'ai_failed'), { code: body.error ?? 'ai_failed' });
  return body as ListingExtractionResult;
}
