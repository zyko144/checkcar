-- ════════════════════════════════════════════════════════════════════
-- Phase 9 — Espace Pro : affectation des dossiers, paramètres, statistiques (ADR-0014)
-- L'organisation n'est jamais déduite d'un identifiant fourni par le client : chaque fonction
-- vérifie l'appartenance ACTIVE et le rôle de auth.uid().
-- ════════════════════════════════════════════════════════════════════

-- Affecte un dossier d'organisation à un membre actif (owner/admin uniquement). p_user null = désaffecter.
create function public.assign_case(p_case uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
begin
  perform public.require_user();
  select organization_id into org from public.vehicle_cases where id = p_case and deleted_at is null;
  if org is null or not public.is_org_member(org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user is not null and not exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = p_user and status = 'active' and role in ('owner', 'admin', 'seller')
  ) then
    raise exception 'invalid_assignee' using errcode = '22023';
  end if;
  update public.vehicle_cases set assigned_to = p_user where id = p_case;
  perform public.log_audit('case.assign', org, 'vehicle_case', p_case, jsonb_build_object('assigned_to', p_user));
end $$;

create function public.update_organization(p_org uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.is_org_member(p_org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 80 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  update public.organizations set name = btrim(p_name) where id = p_org;
  perform public.log_audit('org.update', p_org, 'organization', p_org);
end $$;

-- Indicateurs de l'organisation (tout membre actif). Uniquement des comptes, jamais de contenu.
-- « Incomplet » = au moins un champ minimum du cahier manquant (marque, modèle, année, kilométrage, prix).
create function public.org_stats(p_org uuid, p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
begin
  if not public.is_org_member(p_org) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'period_days', least(greatest(p_days, 1), 365),
    'cases', (select jsonb_build_object(
        'active', count(*) filter (where status = 'active'),
        'draft', count(*) filter (where status = 'draft'),
        'archived', count(*) filter (where status = 'archived'),
        'incomplete', count(*) filter (where status <> 'archived' and (make is null or model is null or year is null or mileage_km is null or price_eur is null)),
        'unassigned', count(*) filter (where status <> 'archived' and assigned_to is null),
        'created_period', count(*) filter (where created_at >= since),
        'by_tracking', coalesce((select jsonb_object_agg(t, n) from (
            select tracking_status::text t, count(*) n from public.vehicle_cases
            where organization_id = p_org and deleted_at is null and status <> 'archived' group by 1) x), '{}'))
      from public.vehicle_cases where organization_id = p_org and deleted_at is null),
    'analyses_period', (select count(*) from public.analysis_runs a join public.vehicle_cases c on c.id = a.case_id
      where c.organization_id = p_org and a.status = 'succeeded' and a.started_at >= since),
    'visits_completed_period', (select count(*) from public.visits v join public.vehicle_cases c on c.id = v.case_id
      where c.organization_id = p_org and v.completed_at >= since),
    'documents_total', (select count(*) from public.vehicle_documents d join public.vehicle_cases c on c.id = d.case_id
      where c.organization_id = p_org and c.deleted_at is null),
    'shares_active', (select count(*) from public.share_links s join public.vehicle_cases c on c.id = s.case_id
      where c.organization_id = p_org and s.revoked_at is null and s.expires_at > now()),
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'name', coalesce(nullif(p.display_name, ''), 'Membre'), 'role', m.role,
        'assigned', (select count(*) from public.vehicle_cases c where c.organization_id = p_org and c.assigned_to = m.user_id and c.deleted_at is null and c.status <> 'archived'),
        'created', (select count(*) from public.vehicle_cases c where c.organization_id = p_org and c.created_by = m.user_id and c.created_at >= since),
        'analyses', (select count(*) from public.analysis_runs a join public.vehicle_cases c on c.id = a.case_id
           where c.organization_id = p_org and a.requested_by = m.user_id and a.status = 'succeeded' and a.started_at >= since),
        'visits', (select count(*) from public.visits v join public.vehicle_cases c on c.id = v.case_id
           where c.organization_id = p_org and v.started_by = m.user_id and v.started_at >= since)
      ) order by m.role, p.display_name), '[]')
      from public.organization_members m left join public.profiles p on p.id = m.user_id
      where m.organization_id = p_org and m.status = 'active')
  );
end $$;

revoke execute on function public.assign_case(uuid, uuid), public.update_organization(uuid, text), public.org_stats(uuid, int) from public, anon;
grant execute on function public.assign_case(uuid, uuid), public.update_organization(uuid, text), public.org_stats(uuid, int) to authenticated;
