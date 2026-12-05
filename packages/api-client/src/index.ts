/**
 * Accès aux données partagé web/mobile. Toutes les fonctions reçoivent un client Supabase porteur du JWT
 * de l'utilisateur : la RLS et les fonctions SQL restent l'autorité (ADR-0009).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { DOCUMENT_MIME, MAX_DOCUMENT_BYTES, VISIT_TEMPLATE_VERSION } from '@checkcar/domain';
import type {
  AnalysisReport,
  CaseField,
  DocumentStatus,
  DocumentType,
  ShareSection,
  VisitItemStatus,
  VisitTemplateItem,
  CaseValues,
  KnowledgeScope,
  KnowledgeStatus,
  OrgRole,
  PhotoKind,
  Provenance,
  Severity,
} from '@checkcar/domain';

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
  tracking?: TrackingStatus;
  sort?: 'updated' | 'price_asc' | 'price_desc' | 'mileage_asc' | 'year_desc';
  ids?: string[];
  limit?: number;
};

/** Dossiers visibles (RLS), triés par dernière modification. `status: 'open'` = brouillons + actifs. */
export async function listCases(sb: SupabaseClient, o: ListCasesOptions = {}) {
  let q = sb
    .from('vehicle_cases')
    .select(`${CASE_COLUMNS}, case_photos(count), saved_cases(user_id, note)`)
    .limit(o.limit ?? 100);
  const order = {
    updated: ['updated_at', false],
    price_asc: ['price_eur', true],
    price_desc: ['price_eur', false],
    mileage_asc: ['mileage_km', true],
    year_desc: ['year', false],
  } as const;
  const [col, asc] = order[o.sort ?? 'updated'];
  q = q.order(col, { ascending: asc, nullsFirst: false });
  if (o.tracking) q = q.eq('tracking_status', o.tracking);
  if (o.ids) q = q.in('id', o.ids.slice(0, 20));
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
  type Row = VehicleCase & {
    case_photos: { count: number }[];
    saved_cases: { user_id: string; note: string | null }[];
  };
  const rows = check(await q) as unknown as Row[];
  // saved_cases est filtré par la RLS sur l'utilisateur courant : une ligne = favori
  const list = rows.map(({ case_photos, saved_cases, ...c }) => ({
    ...c,
    photoCount: case_photos?.[0]?.count ?? 0,
    saved: (saved_cases?.length ?? 0) > 0,
    favoriteNote: saved_cases?.[0]?.note ?? null,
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
    sb.from('saved_cases').select('case_id, note').eq('case_id', id).maybeSingle(),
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
    favoriteNote: ((check(saved) as { note: string | null } | null)?.note ?? null) as string | null,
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

// ─── Base de connaissances ──────────────────────────────────────────

export type KnowledgeSource = {
  id: string;
  url: string;
  publisher: string;
  title: string | null;
  published_at: string | null;
  checked_at: string;
  qualified: boolean;
};
export type KnowledgeItem = {
  id: string;
  title: string;
  summary: string;
  symptoms: string;
  context: string;
  consequences: string;
  preventive: string;
  questions: string[];
  checks: string[];
  severity: Severity;
  status: KnowledgeStatus;
  ai_generated: boolean;
  is_demo: boolean;
  author_id: string | null;
  reviewer_id: string | null;
  verified_at: string | null;
  published_at: string | null;
  updated_at: string;
  knowledge_item_scopes: (KnowledgeScope & {
    id: string;
    fuel: string | null;
    gearbox: string | null;
  })[];
  knowledge_sources: KnowledgeSource[];
};

const KNOWLEDGE_COLUMNS =
  'id, title, summary, symptoms, context, consequences, preventive, questions, checks, severity, status, ai_generated, is_demo, author_id, reviewer_id, verified_at, published_at, updated_at, knowledge_item_scopes(*), knowledge_sources(*)';

/** Fiches visibles (RLS : publiées pour les utilisateurs, toutes pour l'équipe éditoriale). */
export async function listKnowledge(
  sb: SupabaseClient,
  o: { search?: string; make?: string; status?: KnowledgeStatus; limit?: number } = {},
) {
  let q = sb
    .from('knowledge_items')
    .select(KNOWLEDGE_COLUMNS)
    .order('updated_at', { ascending: false })
    .limit(o.limit ?? 100);
  if (o.status) q = q.eq('status', o.status);
  const terms = o.search
    ?.trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}-]/gu, ''))
    .filter(Boolean);
  if (terms?.length)
    q = q.textSearch('search', terms.map((w) => `${w}:*`).join(' & '), { config: 'simple' });
  const items = (check(await q) ?? []) as unknown as KnowledgeItem[];
  const make = o.make?.trim().toLowerCase();
  return make
    ? items.filter((k) => k.knowledge_item_scopes.some((s) => s.make.toLowerCase() === make))
    : items;
}

export async function getKnowledge(sb: SupabaseClient, id: string) {
  return (check(
    await sb.from('knowledge_items').select(KNOWLEDGE_COLUMNS).eq('id', id).maybeSingle(),
  ) ?? null) as unknown as KnowledgeItem | null;
}

/** Fiches publiées applicables à un dossier, avec le niveau de correspondance (variante précise ou générale). */
export async function knowledgeForCase(sb: SupabaseClient, caseId: string) {
  const matches = (check(await sb.rpc('knowledge_for_case', { p_case: caseId })) ?? []) as {
    knowledge_item_id: string;
    match: 'specific' | 'general';
  }[];
  if (!matches.length) return [];
  const items = (check(
    await sb
      .from('knowledge_items')
      .select(KNOWLEDGE_COLUMNS)
      .in(
        'id',
        matches.map((m) => m.knowledge_item_id),
      ),
  ) ?? []) as unknown as KnowledgeItem[];
  const order = { high: 0, medium: 1, low: 2 } as const;
  return items
    .map((k) => ({ ...k, match: matches.find((m) => m.knowledge_item_id === k.id)!.match }))
    .sort((a, b) =>
      a.match === b.match ? order[a.severity] - order[b.severity] : a.match === 'specific' ? -1 : 1,
    );
}

export async function myPlatformRoles(sb: SupabaseClient, userId: string) {
  return (
    (check(await sb.from('platform_roles').select('role').eq('user_id', userId)) ?? []) as {
      role: 'editor' | 'reviewer' | 'support' | 'admin';
    }[]
  ).map((r) => r.role);
}

export async function saveKnowledge(
  sb: SupabaseClient,
  id: string | null,
  item: Record<string, unknown>,
  scopes: unknown[],
  sources: unknown[],
) {
  return check(
    await sb.rpc('save_knowledge_item', {
      p_id: id,
      p_item: item,
      p_scopes: scopes,
      p_sources: sources,
    }),
  ) as string;
}

export async function setKnowledgeStatus(
  sb: SupabaseClient,
  id: string,
  status: KnowledgeStatus,
  note?: string,
) {
  check(await sb.rpc('set_knowledge_status', { p_id: id, p_status: status, p_note: note ?? null }));
}

export async function knowledgeHistory(sb: SupabaseClient, id: string) {
  return (check(
    await sb
      .from('knowledge_item_revisions')
      .select('id, status_from, status_to, note, changed_by, created_at')
      .eq('knowledge_item_id', id)
      .order('created_at', { ascending: false })
      .limit(50),
  ) ?? []) as {
    id: number;
    status_from: KnowledgeStatus | null;
    status_to: KnowledgeStatus;
    note: string | null;
    changed_by: string | null;
    created_at: string;
  }[];
}

// ─── Analyse (phase 6) ──────────────────────────────────────────────

export type AnalysisRun = {
  id: string;
  status: 'running' | 'succeeded' | 'failed';
  model_provider: string | null;
  model: string | null;
  prompt_version: string | null;
  engine_version: string | null;
  result: AnalysisReport | null;
  error_code: string | null;
  started_at: string;
  finished_at: string | null;
};

export async function latestAnalysis(sb: SupabaseClient, caseId: string) {
  return (check(
    await sb
      .from('analysis_runs')
      .select(
        'id, status, model_provider, model, prompt_version, engine_version, result, error_code, started_at, finished_at',
      )
      .eq('case_id', caseId)
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ) ?? null) as AnalysisRun | null;
}

/** Demande une analyse au serveur CheckCar (rapport calculé et enregistré côté serveur). */
export async function requestAnalysis(
  endpoint: string,
  accessToken?: string,
): Promise<{ run_id: string; report: AnalysisReport; ai: boolean }> {
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      credentials: 'include',
    });
  } catch {
    throw Object.assign(new Error('network'), { code: 'network' });
  }
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    run_id?: string;
    report?: AnalysisReport;
    ai?: boolean;
  };
  if (!res.ok)
    throw Object.assign(new Error(body.error ?? 'analysis_failed'), {
      code: body.error ?? 'analysis_failed',
    });
  return body as { run_id: string; report: AnalysisReport; ai: boolean };
}

// ─── Documents (phase 7) ────────────────────────────────────────────
export const DOCUMENT_BUCKET = 'case-documents';
export type VehicleDocument = {
  id: string;
  case_id: string;
  storage_path: string;
  document_type: DocumentType;
  file_name: string;
  mime: string;
  size_bytes: number;
  document_date: string | null;
  comment: string | null;
  status: DocumentStatus;
  warning: string | null;
  uploaded_by: string | null;
  created_at: string;
};

export async function listDocuments(sb: SupabaseClient, caseId: string) {
  return (check(
    await sb
      .from('vehicle_documents')
      .select(
        'id, case_id, storage_path, document_type, file_name, mime, size_bytes, document_date, comment, status, warning, uploaded_by, created_at',
      )
      .eq('case_id', caseId)
      .order('created_at', { ascending: false }),
  ) ?? []) as VehicleDocument[];
}

export async function uploadDocument(
  sb: SupabaseClient,
  caseId: string,
  file: Blob | ArrayBuffer,
  meta: {
    mime: string;
    fileName: string;
    type: DocumentType;
    date?: string | null;
    comment?: string | null;
  },
) {
  if (!(DOCUMENT_MIME as readonly string[]).includes(meta.mime))
    throw Object.assign(new Error('document_type'), { code: 'document_type' });
  const size = file instanceof Blob ? file.size : file.byteLength;
  if (!size || size > MAX_DOCUMENT_BYTES)
    throw Object.assign(new Error('document_too_large'), { code: 'document_too_large' });
  const ext = meta.mime === 'application/pdf' ? 'pdf' : meta.mime === 'image/png' ? 'png' : 'jpg';
  const path = `cases/${caseId}/${crypto.randomUUID()}.${ext}`;
  check(
    await sb.storage
      .from(DOCUMENT_BUCKET)
      .upload(path, file, { contentType: meta.mime, upsert: false }),
  );
  const { error } = await sb.from('vehicle_documents').insert({
    case_id: caseId,
    storage_path: path,
    document_type: meta.type,
    file_name: meta.fileName.slice(0, 200) || `document.${ext}`,
    mime: meta.mime,
    size_bytes: size,
    document_date: meta.date || null,
    comment: meta.comment?.trim() || null,
  });
  if (error) {
    await sb.storage.from(DOCUMENT_BUCKET).remove([path]);
    throw error;
  }
  return path;
}

export async function updateDocument(
  sb: SupabaseClient,
  id: string,
  patch: Partial<
    Pick<VehicleDocument, 'document_type' | 'document_date' | 'comment' | 'file_name'>
  >,
) {
  check(await sb.from('vehicle_documents').update(patch).eq('id', id));
}

export async function deleteDocument(
  sb: SupabaseClient,
  doc: Pick<VehicleDocument, 'id' | 'storage_path'>,
) {
  check(await sb.from('vehicle_documents').delete().eq('id', doc.id));
  await sb.storage.from(DOCUMENT_BUCKET).remove([doc.storage_path]);
}

/** Lien de téléchargement temporaire (5 min par défaut). */
export async function documentUrl(
  sb: SupabaseClient,
  path: string,
  expiresIn = 300,
  download?: string,
) {
  return check(
    await sb.storage
      .from(DOCUMENT_BUCKET)
      .createSignedUrl(path, expiresIn, download ? { download } : undefined),
  )!.signedUrl;
}

// ─── Visites (phase 7) ──────────────────────────────────────────────
export type VisitItem = {
  id: string;
  item_key: string;
  step: string;
  label: string;
  position: number;
  source_ref: string | null;
  status: VisitItemStatus;
  note: string | null;
  photo_path: string | null;
  updated_by: string | null;
  updated_at: string | null;
};
export type Visit = {
  id: string;
  case_id: string;
  template_version: string;
  started_by: string | null;
  started_at: string;
  completed_at: string | null;
  visit_items: VisitItem[];
};

/** Dernière visite du dossier (en cours de préférence), points triés. */
export async function latestVisit(sb: SupabaseClient, caseId: string) {
  const v = check(
    await sb
      .from('visits')
      .select('id, case_id, template_version, started_by, started_at, completed_at, visit_items(*)')
      .eq('case_id', caseId)
      .order('completed_at', { ascending: false, nullsFirst: true })
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ) as Visit | null;
  if (v) v.visit_items.sort((a, b) => a.position - b.position);
  return v;
}

export async function startVisit(sb: SupabaseClient, caseId: string, items: VisitTemplateItem[]) {
  return check(
    await sb.rpc('start_visit', {
      p_case: caseId,
      p_template_version: VISIT_TEMPLATE_VERSION,
      p_items: items.map(({ key, step, label, source_ref }) => ({
        key,
        step,
        label,
        source_ref: source_ref ?? null,
      })),
    }),
  ) as string;
}

export async function setVisitItem(
  sb: SupabaseClient,
  itemId: string,
  status: VisitItemStatus,
  note: string | null,
  photoPath: string | null,
) {
  check(
    await sb.rpc('set_visit_item', {
      p_item: itemId,
      p_status: status,
      p_note: note,
      p_photo_path: photoPath,
    }),
  );
}

export async function setVisitCompleted(sb: SupabaseClient, visitId: string, completed: boolean) {
  check(await sb.rpc('set_visit_completed', { p_visit: visitId, p_completed: completed }));
}

/** Photo d'un point de visite : stockée avec les photos privées du dossier (sans ligne de galerie). */
export async function uploadVisitPhoto(
  sb: SupabaseClient,
  caseId: string,
  file: Blob | ArrayBuffer,
) {
  const path = `cases/${caseId}/visit-${crypto.randomUUID()}.jpg`;
  check(
    await sb.storage
      .from(PHOTO_BUCKET)
      .upload(path, file, { contentType: 'image/jpeg', upsert: false }),
  );
  return path;
}

// ─── Favoris, comparateur, partage (phase 8) ─────────────────────────
export async function setFavoriteNote(sb: SupabaseClient, caseId: string, note: string) {
  check(
    await sb
      .from('saved_cases')
      .update({ note: note.trim() || null })
      .eq('case_id', caseId),
  );
}

/** Données du comparateur : dossiers + types de documents fournis + nombre de points de vigilance sourcés. */
export async function compareData(sb: SupabaseClient, ids: string[]) {
  const cases = await listCases(sb, { ids, status: undefined, limit: 4 });
  const [docs, watch] = await Promise.all([
    sb.from('vehicle_documents').select('case_id, document_type').in('case_id', ids),
    Promise.all(cases.map((c) => knowledgeForCase(sb, c.id).catch(() => []))),
  ]);
  const byCase = (check(docs) ?? []) as { case_id: string; document_type: DocumentType }[];
  return cases.map((c, i) => ({
    ...c,
    documentTypes: [
      ...new Set(byCase.filter((d) => d.case_id === c.id).map((d) => d.document_type)),
    ],
    watch: (watch[i] ?? []).map((k) => ({
      id: k.id,
      title: k.title,
      severity: k.severity,
      match: k.match,
    })),
  }));
}

export type ShareLink = {
  id: string;
  case_id: string;
  sections: ShareSection[];
  label: string | null;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  view_count: number;
  last_viewed_at: string | null;
};

export async function listShareLinks(sb: SupabaseClient, caseId: string) {
  return (check(
    await sb
      .from('share_links')
      .select(
        'id, case_id, sections, label, expires_at, revoked_at, created_at, view_count, last_viewed_at',
      )
      .eq('case_id', caseId)
      .order('created_at', { ascending: false }),
  ) ?? []) as ShareLink[];
}

/** Le jeton n'est renvoyé qu'ici, une seule fois. */
export async function createShareLink(
  sb: SupabaseClient,
  caseId: string,
  sections: ShareSection[],
  days: number,
  label?: string,
) {
  const rows = check(
    await sb.rpc('create_share_link', {
      p_case: caseId,
      p_sections: sections,
      p_days: days,
      p_label: label ?? null,
    }),
  ) as {
    id: string;
    token: string;
    expires_at: string;
  }[];
  return rows[0]!;
}

export async function revokeShareLink(sb: SupabaseClient, id: string) {
  check(await sb.rpc('revoke_share_link', { p_id: id }));
}

export type SharedReport = {
  sections: ShareSection[];
  expires_at: string;
  label: string | null;
  vehicle: CaseValues;
  values?: CaseValues;
  provenance?: Partial<Record<CaseField, Provenance>>;
  analysis?: AnalysisReport | null;
  documents?: { document_type: DocumentType; document_date: string | null }[];
  visit?: {
    started_at: string;
    completed_at: string | null;
    items: {
      item_key: string;
      step: string;
      label: string;
      status: VisitItemStatus;
      note: string | null;
      updated_at: string | null;
    }[];
  };
};

/** Contenu d'un lien de partage (client anonyme suffisant). `null` = invalide, expiré ou révoqué. */
export async function getSharedReport(sb: SupabaseClient, token: string) {
  return (check(await sb.rpc('share_link_payload', { p_token: token })) ??
    null) as SharedReport | null;
}

// ─── Espace Pro (phase 9) ───────────────────────────────────────────
export type OrgStats = {
  period_days: number;
  cases: {
    active: number;
    draft: number;
    archived: number;
    incomplete: number;
    unassigned: number;
    created_period: number;
    by_tracking: Partial<Record<TrackingStatus, number>>;
  };
  analyses_period: number;
  visits_completed_period: number;
  documents_total: number;
  shares_active: number;
  members: {
    user_id: string;
    name: string;
    role: OrgRole;
    assigned: number;
    created: number;
    analyses: number;
    visits: number;
  }[];
};

export async function orgStats(sb: SupabaseClient, orgId: string, days = 30) {
  return check(await sb.rpc('org_stats', { p_org: orgId, p_days: days })) as OrgStats;
}

export async function assignCase(sb: SupabaseClient, caseId: string, userId: string | null) {
  check(await sb.rpc('assign_case', { p_case: caseId, p_user: userId }));
}

export async function updateOrganization(sb: SupabaseClient, orgId: string, name: string) {
  check(await sb.rpc('update_organization', { p_org: orgId, p_name: name }));
}

/** Liens de partage de l'organisation (visibles par owner/admin et par l'auteur via la RLS). */
export async function listOrgShareLinks(sb: SupabaseClient, orgId: string) {
  type Row = ShareLink & {
    vehicle_cases: { make: string | null; model: string | null; year: number | null } | null;
  };
  const { data, error } = await sb
    .from('share_links')
    .select(
      'id, case_id, sections, label, expires_at, revoked_at, created_at, view_count, last_viewed_at, vehicle_cases!inner(make, model, year, organization_id)',
    )
    .eq('vehicle_cases.organization_id', orgId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as unknown as Row[];
}

/** Import par lots de 4 ; chaque ligne passe par save_case (droits vérifiés côté base). */
export async function importCases(
  sb: SupabaseClient,
  orgId: string,
  rows: { line: number; values: Record<string, unknown> }[],
  sourceRef: string,
  onProgress?: (done: number) => void,
) {
  const failed: { line: number; code: string }[] = [];
  let done = 0;
  for (let i = 0; i < rows.length; i += 4) {
    await Promise.all(
      rows.slice(i, i + 4).map(async (r) => {
        const sources = Object.fromEntries(
          Object.keys(r.values).map((k) => [
            k,
            { source_type: 'user_input', source_ref: sourceRef },
          ]),
        );
        const { error } = await sb.rpc('save_case', {
          p_case_id: null,
          p_organization_id: orgId,
          p_values: r.values,
          p_sources: sources,
        });
        if (error) failed.push({ line: r.line, code: error.message });
        onProgress?.(++done);
      }),
    );
  }
  return { imported: rows.length - failed.length, failed };
}

// ─── Vues transverses : toutes les visites / tous les documents visibles ───
type CaseRef = {
  id: string;
  make: string | null;
  model: string | null;
  year: number | null;
  organization_id: string | null;
};

export async function listAllVisits(sb: SupabaseClient, limit = 100) {
  const { data, error } = await sb
    .from('visits')
    .select(
      'id, case_id, started_at, completed_at, visit_items(status), vehicle_cases!inner(id, make, model, year, organization_id, deleted_at)',
    )
    .is('vehicle_cases.deleted_at', null)
    .order('started_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as {
    id: string;
    case_id: string;
    started_at: string;
    completed_at: string | null;
    visit_items: { status: VisitItemStatus }[];
    vehicle_cases: CaseRef;
  }[];
}

export async function listAllDocuments(sb: SupabaseClient, limit = 200) {
  const { data, error } = await sb
    .from('vehicle_documents')
    .select(
      'id, case_id, storage_path, document_type, file_name, mime, size_bytes, document_date, comment, status, warning, uploaded_by, created_at, vehicle_cases!inner(id, make, model, year, organization_id, deleted_at)',
    )
    .is('vehicle_cases.deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as (VehicleDocument & { vehicle_cases: CaseRef })[];
}

/** Photo de couverture de chaque dossier (première photo extérieure, sinon la première) : URL signée temporaire. */
export async function caseCovers(
  sb: SupabaseClient,
  caseIds: string[],
  expiresIn = 600,
): Promise<Record<string, string>> {
  if (!caseIds.length) return {};
  const { data, error } = await sb
    .from('case_photos')
    .select('case_id, storage_path, kind, created_at')
    .in('case_id', caseIds.slice(0, 200))
    .order('created_at');
  if (error || !data) return {};
  const first = new Map<string, string>();
  for (const p of data as { case_id: string; storage_path: string; kind: string }[]) {
    if (!first.has(p.case_id) || p.kind === 'exterior') {
      if (!(first.has(p.case_id) && p.kind !== 'exterior')) first.set(p.case_id, p.storage_path);
    }
  }
  const urls = await signedPhotoUrls(sb, [...first.values()], expiresIn).catch(
    () => ({}) as Record<string, string>,
  );
  return Object.fromEntries(
    [...first].flatMap(([id, path]) => (urls[path] ? [[id, urls[path]]] : [])),
  );
}

// ─── Abonnements (phase 10) ─────────────────────────────────────────
export type Plan = {
  id: string;
  name: string;
  audience: 'individual' | 'organization';
  price_cents_month: number | null;
  currency: string;
  sort: number;
  limits: Partial<
    Record<
      | 'analyses_per_month'
      | 'vehicles'
      | 'members'
      | 'exports_per_month'
      | 'storage_mb'
      | 'photo_inspections_per_month',
      number | null
    >
  >;
  features: string[];
};
export type Entitlements = {
  plan_id: string;
  plan_name: string;
  limits: Plan['limits'];
  usage: { vehicles: number; analyses_per_month: number; members: number };
};
export type Subscription = {
  id: string;
  plan_id: string;
  provider: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};
export type Invoice = {
  id: string;
  amount_cents: number;
  currency: string;
  status: string;
  hosted_url: string | null;
  created_at: string;
};

export async function listPlans(sb: SupabaseClient) {
  return (check(
    await sb
      .from('plans')
      .select('id, name, audience, price_cents_month, currency, sort, limits, features')
      .order('sort'),
  ) ?? []) as Plan[];
}
export async function myEntitlements(sb: SupabaseClient, orgId?: string | null) {
  return check(await sb.rpc('my_entitlements', { p_org: orgId ?? null })) as Entitlements;
}
export async function currentSubscription(
  sb: SupabaseClient,
  ownerId: string,
  orgId?: string | null,
) {
  let q = sb
    .from('subscriptions')
    .select('id, plan_id, provider, status, current_period_end, cancel_at_period_end')
    .order('updated_at', { ascending: false })
    .limit(1);
  q = orgId ? q.eq('organization_id', orgId) : q.eq('user_id', ownerId);
  return (check(await q.maybeSingle()) ?? null) as Subscription | null;
}
export async function listInvoices(sb: SupabaseClient, ownerId: string, orgId?: string | null) {
  let q = sb
    .from('invoices')
    .select('id, amount_cents, currency, status, hosted_url, created_at')
    .order('created_at', { ascending: false })
    .limit(24);
  q = orgId ? q.eq('organization_id', orgId) : q.eq('user_id', ownerId);
  return (check(await q) ?? []) as Invoice[];
}
/** Démarre le paiement côté serveur ; renvoie l'URL de paiement (aucun droit accordé à ce stade). */
export async function startCheckout(endpoint: string, planId: string, orgId?: string | null) {
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan_id: planId, organization_id: orgId ?? null }),
  });
  const b = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!r.ok || !b.url)
    throw Object.assign(new Error(b.error ?? 'billing_failed'), {
      code: b.error ?? 'billing_failed',
    });
  return b.url;
}
export async function openBillingPortal(endpoint: string, orgId?: string | null) {
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ organization_id: orgId ?? null }),
  });
  const b = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!r.ok || !b.url)
    throw Object.assign(new Error(b.error ?? 'billing_failed'), {
      code: b.error ?? 'billing_failed',
    });
  return b.url;
}

// ─── Comptes pro vérifiés ───────────────────────────────────────────
export const ORG_DOC_BUCKET = 'org-documents';
export const ORG_MEDIA_BUCKET = 'org-media';
export type OrgProfile = {
  id: string;
  name: string;
  verification_status: 'unverified' | 'pending' | 'verified' | 'rejected';
  legal_name: string | null;
  siret: string | null;
  address: string | null;
  postal_code: string | null;
  city: string | null;
  website: string | null;
  phone_public: string | null;
  description: string | null;
  photo_path: string | null;
  public_slug: string | null;
  verification_submitted_at: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
};
const ORG_PROFILE_COLUMNS =
  'id, name, verification_status, legal_name, siret, address, postal_code, city, website, phone_public, description, photo_path, public_slug, verification_submitted_at, verified_at, rejection_reason';
export type OrgDocument = {
  id: string;
  organization_id: string;
  doc_type: 'kbis' | 'id_manager' | 'other';
  storage_path: string;
  file_name: string;
  mime: string;
  created_at: string;
};

export async function getOrgProfile(sb: SupabaseClient, orgId: string) {
  return check(
    await sb.from('organizations').select(ORG_PROFILE_COLUMNS).eq('id', orgId).maybeSingle(),
  ) as OrgProfile | null;
}
export async function updateOrgProfile(
  sb: SupabaseClient,
  orgId: string,
  profile: Record<string, unknown>,
) {
  check(await sb.rpc('update_org_profile', { p_org: orgId, p: profile }));
}
export async function listOrgDocuments(sb: SupabaseClient, orgId: string) {
  return (check(
    await sb
      .from('organization_documents')
      .select('id, organization_id, doc_type, storage_path, file_name, mime, created_at')
      .eq('organization_id', orgId)
      .order('created_at'),
  ) ?? []) as OrgDocument[];
}
export async function uploadOrgDocument(
  sb: SupabaseClient,
  orgId: string,
  file: Blob,
  meta: { mime: string; fileName: string; type: OrgDocument['doc_type'] },
) {
  if (!(DOCUMENT_MIME as readonly string[]).includes(meta.mime))
    throw Object.assign(new Error('document_type'), { code: 'document_type' });
  if (file.size > MAX_DOCUMENT_BYTES)
    throw Object.assign(new Error('document_too_large'), { code: 'document_too_large' });
  const ext = meta.mime === 'application/pdf' ? 'pdf' : meta.mime === 'image/png' ? 'png' : 'jpg';
  const path = `orgs/${orgId}/${crypto.randomUUID()}.${ext}`;
  check(await sb.storage.from(ORG_DOC_BUCKET).upload(path, file, { contentType: meta.mime }));
  const { error } = await sb.from('organization_documents').insert({
    organization_id: orgId,
    doc_type: meta.type,
    storage_path: path,
    file_name: meta.fileName.slice(0, 200),
    mime: meta.mime,
  });
  if (error) {
    await sb.storage.from(ORG_DOC_BUCKET).remove([path]);
    throw error;
  }
}
export async function deleteOrgDocument(
  sb: SupabaseClient,
  doc: Pick<OrgDocument, 'id' | 'storage_path'>,
) {
  check(await sb.from('organization_documents').delete().eq('id', doc.id));
  await sb.storage.from(ORG_DOC_BUCKET).remove([doc.storage_path]);
}
export async function orgDocumentUrl(sb: SupabaseClient, path: string) {
  return check(await sb.storage.from(ORG_DOC_BUCKET).createSignedUrl(path, 120))!.signedUrl;
}
/** Photo publique du garage (bucket public) : renvoie le chemin à enregistrer dans le profil. */
export async function uploadOrgPhoto(sb: SupabaseClient, orgId: string, file: Blob) {
  const path = `orgs/${orgId}/photo-${crypto.randomUUID()}.jpg`;
  check(await sb.storage.from(ORG_MEDIA_BUCKET).upload(path, file, { contentType: 'image/jpeg' }));
  return path;
}
export const orgPhotoUrl = (sb: SupabaseClient, path: string) =>
  sb.storage.from(ORG_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
export async function submitOrgVerification(sb: SupabaseClient, orgId: string) {
  check(await sb.rpc('submit_org_verification', { p_org: orgId }));
}
export async function pendingOrgVerifications(sb: SupabaseClient) {
  return (check(await sb.rpc('pending_org_verifications')) ?? []) as OrgProfile[];
}
export async function reviewOrgVerification(
  sb: SupabaseClient,
  orgId: string,
  decision: 'verified' | 'rejected',
  reason?: string,
) {
  check(
    await sb.rpc('review_org_verification', {
      p_org: orgId,
      p_decision: decision,
      p_reason: reason ?? null,
    }),
  );
}
export type PublicGarage = Omit<
  OrgProfile,
  'id' | 'verification_status' | 'public_slug' | 'verification_submitted_at' | 'rejection_reason'
>;
export async function getPublicGarage(sb: SupabaseClient, slug: string) {
  return (check(await sb.rpc('public_garage', { p_slug: slug })) ?? null) as PublicGarage | null;
}

// ─── Notifications, support, signalements, administration (phase 11) ───
export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};
export async function listNotifications(sb: SupabaseClient, limit = 50) {
  return (check(
    await sb
      .from('notifications')
      .select('id, type, title, body, link, read_at, created_at')
      .order('created_at', { ascending: false })
      .limit(limit),
  ) ?? []) as AppNotification[];
}
export async function unreadNotifications(sb: SupabaseClient) {
  const { count } = await sb
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  return count ?? 0;
}
export async function markNotificationsRead(sb: SupabaseClient, ids?: string[]) {
  let q = sb
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .is('read_at', null);
  if (ids) q = q.in('id', ids);
  check(await q);
}

export type Ticket = {
  id: string;
  user_id: string;
  case_id: string | null;
  category: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
};
export type TicketMessage = {
  id: string;
  ticket_id: string;
  author_id: string | null;
  body: string;
  internal: boolean;
  from_staff: boolean;
  created_at: string;
};
export async function listTickets(sb: SupabaseClient, o: { status?: string; limit?: number } = {}) {
  let q = sb
    .from('support_tickets')
    .select('id, user_id, case_id, category, subject, status, priority, created_at, updated_at')
    .order('updated_at', { ascending: false })
    .limit(o.limit ?? 100);
  if (o.status) q = q.eq('status', o.status);
  return (check(await q) ?? []) as Ticket[];
}
export async function getTicket(sb: SupabaseClient, id: string) {
  const t = check(
    await sb
      .from('support_tickets')
      .select('id, user_id, case_id, category, subject, status, priority, created_at, updated_at')
      .eq('id', id)
      .maybeSingle(),
  ) as Ticket | null;
  if (!t) return null;
  const messages = (check(
    await sb
      .from('support_messages')
      .select('id, ticket_id, author_id, body, internal, from_staff, created_at')
      .eq('ticket_id', id)
      .order('created_at'),
  ) ?? []) as TicketMessage[];
  return { ticket: t, messages };
}
export async function createTicket(
  sb: SupabaseClient,
  input: { category: string; subject: string; body: string; caseId?: string | null },
) {
  return check(
    await sb.rpc('create_ticket', {
      p_category: input.category,
      p_subject: input.subject,
      p_body: input.body,
      p_case: input.caseId ?? null,
    }),
  ) as string;
}
export async function replyTicket(sb: SupabaseClient, id: string, body: string, internal = false) {
  check(await sb.rpc('reply_ticket', { p_ticket: id, p_body: body, p_internal: internal }));
}
export async function setTicketStatus(
  sb: SupabaseClient,
  id: string,
  status: string,
  priority?: string,
) {
  check(
    await sb.rpc('set_ticket_status', {
      p_ticket: id,
      p_status: status,
      p_priority: priority ?? null,
    }),
  );
}
export async function supportCaseMetadata(sb: SupabaseClient, caseId: string) {
  return check(await sb.rpc('support_case_metadata', { p_case: caseId })) as Record<
    string,
    unknown
  > | null;
}

export type Report = {
  id: string;
  target_type: string;
  target_id: string | null;
  reason: string;
  message: string | null;
  status: string;
  resolution_note: string | null;
  created_at: string;
};
export async function createReport(
  sb: SupabaseClient,
  r: { target_type: string; target_id?: string | null; reason: string; message?: string },
) {
  check(
    await sb.from('reports').insert({
      target_type: r.target_type,
      target_id: r.target_id ?? null,
      reason: r.reason,
      message: r.message ?? null,
    }),
  );
}
export async function listReports(sb: SupabaseClient) {
  return (check(
    await sb
      .from('reports')
      .select('id, target_type, target_id, reason, message, status, resolution_note, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
  ) ?? []) as Report[];
}
export async function handleReport(sb: SupabaseClient, id: string, status: string, note: string) {
  check(await sb.rpc('handle_report', { p_report: id, p_status: status, p_note: note }));
}

export type AdminSearch = {
  users: {
    id: string;
    email: string;
    display_name: string | null;
    created_at: string;
    last_sign_in_at: string | null;
    suspended_at: string | null;
    suspension_reason: string | null;
    roles: string[] | null;
  }[];
  organizations: {
    id: string;
    name: string;
    status: string;
    verification_status: string;
    siret: string | null;
    created_at: string;
    members: number;
  }[];
};
export const adminSearch = async (sb: SupabaseClient, q: string) =>
  check(await sb.rpc('admin_search', { p_query: q })) as AdminSearch;
export const adminHealth = async (sb: SupabaseClient) =>
  check(await sb.rpc('admin_health')) as Record<string, unknown>;
export const adminAuditLogs = async (sb: SupabaseClient, limit = 100) =>
  (check(await sb.rpc('admin_audit_logs', { p_limit: limit })) ?? []) as {
    id: number;
    actor_id: string | null;
    organization_id: string | null;
    action: string;
    target_type: string | null;
    target_id: string | null;
    metadata: Record<string, unknown>;
    created_at: string;
  }[];
export async function adminCall(sb: SupabaseClient, fn: string, args: Record<string, unknown>) {
  const allowed = [
    'admin_set_user_suspension',
    'admin_set_org_suspension',
    'admin_set_platform_role',
    'admin_update_plan',
    'admin_set_adapter_status',
  ];
  if (!allowed.includes(fn)) throw new Error('forbidden');
  check(await sb.rpc(fn, args));
}

// ─── Liste d'attente des abonnements (bêta) ───
export async function myWaitlist(sb: SupabaseClient) {
  return (
    (check(await sb.from('waitlist_signups').select('plan_id')) ?? []) as { plan_id: string }[]
  ).map((r) => r.plan_id);
}
export async function setWaitlist(sb: SupabaseClient, planId: string, on: boolean) {
  if (on) check(await sb.from('waitlist_signups').insert({ plan_id: planId }));
  else check(await sb.from('waitlist_signups').delete().eq('plan_id', planId));
}

// ─── Relevé HistoVec (saisi ou lu sur captures du rapport partagé par le vendeur) ───
export type CaseHistovec = {
  case_id: string;
  data: Record<string, unknown>;
  source: 'user_input' | 'document_ai';
  updated_at: string;
};
export async function getHistovec(sb: SupabaseClient, caseId: string) {
  return (check(
    await sb
      .from('case_histovec')
      .select('case_id, data, source, updated_at')
      .eq('case_id', caseId)
      .maybeSingle(),
  ) ?? null) as CaseHistovec | null;
}
export async function saveHistovec(
  sb: SupabaseClient,
  caseId: string,
  data: Record<string, unknown>,
  source: 'user_input' | 'document_ai',
) {
  const existing = await getHistovec(sb, caseId);
  if (existing)
    check(
      await sb
        .from('case_histovec')
        .update({ data, source, updated_at: new Date().toISOString() })
        .eq('case_id', caseId),
    );
  else check(await sb.from('case_histovec').insert({ case_id: caseId, data, source }));
}
export async function deleteHistovec(sb: SupabaseClient, caseId: string) {
  check(await sb.from('case_histovec').delete().eq('case_id', caseId));
}
