/* eslint-disable @typescript-eslint/no-explicit-any -- constructeur de requête générique */
import type { SupabaseClient } from '@supabase/supabase-js';

const ids = (rows: { id: string }[] | null) => (rows ?? []).map((r) => r.id);
const NONE = ['00000000-0000-0000-0000-000000000000'];

/**
 * Export RGPD : données personnelles de l'appelant, lues avec SON client (RLS appliquée).
 * Seuls les dossiers personnels sont inclus ; les dossiers d'entreprise appartiennent à l'organisation.
 */
export async function buildExport(sb: SupabaseClient, userId: string) {
  const q = async (table: string, cols: string, f: (b: any) => any) =>
    (await f(sb.from(table).select(cols))).data ?? [];
  const cases = (await sb.from('vehicle_cases').select('*').eq('owner_id', userId)).data ?? [];
  const caseIds = ids(cases).length ? ids(cases) : NONE;
  const visits = await q('visits', '*', (b) => b.in('case_id', caseIds));
  const tickets = await q(
    'support_tickets',
    'id, category, subject, status, case_id, created_at, updated_at',
    (b) => b.eq('user_id', userId),
  );
  const ticketIds = ids(tickets).length ? ids(tickets) : NONE;
  const [
    profile,
    sources,
    photos,
    documents,
    visitItems,
    analyses,
    saved,
    shares,
    notifications,
    messages,
    reports,
    subscriptions,
    invoices,
    memberships,
    requests,
  ] = await Promise.all([
    q('profiles', '*', (b) => b.eq('id', userId)),
    q('vehicle_field_sources', '*', (b) => b.in('case_id', caseIds)),
    q('case_photos', '*', (b) => b.in('case_id', caseIds)),
    q('vehicle_documents', '*', (b) => b.in('case_id', caseIds)),
    q('visit_items', '*', (b) => b.in('visit_id', ids(visits).length ? ids(visits) : NONE)),
    q('analysis_runs', '*', (b) => b.in('case_id', caseIds)),
    q('saved_cases', '*', (b) => b.eq('user_id', userId)),
    q(
      'share_links',
      'id, case_id, sections, label, expires_at, revoked_at, created_at, view_count',
      (b) => b.in('case_id', caseIds),
    ),
    q('notifications', '*', (b) => b.eq('user_id', userId)),
    q('support_messages', 'ticket_id, body, from_staff, created_at', (b) =>
      b.in('ticket_id', ticketIds).eq('internal', false),
    ),
    q('reports', 'target_type, target_id, reason, message, status, created_at', (b) =>
      b.eq('reporter_id', userId),
    ),
    q(
      'subscriptions',
      'plan_id, status, current_period_end, cancel_at_period_end, created_at',
      (b) => b.eq('user_id', userId),
    ),
    q('invoices', 'amount_cents, currency, status, hosted_url, period_end, created_at', (b) =>
      b.eq('user_id', userId),
    ),
    q('organization_members', '*', (b) => b.eq('user_id', userId)),
    q('data_requests', '*', (b) => b.eq('user_id', userId)),
  ]);
  return {
    generated_at: new Date().toISOString(),
    notice:
      'Export RGPD CheckCar. Les fichiers (photos, documents) restent téléchargeables depuis l’application tant que le compte existe.',
    profile: profile[0] ?? null,
    vehicle_cases: cases,
    vehicle_field_sources: sources,
    case_photos: photos,
    vehicle_documents: documents,
    visits,
    visit_items: visitItems,
    analysis_runs: analyses,
    saved_cases: saved,
    share_links: shares,
    notifications,
    support_tickets: tickets,
    support_messages: messages,
    reports,
    subscriptions,
    invoices,
    organization_memberships: memberships,
    data_requests: requests,
  };
}

/**
 * Suppression définitive d'un compte (client service, appelée par un administrateur).
 * Refus si l'utilisateur est seul propriétaire d'une organisation qui a d'autres membres.
 * Supprime les fichiers des dossiers personnels, les organisations dont il est l'unique membre, puis le compte Auth (cascade en base).
 */
export async function deleteAccount(admin: SupabaseClient, userId: string) {
  const { data: owned } = await admin
    .from('organization_members')
    .select('organization_id')
    .eq('user_id', userId)
    .eq('role', 'owner')
    .eq('status', 'active');
  const soloOrgs: string[] = [];
  for (const { organization_id } of owned ?? []) {
    const { data: members } = await admin
      .from('organization_members')
      .select('user_id, role')
      .eq('organization_id', organization_id)
      .eq('status', 'active');
    const others = (members ?? []).filter((m) => m.user_id !== userId);
    if (others.length === 0) soloOrgs.push(organization_id);
    else if (!others.some((m) => m.role === 'owner')) throw new Error('last_owner');
  }

  const caseIds = ids((await admin.from('vehicle_cases').select('id').eq('owner_id', userId)).data);
  const orgCaseIds = soloOrgs.length
    ? ids((await admin.from('vehicle_cases').select('id').in('organization_id', soloOrgs)).data)
    : [];
  const all = [...caseIds, ...orgCaseIds];
  if (all.length) {
    const visitIds = ids((await admin.from('visits').select('id').in('case_id', all)).data);
    const [photos, docs, visitPhotos] = await Promise.all([
      admin.from('case_photos').select('storage_path').in('case_id', all),
      admin.from('vehicle_documents').select('storage_path').in('case_id', all),
      visitIds.length
        ? admin
            .from('visit_items')
            .select('photo_path')
            .in('visit_id', visitIds)
            .not('photo_path', 'is', null)
        : Promise.resolve({ data: [] }),
    ]);
    const photoPaths = [
      ...(photos.data ?? []).map((p) => p.storage_path),
      ...((visitPhotos.data ?? []) as { photo_path: string }[]).map((p) => p.photo_path),
    ];
    for (let i = 0; i < photoPaths.length; i += 100)
      await admin.storage.from('case-photos').remove(photoPaths.slice(i, i + 100));
    const docPaths = (docs.data ?? []).map((d) => d.storage_path);
    for (let i = 0; i < docPaths.length; i += 100)
      await admin.storage.from('case-documents').remove(docPaths.slice(i, i + 100));
  }
  if (soloOrgs.length) {
    const { data: orgDocs } = await admin
      .from('organization_documents')
      .select('storage_path')
      .in('organization_id', soloOrgs);
    if (orgDocs?.length)
      await admin.storage.from('org-documents').remove(orgDocs.map((d) => d.storage_path));
    const { data: orgs } = await admin
      .from('organizations')
      .select('photo_path')
      .in('id', soloOrgs)
      .not('photo_path', 'is', null);
    if (orgs?.length)
      await admin.storage.from('org-media').remove(orgs.map((o) => o.photo_path as string));
    const { error } = await admin.from('organizations').delete().in('id', soloOrgs);
    if (error) throw error;
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
  return { cases: all.length, organizations: soloOrgs.length };
}
