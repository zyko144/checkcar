-- ════════════════════════════════════════════════════════════════════
-- Phase 7 — Documents, visites (checklist) et rapports PDF
-- Un document téléversé n'est JAMAIS « vérifié officiellement » : pas de tel statut.
-- Lecture : comme le dossier (can_read_case). Écriture : comme le dossier (can_write_case).
-- ════════════════════════════════════════════════════════════════════

create type public.document_type as enum (
  'histovec_shared', 'technical_inspection', 'invoice', 'service_book', 'admin_certificate', 'quote', 'expert_report', 'photo'
);
create type public.document_status as enum ('uploaded', 'processing', 'extracted', 'failed');

create table public.vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.vehicle_cases (id) on delete cascade,
  storage_path text not null unique,
  document_type public.document_type not null,
  file_name text not null check (char_length(btrim(file_name)) between 1 and 200),
  mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes int not null check (size_bytes between 1 and 10485760),
  document_date date,
  comment text check (char_length(comment) <= 1000),
  status public.document_status not null default 'uploaded',
  extraction jsonb,
  extraction_confirmed_at timestamptz,
  warning text,
  uploaded_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (storage_path like 'cases/' || case_id::text || '/%')
);
create index vehicle_documents_case_idx on public.vehicle_documents (case_id, created_at desc);

alter table public.vehicle_documents enable row level security;
create policy vehicle_documents_select on public.vehicle_documents for select to authenticated using (public.can_read_case(case_id));
create policy vehicle_documents_insert on public.vehicle_documents for insert to authenticated
  with check (public.can_write_case(case_id) and uploaded_by = auth.uid() and status = 'uploaded');
create policy vehicle_documents_update on public.vehicle_documents for update to authenticated
  using (public.can_write_case(case_id)) with check (public.can_write_case(case_id));
create policy vehicle_documents_delete on public.vehicle_documents for delete to authenticated using (public.can_write_case(case_id));
revoke all on public.vehicle_documents from anon, authenticated;
grant select, delete on public.vehicle_documents to authenticated;
grant insert (case_id, storage_path, document_type, file_name, mime, size_bytes, document_date, comment) on public.vehicle_documents to authenticated;
grant update (document_type, document_date, comment, file_name) on public.vehicle_documents to authenticated;

create trigger vehicle_documents_touch before update on public.vehicle_documents for each row execute function public.set_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-documents', 'case-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
create policy case_documents_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'case-documents' and (storage.foldername(name))[1] = 'cases'
         and public.can_read_case(((storage.foldername(name))[2])::uuid));
create policy case_documents_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'case-documents' and (storage.foldername(name))[1] = 'cases'
              and public.can_write_case(((storage.foldername(name))[2])::uuid));
create policy case_documents_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'case-documents' and (storage.foldername(name))[1] = 'cases'
         and public.can_write_case(((storage.foldername(name))[2])::uuid));

-- ─── Visites ─────────────────────────────────────────────────────────
create type public.visit_item_status as enum ('not_checked', 'checked_ok', 'issue_found', 'not_verifiable');

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.vehicle_cases (id) on delete cascade,
  template_version text not null,
  started_by uuid references auth.users (id) on delete set null,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index visits_case_idx on public.visits (case_id, started_at desc);
create unique index visits_one_open on public.visits (case_id) where completed_at is null;

create table public.visit_items (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits (id) on delete cascade,
  item_key text not null check (item_key ~ '^[a-z0-9_:-]{1,80}$'),
  step text not null check (char_length(step) between 1 and 60),
  label text not null check (char_length(label) between 1 and 300),
  position int not null,
  source_ref uuid, -- fiche de connaissance à l'origine du point, le cas échéant
  status public.visit_item_status not null default 'not_checked',
  note text check (char_length(note) <= 1000),
  photo_path text,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz,
  unique (visit_id, item_key)
);

alter table public.visits enable row level security;
alter table public.visit_items enable row level security;
create policy visits_select on public.visits for select to authenticated using (public.can_read_case(case_id));
create policy visit_items_select on public.visit_items for select to authenticated
  using (exists (select 1 from public.visits v where v.id = visit_id and public.can_read_case(v.case_id)));
revoke all on public.visits, public.visit_items from anon, authenticated;
grant select on public.visits, public.visit_items to authenticated;

-- Démarre une visite ou reprend celle en cours. p_items : [{key, step, label, source_ref?}] (≤ 80)
create function public.start_visit(p_case uuid, p_template_version text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  vid uuid;
  it jsonb;
  i int := 0;
begin
  if not public.can_write_case(p_case) then raise exception 'forbidden' using errcode = '42501'; end if;
  select id into vid from public.visits where case_id = p_case and completed_at is null;
  if vid is not null then return vid; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 80 then
    raise exception 'invalid_items' using errcode = '22023';
  end if;
  insert into public.visits (case_id, template_version, started_by) values (p_case, left(p_template_version, 40), auth.uid()) returning id into vid;
  for it in select * from jsonb_array_elements(p_items) loop
    i := i + 1;
    insert into public.visit_items (visit_id, item_key, step, label, position, source_ref)
    values (vid, it ->> 'key', it ->> 'step', it ->> 'label', i, nullif(it ->> 'source_ref', '')::uuid)
    on conflict (visit_id, item_key) do nothing;
  end loop;
  return vid;
end $$;

create function public.set_visit_item(p_item uuid, p_status public.visit_item_status, p_note text, p_photo_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cid uuid;
  done timestamptz;
begin
  select v.case_id, v.completed_at into cid, done from public.visit_items i join public.visits v on v.id = i.visit_id where i.id = p_item;
  if cid is null or not public.can_write_case(cid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if done is not null then raise exception 'visit_completed' using errcode = 'P0001'; end if;
  if p_photo_path is not null and p_photo_path not like 'cases/' || cid::text || '/%' then
    raise exception 'invalid_photo' using errcode = '22023';
  end if;
  update public.visit_items set status = p_status, note = nullif(btrim(left(p_note, 1000)), ''), photo_path = p_photo_path,
    updated_by = auth.uid(), updated_at = now()
  where id = p_item;
end $$;

create function public.set_visit_completed(p_visit uuid, p_completed boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cid uuid;
begin
  select case_id into cid from public.visits where id = p_visit;
  if cid is null or not public.can_write_case(cid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not p_completed and exists (select 1 from public.visits where case_id = cid and completed_at is null and id <> p_visit) then
    raise exception 'visit_open' using errcode = 'P0001';
  end if;
  update public.visits set completed_at = case when p_completed then now() else null end where id = p_visit;
end $$;

revoke execute on function public.start_visit(uuid, text, jsonb), public.set_visit_item(uuid, public.visit_item_status, text, text),
  public.set_visit_completed(uuid, boolean) from public, anon;
grant execute on function public.start_visit(uuid, text, jsonb), public.set_visit_item(uuid, public.visit_item_status, text, text),
  public.set_visit_completed(uuid, boolean) to authenticated;
