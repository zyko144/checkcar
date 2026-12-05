-- ════════════════════════════════════════════════════════════════════
-- Phase 4 — Dossiers véhicules, provenance par champ (ADR-0008), photos privées,
-- favoris, adaptateurs d'annonces (ADR-0005, aucun scraping).
-- ════════════════════════════════════════════════════════════════════

create type public.case_status as enum ('draft', 'active', 'archived');
create type public.tracking_status as enum ('watching', 'visit_planned', 'negotiating', 'bought', 'dropped');
create type public.seller_type as enum ('private', 'professional');
create type public.fuel_type as enum ('petrol', 'diesel', 'hybrid', 'plugin_hybrid', 'electric', 'lpg', 'other');
create type public.gearbox_type as enum ('manual', 'automatic');
create type public.field_source as enum ('user_input', 'document', 'external_source', 'ai_inference');
create type public.photo_kind as enum ('exterior', 'interior', 'engine', 'defect', 'document', 'other');
create type public.adapter_kind as enum ('manual-entry', 'authorized-provider', 'user-supplied-data', 'url-reference');

-- ─── Adaptateurs d'annonces (configuration, lecture seule pour les utilisateurs) ───
create table public.listing_adapters (
  key text primary key,
  kind public.adapter_kind not null,
  label text not null,
  status text not null default 'disabled' check (status in ('active', 'disabled')),
  domains text[] not null default '{}',
  collection_rules text,
  verified_at timestamptz,
  last_test_at timestamptz,
  last_test_ok boolean
);
insert into public.listing_adapters (key, kind, label, status, collection_rules, verified_at) values
  ('manual-entry', 'manual-entry', 'Saisie manuelle', 'active', 'Toujours disponible.', now()),
  ('url-reference', 'url-reference', 'Référence d''URL', 'active', 'L''URL est conservée, aucune extraction.', now()),
  ('user-supplied-data', 'user-supplied-data', 'Données fournies par l''utilisateur', 'active', 'Texte collé ou captures fournis par l''utilisateur ; suggestions à confirmer.', now());
-- Aucun `authorized-provider` : à ajouter uniquement après accord contractuel / API autorisée.

-- ─── Dossiers ───────────────────────────────────────────────────────
create table public.vehicle_cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  assigned_to uuid references auth.users (id) on delete set null,
  make text check (char_length(make) <= 40),
  model text check (char_length(model) <= 60),
  generation text check (char_length(generation) <= 60),
  year smallint check (year between 1950 and 2100),
  first_registration_date date,
  trim text check (char_length(trim) <= 80),
  engine text check (char_length(engine) <= 80),
  fuel public.fuel_type,
  power_hp smallint check (power_hp between 1 and 2000),
  gearbox public.gearbox_type,
  mileage_km integer check (mileage_km between 0 and 2000000),
  price_eur integer check (price_eur between 0 and 10000000),
  seller_type public.seller_type,
  approx_location text check (char_length(approx_location) <= 80),
  source_url text check (source_url is null or (source_url ~ '^https?://' and char_length(source_url) <= 2000)),
  listing_adapter text references public.listing_adapters (key),
  private_notes text check (char_length(private_notes) <= 5000),
  status public.case_status not null default 'draft',
  tracking_status public.tracking_status not null default 'watching',
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    to_tsvector('simple', coalesce(make, '') || ' ' || coalesce(model, '') || ' ' || coalesce(generation, '') || ' ' || coalesce(trim, '') || ' ' || coalesce(engine, ''))
  ) stored,
  constraint vehicle_cases_single_owner check ((owner_id is null) <> (organization_id is null))
);
create index vehicle_cases_owner_idx on public.vehicle_cases (owner_id, updated_at desc) where deleted_at is null;
create index vehicle_cases_org_idx on public.vehicle_cases (organization_id, updated_at desc) where deleted_at is null;
create index vehicle_cases_search_idx on public.vehicle_cases using gin (search);
create trigger vehicle_cases_updated_at before update on public.vehicle_cases
  for each row execute function public.set_updated_at();

create table public.vehicle_field_sources (
  case_id uuid not null references public.vehicle_cases (id) on delete cascade,
  field_name text not null,
  source_type public.field_source not null,
  source_ref text check (char_length(source_ref) <= 300),
  verified_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (case_id, field_name)
);

create table public.case_photos (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.vehicle_cases (id) on delete cascade,
  storage_path text not null unique,
  kind public.photo_kind not null default 'other',
  uploaded_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (storage_path like 'cases/' || case_id::text || '/%')
);
create index case_photos_case_idx on public.case_photos (case_id);

create table public.saved_cases (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  case_id uuid not null references public.vehicle_cases (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, case_id)
);

-- ─── Droits sur un dossier ──────────────────────────────────────────
create function public.can_read_case(p_case uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vehicle_cases c
    where c.id = p_case and c.deleted_at is null
      and (c.owner_id = auth.uid() or (c.organization_id is not null and public.is_org_member(c.organization_id)))
  );
$$;

-- Personnel : propriétaire. Organisation : owner/admin, ou seller affecté au dossier. Viewer : jamais.
create function public.can_write_case(p_case uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vehicle_cases c
    where c.id = p_case and c.deleted_at is null
      and (
        c.owner_id = auth.uid()
        or (c.organization_id is not null and (
          public.is_org_member(c.organization_id, array['owner', 'admin']::public.org_role[])
          or (c.assigned_to = auth.uid() and public.is_org_member(c.organization_id, array['seller']::public.org_role[]))
        ))
      )
  );
$$;

-- ─── Création / modification avec provenance (transactionnelle) ─────
-- p_values  : { champ: valeur|null }  (seuls les champs listés ci-dessous sont pris en compte)
-- p_sources : { champ: { "source_type": "...", "source_ref": "..." } }  (défaut : user_input)
create function public.save_case(p_case_id uuid, p_organization_id uuid, p_values jsonb, p_sources jsonb default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  fields constant text[] := array['make', 'model', 'generation', 'year', 'first_registration_date', 'trim', 'engine', 'fuel',
    'power_hp', 'gearbox', 'mileage_km', 'price_eur', 'seller_type', 'approx_location', 'source_url', 'listing_adapter',
    'private_notes', 'status', 'tracking_status'];
  tracked constant text[] := array['make', 'model', 'generation', 'year', 'first_registration_date', 'trim', 'engine', 'fuel',
    'power_hp', 'gearbox', 'mileage_km', 'price_eur', 'seller_type', 'approx_location', 'source_url'];
  v jsonb := '{}';
  k text;
  cid uuid := p_case_id;
  src jsonb;
begin
  -- garde uniquement les champs autorisés
  for k in select jsonb_object_keys(coalesce(p_values, '{}')) loop
    if k = any (fields) then v := v || jsonb_build_object(k, p_values -> k); end if;
  end loop;

  if cid is null then
    if p_organization_id is not null
       and not public.is_org_member(p_organization_id, array['owner', 'admin', 'seller']::public.org_role[]) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    insert into public.vehicle_cases (
      owner_id, organization_id, created_by, assigned_to,
      make, model, generation, year, first_registration_date, trim, engine, fuel, power_hp, gearbox,
      mileage_km, price_eur, seller_type, approx_location, source_url, listing_adapter, private_notes, status, tracking_status)
    select
      case when p_organization_id is null then uid end, p_organization_id, uid,
      case when p_organization_id is not null then uid end,
      r.make, r.model, r.generation, r.year, r.first_registration_date, r.trim, r.engine, r.fuel, r.power_hp, r.gearbox,
      r.mileage_km, r.price_eur, r.seller_type, r.approx_location, r.source_url, coalesce(r.listing_adapter, 'manual-entry'),
      r.private_notes, coalesce(r.status, 'draft'), coalesce(r.tracking_status, 'watching')
    from jsonb_populate_record(null::public.vehicle_cases, v) r
    returning id into cid;
    perform public.log_audit('case.create', p_organization_id, 'vehicle_case', cid);
  else
    if not public.can_write_case(cid) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    update public.vehicle_cases c set
      make = r.make, model = r.model, generation = r.generation, year = r.year,
      first_registration_date = r.first_registration_date, trim = r.trim, engine = r.engine, fuel = r.fuel,
      power_hp = r.power_hp, gearbox = r.gearbox, mileage_km = r.mileage_km, price_eur = r.price_eur,
      seller_type = r.seller_type, approx_location = r.approx_location, source_url = r.source_url,
      listing_adapter = r.listing_adapter, private_notes = r.private_notes, status = r.status,
      tracking_status = r.tracking_status
    from jsonb_populate_record((select x from public.vehicle_cases x where x.id = cid), v) r
    where c.id = cid;
  end if;

  -- provenance : une ligne courante par champ suivi renseigné ; supprimée si le champ est vidé
  for k in select jsonb_object_keys(v) loop
    continue when not (k = any (tracked));
    if jsonb_typeof(v -> k) = 'null' or (jsonb_typeof(v -> k) = 'string' and btrim(v ->> k) = '') then
      delete from public.vehicle_field_sources where case_id = cid and field_name = k;
    else
      src := coalesce(p_sources -> k, '{}');
      insert into public.vehicle_field_sources (case_id, field_name, source_type, source_ref, updated_by)
      values (cid, k, coalesce((src ->> 'source_type')::public.field_source, 'user_input'), left(src ->> 'source_ref', 300), uid)
      on conflict (case_id, field_name) do update
        set source_type = excluded.source_type, source_ref = excluded.source_ref,
            updated_by = excluded.updated_by, updated_at = now(), verified_at = null;
    end if;
  end loop;
  return cid;
end $$;

create function public.delete_case(p_case_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
begin
  perform public.require_user();
  select organization_id into org from public.vehicle_cases where id = p_case_id and deleted_at is null;
  -- suppression : propriétaire du dossier personnel, ou owner/admin de l'organisation
  if not exists (
    select 1 from public.vehicle_cases c where c.id = p_case_id and c.deleted_at is null
      and (c.owner_id = auth.uid() or (c.organization_id is not null
           and public.is_org_member(c.organization_id, array['owner', 'admin']::public.org_role[])))
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.vehicle_cases set deleted_at = now() where id = p_case_id;
  perform public.log_audit('case.delete', org, 'vehicle_case', p_case_id);
end $$;

-- ─── RLS ────────────────────────────────────────────────────────────
alter table public.listing_adapters enable row level security;
alter table public.vehicle_cases enable row level security;
alter table public.vehicle_field_sources enable row level security;
alter table public.case_photos enable row level security;
alter table public.saved_cases enable row level security;

create policy listing_adapters_select on public.listing_adapters for select to authenticated using (true);

create policy vehicle_cases_select on public.vehicle_cases for select to authenticated
  using (deleted_at is null and (owner_id = auth.uid()
         or (organization_id is not null and public.is_org_member(organization_id))));

create policy vehicle_field_sources_select on public.vehicle_field_sources for select to authenticated
  using (public.can_read_case(case_id));

create policy case_photos_select on public.case_photos for select to authenticated
  using (public.can_read_case(case_id));
create policy case_photos_insert on public.case_photos for insert to authenticated
  with check (public.can_write_case(case_id) and uploaded_by = auth.uid());
create policy case_photos_delete on public.case_photos for delete to authenticated
  using (public.can_write_case(case_id));

create policy saved_cases_select on public.saved_cases for select to authenticated
  using (user_id = auth.uid());
create policy saved_cases_insert on public.saved_cases for insert to authenticated
  with check (user_id = auth.uid() and public.can_read_case(case_id));
create policy saved_cases_delete on public.saved_cases for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.listing_adapters, public.vehicle_cases, public.vehicle_field_sources,
  public.case_photos, public.saved_cases from anon, authenticated;
grant select on public.listing_adapters, public.vehicle_cases, public.vehicle_field_sources,
  public.case_photos, public.saved_cases to authenticated;
grant insert (case_id, storage_path, kind) on public.case_photos to authenticated;
grant delete on public.case_photos to authenticated;
grant insert (case_id) on public.saved_cases to authenticated;
grant delete on public.saved_cases to authenticated;

revoke execute on function public.can_read_case(uuid), public.can_write_case(uuid),
  public.save_case(uuid, uuid, jsonb, jsonb), public.delete_case(uuid) from public, anon;
grant execute on function public.can_read_case(uuid), public.can_write_case(uuid),
  public.save_case(uuid, uuid, jsonb, jsonb), public.delete_case(uuid) to authenticated;

-- ─── Stockage privé des photos : cases/{case_id}/{fichier} ──────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-photos', 'case-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy case_photos_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'case-photos' and (storage.foldername(name))[1] = 'cases'
         and public.can_read_case(((storage.foldername(name))[2])::uuid));
create policy case_photos_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'case-photos' and (storage.foldername(name))[1] = 'cases'
              and public.can_write_case(((storage.foldername(name))[2])::uuid));
create policy case_photos_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'case-photos' and (storage.foldername(name))[1] = 'cases'
         and public.can_write_case(((storage.foldername(name))[2])::uuid));
