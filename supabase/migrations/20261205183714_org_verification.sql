-- ════════════════════════════════════════════════════════════════════
-- Vérification des comptes professionnels + fiche publique du garage (ADR-0017)
-- Une organisation fournit SIRET, raison sociale et justificatifs (Kbis…) ; un admin CheckCar valide ou refuse.
-- Seules les organisations vérifiées ont une fiche publique et peuvent souscrire une offre Pro.
-- ════════════════════════════════════════════════════════════════════

create type public.org_verification_status as enum ('unverified', 'pending', 'verified', 'rejected');

alter table public.organizations
  add column verification_status public.org_verification_status not null default 'unverified',
  add column legal_name text check (char_length(legal_name) <= 120),
  add column siret text check (siret ~ '^[0-9]{14}$'),
  add column address text check (char_length(address) <= 160),
  add column postal_code text check (postal_code ~ '^[0-9]{5}$'),
  add column city text check (char_length(city) <= 80),
  add column website text check (website is null or (website ~ '^https?://' and char_length(website) <= 300)),
  add column phone_public text check (char_length(phone_public) <= 30),
  add column description text check (char_length(description) <= 1500),
  add column photo_path text,
  add column public_slug text unique check (public_slug ~ '^[a-z0-9-]{3,60}$'),
  add column verification_submitted_at timestamptz,
  add column verified_at timestamptz,
  add column verified_by uuid references auth.users (id) on delete set null,
  add column rejection_reason text check (char_length(rejection_reason) <= 500);

-- Justificatifs : privés (org owner/admin + équipe plateforme), jamais publics.
create table public.organization_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  doc_type text not null check (doc_type in ('kbis', 'id_manager', 'other')),
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) <= 200),
  mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
  uploaded_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (storage_path like 'orgs/' || organization_id::text || '/%')
);
alter table public.organization_documents enable row level security;
create policy org_documents_select on public.organization_documents for select to authenticated
  using (public.is_org_member(organization_id, array['owner', 'admin']::public.org_role[]) or public.has_platform_role('admin') or public.has_platform_role('support'));
create policy org_documents_insert on public.organization_documents for insert to authenticated
  with check (public.is_org_member(organization_id, array['owner', 'admin']::public.org_role[]) and uploaded_by = auth.uid());
create policy org_documents_delete on public.organization_documents for delete to authenticated
  using (public.is_org_member(organization_id, array['owner', 'admin']::public.org_role[]));
revoke all on public.organization_documents from anon, authenticated;
grant select, delete on public.organization_documents to authenticated;
grant insert (organization_id, doc_type, storage_path, file_name, mime) on public.organization_documents to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('org-documents', 'org-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']),
       ('org-media', 'org-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy org_documents_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'org-documents' and (storage.foldername(name))[1] = 'orgs'
         and (public.is_org_member(((storage.foldername(name))[2])::uuid, array['owner', 'admin']::public.org_role[])
              or public.has_platform_role('admin') or public.has_platform_role('support')));
create policy org_documents_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'org-documents' and (storage.foldername(name))[1] = 'orgs'
              and public.is_org_member(((storage.foldername(name))[2])::uuid, array['owner', 'admin']::public.org_role[]));
create policy org_documents_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'org-documents' and (storage.foldername(name))[1] = 'orgs'
         and public.is_org_member(((storage.foldername(name))[2])::uuid, array['owner', 'admin']::public.org_role[]));
-- photos publiques du garage : lecture publique (bucket public), écriture par owner/admin
create policy org_media_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'org-media' and (storage.foldername(name))[1] = 'orgs'
              and public.is_org_member(((storage.foldername(name))[2])::uuid, array['owner', 'admin']::public.org_role[]));
create policy org_media_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'org-media' and (storage.foldername(name))[1] = 'orgs'
         and public.is_org_member(((storage.foldername(name))[2])::uuid, array['owner', 'admin']::public.org_role[]));

-- Contrôle de clé du SIRET (Luhn ; exception La Poste : somme des chiffres multiple de 5).
create function public.siret_valid(s text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  total int := 0;
  d int;
  i int;
begin
  if s is null or s !~ '^[0-9]{14}$' then return false; end if;
  if left(s, 9) = '356000000' then
    select sum(substr(s, k, 1)::int) into total from generate_series(1, 14) k;
    return total % 5 = 0;
  end if;
  for i in 1..14 loop
    d := substr(s, i, 1)::int;
    if i % 2 = 1 then d := d * 2; if d > 9 then d := d - 9; end if; end if;
    total := total + d;
  end loop;
  return total % 10 = 0;
end $$;

-- Profil public du garage (owner/admin). Les données légales sont figées une fois vérifiées.
create function public.update_org_profile(p_org uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.organizations;
  slug text;
begin
  perform public.require_user();
  if not public.is_org_member(p_org, array['owner', 'admin']::public.org_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into o from public.organizations where id = p_org;
  if o.verification_status in ('pending', 'verified') and (
       (p ? 'siret' and (p ->> 'siret') is distinct from o.siret) or (p ? 'legal_name' and (p ->> 'legal_name') is distinct from o.legal_name)) then
    raise exception 'legal_locked' using errcode = 'P0001';
  end if;
  if p ? 'siret' and nullif(p ->> 'siret', '') is not null and not public.siret_valid(p ->> 'siret') then
    raise exception 'invalid_siret' using errcode = '22023';
  end if;
  if p ? 'photo_path' and nullif(p ->> 'photo_path', '') is not null and (p ->> 'photo_path') not like 'orgs/' || p_org::text || '/%' then
    raise exception 'invalid_photo' using errcode = '22023';
  end if;
  slug := coalesce(o.public_slug, left(trim(both '-' from regexp_replace(lower(translate(o.name, 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc')), '[^a-z0-9]+', '-', 'g')), 48) || '-' || left(p_org::text, 6));
  update public.organizations set
    legal_name = case when p ? 'legal_name' then nullif(btrim(p ->> 'legal_name'), '') else legal_name end,
    siret = case when p ? 'siret' then nullif(p ->> 'siret', '') else siret end,
    address = case when p ? 'address' then nullif(btrim(p ->> 'address'), '') else address end,
    postal_code = case when p ? 'postal_code' then nullif(p ->> 'postal_code', '') else postal_code end,
    city = case when p ? 'city' then nullif(btrim(p ->> 'city'), '') else city end,
    website = case when p ? 'website' then nullif(btrim(p ->> 'website'), '') else website end,
    phone_public = case when p ? 'phone_public' then nullif(btrim(p ->> 'phone_public'), '') else phone_public end,
    description = case when p ? 'description' then nullif(btrim(p ->> 'description'), '') else description end,
    photo_path = case when p ? 'photo_path' then nullif(p ->> 'photo_path', '') else photo_path end,
    public_slug = slug,
    updated_at = now()
  where id = p_org;
  perform public.log_audit('org.profile_update', p_org, 'organization', p_org);
end $$;

-- Demande de vérification : SIRET valide, raison sociale, adresse et au moins un Kbis.
create function public.submit_org_verification(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.organizations;
begin
  perform public.require_user();
  if not public.is_org_member(p_org, array['owner', 'admin']::public.org_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into o from public.organizations where id = p_org;
  if o.verification_status = 'verified' then raise exception 'already_verified' using errcode = 'P0001'; end if;
  if not public.siret_valid(o.siret) or o.legal_name is null or o.address is null or o.postal_code is null or o.city is null then
    raise exception 'verification_incomplete' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.organization_documents where organization_id = p_org and doc_type = 'kbis') then
    raise exception 'kbis_required' using errcode = 'P0001';
  end if;
  update public.organizations set verification_status = 'pending', verification_submitted_at = now(), rejection_reason = null where id = p_org;
  perform public.log_audit('org.verification_submitted', p_org, 'organization', p_org);
end $$;

-- Décision de l'équipe CheckCar (admin / support).
create function public.review_org_verification(p_org uuid, p_decision public.org_verification_status, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not (public.has_platform_role('admin') or public.has_platform_role('support')) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('verified', 'rejected') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  if p_decision = 'rejected' and char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  update public.organizations set verification_status = p_decision,
    verified_at = case when p_decision = 'verified' then now() end,
    verified_by = auth.uid(),
    rejection_reason = case when p_decision = 'rejected' then btrim(p_reason) end
  where id = p_org and verification_status = 'pending';
  if not found then raise exception 'not_pending' using errcode = 'P0001'; end if;
  perform public.log_audit('org.verification_' || p_decision::text, p_org, 'organization', p_org, jsonb_build_object('reason', p_reason));
end $$;

-- Organisations à examiner (équipe plateforme).
create function public.pending_org_verifications() returns setof public.organizations
language sql stable security definer set search_path = '' as $$
  select o.* from public.organizations o
  where (public.has_platform_role('admin') or public.has_platform_role('support')) and o.verification_status = 'pending'
  order by o.verification_submitted_at;
$$;

-- Fiche publique : uniquement les champs publics d'un garage vérifié (accessible sans compte).
create function public.public_garage(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', o.name, 'legal_name', o.legal_name, 'address', o.address, 'postal_code', o.postal_code, 'city', o.city,
    'website', o.website, 'phone_public', o.phone_public, 'description', o.description, 'photo_path', o.photo_path,
    'verified_at', o.verified_at, 'siret', o.siret)
  from public.organizations o
  where o.public_slug = p_slug and o.verification_status = 'verified' and o.status = 'active';
$$;

-- Les offres Pro payantes exigent une organisation vérifiée.
create function public.org_is_verified(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organizations where id = p_org and verification_status = 'verified');
$$;

revoke execute on function public.siret_valid(text), public.update_org_profile(uuid, jsonb), public.submit_org_verification(uuid),
  public.review_org_verification(uuid, public.org_verification_status, text), public.pending_org_verifications(),
  public.public_garage(text), public.org_is_verified(uuid) from public, anon;
grant execute on function public.update_org_profile(uuid, jsonb), public.submit_org_verification(uuid),
  public.review_org_verification(uuid, public.org_verification_status, text), public.pending_org_verifications(), public.org_is_verified(uuid) to authenticated;
grant execute on function public.public_garage(text) to anon, authenticated;
grant execute on function public.siret_valid(text) to authenticated, service_role;
grant execute on function public.org_is_verified(uuid) to service_role;
