-- Relevé HistoVec d'un dossier : saisi ou lu sur des captures du rapport partagé par le vendeur, puis confirmé.
-- Veyro ne consulte pas HistoVec : aucune donnée n'est récupérée automatiquement.
create table public.case_histovec (
  case_id uuid primary key references public.vehicle_cases (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 16000),
  source text not null check (source in ('user_input', 'document_ai')),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table public.case_histovec enable row level security;
create policy case_histovec_select on public.case_histovec for select to authenticated using (public.can_read_case(case_id));
create policy case_histovec_insert on public.case_histovec for insert to authenticated with check (public.can_write_case(case_id));
create policy case_histovec_update on public.case_histovec for update to authenticated using (public.can_write_case(case_id)) with check (public.can_write_case(case_id));
create policy case_histovec_delete on public.case_histovec for delete to authenticated using (public.can_write_case(case_id));
revoke all on public.case_histovec from anon, authenticated;
grant select, delete on public.case_histovec to authenticated;
grant insert (case_id, data, source), update (data, source, updated_at) on public.case_histovec to authenticated;

alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check check (feature in ('listing_extract', 'photo_inspection', 'analysis', 'histovec_extract'));
