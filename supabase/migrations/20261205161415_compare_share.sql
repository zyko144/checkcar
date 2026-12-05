-- ════════════════════════════════════════════════════════════════════
-- Phase 8 — Favoris (note privée), liens de partage sécurisés (ADR-0013)
-- ════════════════════════════════════════════════════════════════════

-- Note privée par utilisateur sur un favori (jamais visible des autres membres, jamais partagée)
alter table public.saved_cases add column note text check (char_length(note) <= 1000);
create policy saved_cases_update on public.saved_cases for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant update (note) on public.saved_cases to authenticated;

-- ─── Liens de partage ───────────────────────────────────────────────
-- Le jeton n'est jamais stocké : seule son empreinte SHA-256. Sections choisies par l'auteur.
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.vehicle_cases (id) on delete cascade,
  token_hash text not null unique,
  sections text[] not null check (cardinality(sections) between 1 and 4 and sections <@ array['vehicle', 'analysis', 'documents', 'visit']),
  label text check (char_length(label) <= 80),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  view_count int not null default 0,
  last_viewed_at timestamptz
);
create index share_links_case_idx on public.share_links (case_id, created_at desc);

alter table public.share_links enable row level security;
create policy share_links_select on public.share_links for select to authenticated using (public.can_write_case(case_id));
revoke all on public.share_links from anon, authenticated;
grant select (id, case_id, sections, label, expires_at, revoked_at, created_by, created_at, view_count, last_viewed_at) on public.share_links to authenticated;

-- Crée un lien ; renvoie le jeton en clair UNE seule fois.
create function public.create_share_link(p_case uuid, p_sections text[], p_days int, p_label text default null)
returns table (id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  t text;
  lid uuid;
  exp timestamptz;
  org uuid;
begin
  if not public.can_write_case(p_case) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days not between 1 and 30 then raise exception 'invalid_expiry' using errcode = '22023'; end if;
  t := translate(encode(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()), 'base64'), '+/=', '-_');
  exp := now() + make_interval(days => p_days);
  insert into public.share_links (case_id, token_hash, sections, label, expires_at, created_by)
  values (p_case, encode(sha256(convert_to(t, 'UTF8')), 'hex'), (select array_agg(distinct s order by s) from unnest(p_sections) s),
          nullif(btrim(left(p_label, 80)), ''), exp, auth.uid())
  returning share_links.id into lid;
  select organization_id into org from public.vehicle_cases where vehicle_cases.id = p_case;
  perform public.log_audit('share_link.created', org, 'share_link', lid,
    jsonb_build_object('case_id', p_case, 'sections', p_sections, 'expires_at', exp));
  return query select lid, t, exp;
end $$;

create function public.revoke_share_link(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cid uuid;
  org uuid;
begin
  select l.case_id, c.organization_id into cid, org from public.share_links l join public.vehicle_cases c on c.id = l.case_id where l.id = p_id;
  if cid is null or not public.can_write_case(cid) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.share_links set revoked_at = coalesce(revoked_at, now()) where id = p_id;
  perform public.log_audit('share_link.revoked', org, 'share_link', p_id, jsonb_build_object('case_id', cid));
end $$;

/**
 * Contenu d'un lien de partage, sans authentification : UNIQUEMENT les sections choisies,
 * jamais les notes privées, les noms de fichiers, les auteurs, l'URL de l'annonce ni les identifiants internes.
 * Exception volontaire à « anon n'a aucun droit » : cette seule fonction, en lecture, bornée par le jeton.
 */
create function public.share_link_payload(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  l public.share_links;
  c public.vehicle_cases;
  out jsonb;
  vid uuid;
begin
  if p_token is null or char_length(p_token) not between 30 and 60 then return null; end if;
  select * into l from public.share_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if l.id is null or l.revoked_at is not null or l.expires_at < now() then return null; end if;
  select * into c from public.vehicle_cases where id = l.case_id and deleted_at is null;
  if c.id is null then return null; end if;
  update public.share_links set view_count = view_count + 1, last_viewed_at = now() where id = l.id;

  out := jsonb_build_object('sections', to_jsonb(l.sections), 'expires_at', l.expires_at, 'label', l.label,
    'vehicle', jsonb_strip_nulls(jsonb_build_object('make', c.make, 'model', c.model, 'generation', c.generation, 'year', c.year,
      'trim', c.trim, 'engine', c.engine, 'fuel', c.fuel, 'gearbox', c.gearbox)));
  if 'vehicle' = any (l.sections) then
    out := out || jsonb_build_object(
      'values', jsonb_strip_nulls(jsonb_build_object('make', c.make, 'model', c.model, 'generation', c.generation, 'year', c.year,
        'first_registration_date', c.first_registration_date, 'trim', c.trim, 'engine', c.engine, 'fuel', c.fuel, 'power_hp', c.power_hp,
        'gearbox', c.gearbox, 'mileage_km', c.mileage_km, 'price_eur', c.price_eur, 'seller_type', c.seller_type, 'approx_location', c.approx_location)),
      'provenance', coalesce((select jsonb_object_agg(field_name, source_type) from public.vehicle_field_sources
        where case_id = c.id and field_name <> 'source_url'), '{}'));
  end if;
  if 'analysis' = any (l.sections) then
    out := out || jsonb_build_object('analysis', (select result from public.analysis_runs
      where case_id = c.id and status = 'succeeded' order by started_at desc limit 1));
  end if;
  if 'documents' = any (l.sections) then
    out := out || jsonb_build_object('documents', coalesce((select jsonb_agg(jsonb_build_object('document_type', document_type, 'document_date', document_date) order by created_at)
      from public.vehicle_documents where case_id = c.id), '[]'));
  end if;
  if 'visit' = any (l.sections) then
    select id into vid from public.visits where case_id = c.id order by completed_at desc nulls first, started_at desc limit 1;
    if vid is not null then
      out := out || jsonb_build_object('visit', (select jsonb_build_object('started_at', v.started_at, 'completed_at', v.completed_at,
        'items', coalesce((select jsonb_agg(jsonb_build_object('item_key', i.item_key, 'step', i.step, 'label', i.label, 'status', i.status,
          'note', i.note, 'updated_at', i.updated_at) order by i.position) from public.visit_items i where i.visit_id = v.id), '[]'))
        from public.visits v where v.id = vid));
    end if;
  end if;
  return out;
end $$;

revoke execute on function public.create_share_link(uuid, text[], int, text), public.revoke_share_link(uuid), public.share_link_payload(text) from public, anon;
grant execute on function public.create_share_link(uuid, text[], int, text), public.revoke_share_link(uuid) to authenticated;
grant execute on function public.share_link_payload(text) to anon, authenticated;
