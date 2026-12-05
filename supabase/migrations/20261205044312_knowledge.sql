-- ════════════════════════════════════════════════════════════════════
-- Phase 5 — Base de connaissances éditoriale (points de vigilance sourcés)
-- Une fiche n'est visible des utilisateurs que si elle est publiée, relue,
-- vérifiée (date) et appuyée par au moins une source qualifiée.
-- ════════════════════════════════════════════════════════════════════

create type public.knowledge_status as enum ('draft', 'in_review', 'published', 'archived');
create type public.severity_level as enum ('low', 'medium', 'high');

create table public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 5 and 160),
  summary text not null default '' check (char_length(summary) <= 4000),
  symptoms text not null default '' check (char_length(symptoms) <= 4000),
  context text not null default '' check (char_length(context) <= 4000),
  consequences text not null default '' check (char_length(consequences) <= 4000),
  questions text[] not null default '{}',
  checks text[] not null default '{}',
  preventive text not null default '' check (char_length(preventive) <= 4000),
  severity public.severity_level not null default 'medium',
  status public.knowledge_status not null default 'draft',
  ai_generated boolean not null default false,
  is_demo boolean not null default false,
  author_id uuid references auth.users (id) on delete set null,
  reviewer_id uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  verified_at date,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(summary, ''))) stored,
  check (cardinality(questions) <= 20 and cardinality(checks) <= 20)
);
create index knowledge_items_status_idx on public.knowledge_items (status);
create index knowledge_items_search_idx on public.knowledge_items using gin (search);
create trigger knowledge_items_updated_at before update on public.knowledge_items
  for each row execute function public.set_updated_at();

-- Portée : champs nuls = tous (ex. make seul = toute la marque)
create table public.knowledge_item_scopes (
  id uuid primary key default gen_random_uuid(),
  knowledge_item_id uuid not null references public.knowledge_items (id) on delete cascade,
  make text not null check (char_length(make) between 1 and 40),
  model text check (char_length(model) <= 60),
  generation text check (char_length(generation) <= 60),
  engine text check (char_length(engine) <= 80),
  engine_code text check (char_length(engine_code) <= 40),
  fuel public.fuel_type,
  gearbox public.gearbox_type,
  year_from smallint check (year_from between 1950 and 2100),
  year_to smallint check (year_to between 1950 and 2100),
  check (year_from is null or year_to is null or year_from <= year_to)
);
create index knowledge_item_scopes_item_idx on public.knowledge_item_scopes (knowledge_item_id);
create index knowledge_item_scopes_make_idx on public.knowledge_item_scopes (lower(make), lower(model));

create table public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  knowledge_item_id uuid not null references public.knowledge_items (id) on delete cascade,
  url text not null check (url ~ '^https?://' and char_length(url) <= 2000),
  publisher text not null check (char_length(btrim(publisher)) between 2 and 120),
  title text check (char_length(title) <= 300),
  published_at date,
  checked_at date not null,
  qualified boolean not null default false
);
create index knowledge_sources_item_idx on public.knowledge_sources (knowledge_item_id);

create table public.knowledge_item_revisions (
  id bigint generated always as identity primary key,
  knowledge_item_id uuid not null references public.knowledge_items (id) on delete cascade,
  status_from public.knowledge_status,
  status_to public.knowledge_status not null,
  note text check (char_length(note) <= 1000),
  snapshot jsonb not null,
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index knowledge_item_revisions_item_idx on public.knowledge_item_revisions (knowledge_item_id, created_at desc);

-- ─── Visibilité ─────────────────────────────────────────────────────
create function public.is_knowledge_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_roles where user_id = auth.uid() and role in ('editor', 'reviewer', 'admin'));
$$;

create function public.knowledge_publishable(p_item uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.knowledge_items k
    where k.id = p_item and k.verified_at is not null and k.reviewer_id is not null
      and exists (select 1 from public.knowledge_sources s where s.knowledge_item_id = k.id and s.qualified)
  );
$$;

create function public.can_read_knowledge(p_item uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_knowledge_editor()
    or exists (select 1 from public.knowledge_items k where k.id = p_item and k.status = 'published' and not k.is_demo)
       and public.knowledge_publishable(p_item);
$$;

-- Garde-fou en base : impossible d'être « publié » sans relecture, date de vérification et source qualifiée
create function public.enforce_knowledge_publish() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and not public.knowledge_publishable(new.id) then
    raise exception 'knowledge_not_publishable' using errcode = 'P0001';
  end if;
  return new;
end $$;
create constraint trigger knowledge_items_publish_check after insert or update of status, verified_at, reviewer_id on public.knowledge_items
  deferrable initially deferred for each row execute function public.enforce_knowledge_publish();

-- ─── Écriture éditoriale (RPC) ──────────────────────────────────────
create function public.knowledge_snapshot(p_item uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'item', to_jsonb(k) - 'search',
    'scopes', coalesce((select jsonb_agg(to_jsonb(s) - 'knowledge_item_id') from public.knowledge_item_scopes s where s.knowledge_item_id = k.id), '[]'),
    'sources', coalesce((select jsonb_agg(to_jsonb(s) - 'knowledge_item_id') from public.knowledge_sources s where s.knowledge_item_id = k.id), '[]'))
  from public.knowledge_items k where k.id = p_item;
$$;

-- Crée ou modifie une fiche (brouillon ou en relecture uniquement) ; portées et sources sont remplacées.
create function public.save_knowledge_item(p_id uuid, p_item jsonb, p_scopes jsonb, p_sources jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  kid uuid := p_id;
  st public.knowledge_status;
begin
  if not exists (select 1 from public.platform_roles where user_id = uid and role in ('editor', 'admin')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if kid is null then
    insert into public.knowledge_items (title, author_id) values (p_item ->> 'title', uid) returning id into kid;
  else
    select status into st from public.knowledge_items where id = kid for update;
    if st is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    if st not in ('draft', 'in_review') then raise exception 'knowledge_locked' using errcode = 'P0001'; end if;
  end if;

  update public.knowledge_items set
    title = btrim(p_item ->> 'title'),
    summary = coalesce(p_item ->> 'summary', ''),
    symptoms = coalesce(p_item ->> 'symptoms', ''),
    context = coalesce(p_item ->> 'context', ''),
    consequences = coalesce(p_item ->> 'consequences', ''),
    questions = coalesce((select array_agg(btrim(x)) from jsonb_array_elements_text(coalesce(p_item -> 'questions', '[]')) x where btrim(x) <> ''), '{}'),
    checks = coalesce((select array_agg(btrim(x)) from jsonb_array_elements_text(coalesce(p_item -> 'checks', '[]')) x where btrim(x) <> ''), '{}'),
    preventive = coalesce(p_item ->> 'preventive', ''),
    severity = coalesce((p_item ->> 'severity')::public.severity_level, 'medium'),
    ai_generated = coalesce((p_item ->> 'ai_generated')::boolean, false),
    verified_at = nullif(p_item ->> 'verified_at', '')::date,
    -- toute modification invalide une relecture précédente
    reviewer_id = null, reviewed_at = null
  where id = kid;

  delete from public.knowledge_item_scopes where knowledge_item_id = kid;
  insert into public.knowledge_item_scopes (knowledge_item_id, make, model, generation, engine, engine_code, fuel, gearbox, year_from, year_to)
  select kid, btrim(s ->> 'make'), nullif(btrim(s ->> 'model'), ''), nullif(btrim(s ->> 'generation'), ''), nullif(btrim(s ->> 'engine'), ''),
         nullif(btrim(s ->> 'engine_code'), ''), nullif(s ->> 'fuel', '')::public.fuel_type, nullif(s ->> 'gearbox', '')::public.gearbox_type,
         nullif(s ->> 'year_from', '')::smallint, nullif(s ->> 'year_to', '')::smallint
  from jsonb_array_elements(coalesce(p_scopes, '[]')) s;

  delete from public.knowledge_sources where knowledge_item_id = kid;
  insert into public.knowledge_sources (knowledge_item_id, url, publisher, title, published_at, checked_at, qualified)
  select kid, btrim(s ->> 'url'), btrim(s ->> 'publisher'), nullif(btrim(s ->> 'title'), ''), nullif(s ->> 'published_at', '')::date,
         (s ->> 'checked_at')::date, coalesce((s ->> 'qualified')::boolean, false)
  from jsonb_array_elements(coalesce(p_sources, '[]')) s;

  insert into public.knowledge_item_revisions (knowledge_item_id, status_from, status_to, note, snapshot, changed_by)
  select kid, st, k.status, case when p_id is null then 'Création' else 'Modification' end, public.knowledge_snapshot(kid), uid
  from public.knowledge_items k where k.id = kid;
  return kid;
end $$;

-- Transitions : draft → in_review (editor/admin) ; in_review → published | draft (reviewer/admin, relecteur ≠ auteur sauf admin) ;
-- published → archived | draft (reviewer/admin pour archiver, editor/admin pour dépublier) ; archived → draft (editor/admin).
create function public.set_knowledge_status(p_id uuid, p_status public.knowledge_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  k public.knowledge_items;
  is_editor boolean := exists (select 1 from public.platform_roles where user_id = uid and role in ('editor', 'admin'));
  is_reviewer boolean := exists (select 1 from public.platform_roles where user_id = uid and role in ('reviewer', 'admin'));
  is_admin boolean := exists (select 1 from public.platform_roles where user_id = uid and role = 'admin');
begin
  select * into k from public.knowledge_items where id = p_id for update;
  if k.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;

  if (k.status, p_status) in (('draft', 'in_review'), ('published', 'draft'), ('archived', 'draft')) then
    if not is_editor then raise exception 'forbidden' using errcode = '42501'; end if;
  elsif (k.status, p_status) in (('in_review', 'published'), ('in_review', 'draft'), ('published', 'archived')) then
    if not is_reviewer then raise exception 'forbidden' using errcode = '42501'; end if;
    if p_status = 'published' and k.author_id = uid and not is_admin then
      raise exception 'knowledge_self_review' using errcode = 'P0001';
    end if;
  else
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;

  if p_status = 'published' then
    if k.verified_at is null or not exists (select 1 from public.knowledge_sources s where s.knowledge_item_id = p_id and s.qualified) then
      raise exception 'knowledge_not_publishable' using errcode = 'P0001';
    end if;
    update public.knowledge_items set reviewer_id = uid, reviewed_at = now(), published_at = now(), status = 'published' where id = p_id;
  else
    update public.knowledge_items set status = p_status,
      reviewer_id = case when p_status = 'draft' then null else reviewer_id end,
      reviewed_at = case when p_status = 'draft' then null else reviewed_at end
    where id = p_id;
  end if;
  insert into public.knowledge_item_revisions (knowledge_item_id, status_from, status_to, note, snapshot, changed_by)
  values (p_id, k.status, p_status, left(p_note, 1000), public.knowledge_snapshot(p_id), uid);
  perform public.log_audit('knowledge.' || p_status::text, null, 'knowledge_item', p_id, jsonb_build_object('from', k.status));
end $$;

-- ─── Fiches applicables à un dossier ────────────────────────────────
-- match = 'specific' si la portée précise la motorisation (ou son code) et qu'elle correspond au dossier,
--         'general'  si la portée est plus large (marque/modèle/génération/années) : la variante exacte n'est pas couverte.
create function public.knowledge_for_case(p_case uuid)
returns table (knowledge_item_id uuid, match text)
language sql stable security invoker set search_path = '' as $$
  with c as (select * from public.vehicle_cases where id = p_case)
  select s.knowledge_item_id,
         case when bool_or(s.engine is not null or s.engine_code is not null) then 'specific' else 'general' end
  from public.knowledge_item_scopes s
  join public.knowledge_items k on k.id = s.knowledge_item_id and k.status = 'published'
  cross join c
  where lower(s.make) = lower(c.make)
    and (s.model is null or lower(c.model) like lower(s.model) || '%')
    and (s.generation is null or (c.generation is not null and lower(c.generation) = lower(s.generation)))
    and (s.fuel is null or c.fuel is null or s.fuel = c.fuel)
    and (s.gearbox is null or c.gearbox is null or s.gearbox = c.gearbox)
    and (s.year_from is null or c.year is null or c.year >= s.year_from)
    and (s.year_to is null or c.year is null or c.year <= s.year_to)
    and (s.engine is null or (c.engine is not null and position(lower(s.engine) in lower(c.engine)) > 0))
    and (s.engine_code is null or (c.engine is not null and position(lower(s.engine_code) in lower(c.engine)) > 0))
    and public.can_read_knowledge(s.knowledge_item_id)
  group by s.knowledge_item_id;
$$;

-- ─── RLS ────────────────────────────────────────────────────────────
alter table public.knowledge_items enable row level security;
alter table public.knowledge_item_scopes enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.knowledge_item_revisions enable row level security;

create policy knowledge_items_select on public.knowledge_items for select to authenticated using (public.can_read_knowledge(id));
create policy knowledge_item_scopes_select on public.knowledge_item_scopes for select to authenticated using (public.can_read_knowledge(knowledge_item_id));
create policy knowledge_sources_select on public.knowledge_sources for select to authenticated using (public.can_read_knowledge(knowledge_item_id));
create policy knowledge_item_revisions_select on public.knowledge_item_revisions for select to authenticated using (public.is_knowledge_editor());

revoke all on public.knowledge_items, public.knowledge_item_scopes, public.knowledge_sources, public.knowledge_item_revisions from anon, authenticated;
grant select on public.knowledge_items, public.knowledge_item_scopes, public.knowledge_sources, public.knowledge_item_revisions to authenticated;

revoke execute on function public.is_knowledge_editor(), public.knowledge_publishable(uuid), public.can_read_knowledge(uuid),
  public.knowledge_snapshot(uuid), public.save_knowledge_item(uuid, jsonb, jsonb, jsonb),
  public.set_knowledge_status(uuid, public.knowledge_status, text), public.knowledge_for_case(uuid),
  public.enforce_knowledge_publish() from public, anon;
grant execute on function public.is_knowledge_editor(), public.knowledge_publishable(uuid), public.can_read_knowledge(uuid),
  public.save_knowledge_item(uuid, jsonb, jsonb, jsonb), public.set_knowledge_status(uuid, public.knowledge_status, text),
  public.knowledge_for_case(uuid) to authenticated;
