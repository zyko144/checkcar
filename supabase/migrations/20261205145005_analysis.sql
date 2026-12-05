-- ════════════════════════════════════════════════════════════════════
-- Phase 6 — Analyses (ADR-0011)
-- Les rapports sont écrits UNIQUEMENT par le serveur (rôle service), jamais par le client :
-- un utilisateur ne peut pas fabriquer une « analyse CheckCar ». Lecture : comme le dossier.
-- ════════════════════════════════════════════════════════════════════

create type public.analysis_status as enum ('running', 'succeeded', 'failed');

create table public.analysis_runs (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.vehicle_cases (id) on delete cascade,
  requested_by uuid references auth.users (id) on delete set null,
  status public.analysis_status not null default 'running',
  engine_version text,
  model_provider text,
  model text,
  prompt_version text,
  input_hash text,
  result jsonb,
  error_code text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index analysis_runs_case_idx on public.analysis_runs (case_id, started_at desc);
create index analysis_runs_user_idx on public.analysis_runs (requested_by, started_at desc);

alter table public.analysis_runs enable row level security;
create policy analysis_runs_select on public.analysis_runs for select to authenticated using (public.can_read_case(case_id));
revoke all on public.analysis_runs from anon, authenticated;
grant select on public.analysis_runs to authenticated;

-- Même règle d'écriture que can_write_case, mais pour un utilisateur explicite (appel serveur, sans JWT utilisateur)
create function public.case_writable_by(p_case uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vehicle_cases c
    where c.id = p_case and c.deleted_at is null
      and (
        c.owner_id = p_user
        or (c.organization_id is not null and exists (
          select 1 from public.organization_members m
          where m.organization_id = c.organization_id and m.user_id = p_user and m.status = 'active'
            and (m.role in ('owner', 'admin') or (m.role = 'seller' and c.assigned_to = p_user))
        ))
      )
  );
$$;

-- Démarre une analyse : droits, une seule analyse en cours par dossier, quota quotidien par utilisateur.
create function public.start_analysis(p_case uuid, p_user uuid, p_daily_limit int default 10)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
begin
  if not public.case_writable_by(p_case, p_user) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- une analyse « running » de plus de 2 minutes est considérée comme abandonnée
  update public.analysis_runs set status = 'failed', error_code = 'timeout', finished_at = now()
  where case_id = p_case and status = 'running' and started_at < now() - interval '2 minutes';
  if exists (select 1 from public.analysis_runs where case_id = p_case and status = 'running') then
    raise exception 'analysis_in_progress' using errcode = 'P0001';
  end if;
  if (select count(*) from public.analysis_runs where requested_by = p_user and started_at > now() - interval '24 hours') >= p_daily_limit then
    raise exception 'quota_exceeded' using errcode = 'P0001';
  end if;
  insert into public.analysis_runs (case_id, requested_by) values (p_case, p_user) returning id into rid;
  return rid;
end $$;

create function public.complete_analysis(p_run uuid, p_status public.analysis_status, p_result jsonb, p_engine_version text,
  p_provider text, p_model text, p_prompt_version text, p_input_hash text, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_status = 'running' then raise exception 'invalid_status' using errcode = 'P0001'; end if;
  update public.analysis_runs set status = p_status, result = p_result, engine_version = p_engine_version,
    model_provider = p_provider, model = p_model, prompt_version = p_prompt_version, input_hash = p_input_hash,
    error_code = left(p_error, 200), finished_at = now()
  where id = p_run and status = 'running';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

revoke execute on function public.case_writable_by(uuid, uuid), public.start_analysis(uuid, uuid, int),
  public.complete_analysis(uuid, public.analysis_status, jsonb, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.case_writable_by(uuid, uuid), public.start_analysis(uuid, uuid, int),
  public.complete_analysis(uuid, public.analysis_status, jsonb, text, text, text, text, text, text) to service_role;
