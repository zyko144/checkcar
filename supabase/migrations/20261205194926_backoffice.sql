-- ════════════════════════════════════════════════════════════════════
-- Phase 11 — Back-office, support, signalements, notifications, e-mails, suivi IA (ADR-0018)
-- Toute action à fort impact passe par une fonction réservée à l'équipe plateforme et est journalisée.
-- Le support voit des métadonnées de diagnostic, jamais le contenu des documents privés.
-- ════════════════════════════════════════════════════════════════════

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_platform_role('admin') or public.has_platform_role('support');
$$;

-- ─── Suspension ─────────────────────────────────────────────────────
alter table public.profiles add column suspended_at timestamptz, add column suspension_reason text check (char_length(suspension_reason) <= 500);

-- Un compte suspendu ne peut plus rien écrire (toutes les fonctions d'écriture appellent require_user).
create or replace function public.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and suspended_at is not null) then
    raise exception 'account_suspended' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

-- Une organisation suspendue perd immédiatement l'accès de tous ses membres.
create or replace function public.is_org_member(org uuid, roles public.org_role[] default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m join public.organizations o on o.id = m.organization_id
    where m.organization_id = org and m.user_id = auth.uid() and m.status = 'active' and o.status = 'active'
      and (roles is null or m.role = any (roles))
  );
$$;

-- ─── Notifications dans l'app ───────────────────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null check (char_length(title) <= 140),
  body text check (char_length(body) <= 500),
  link text check (link is null or link ~ '^/'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ─── E-mails transactionnels (file d'envoi traitée par le serveur) ───
create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  to_email text,
  template text not null check (template in ('welcome', 'invitation', 'report_ready', 'subscription_changed', 'security', 'verification_decision', 'ticket_reply')),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'skipped')),
  attempts int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index email_outbox_queued_idx on public.email_outbox (status, created_at) where status = 'queued';
alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;

-- notification + e-mail en une fois (fonctions internes, déclenchées par la base)
create function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_link text, p_email_template text default null, p_payload jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, type, title, body, link) values (p_user, p_type, left(p_title, 140), left(p_body, 500), p_link);
  if p_email_template is not null then
    insert into public.email_outbox (user_id, template, payload) values (p_user, p_email_template, p_payload || jsonb_build_object('title', p_title, 'link', p_link));
  end if;
end $$;

create function public.on_profile_created() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify(new.id, 'welcome', 'Bienvenue sur CheckCar', 'Ajoutez votre première annonce pour commencer.', '/analyze', 'welcome');
  return new;
end $$;
create trigger profiles_welcome after insert on public.profiles for each row execute function public.on_profile_created();

create function public.on_analysis_done() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'succeeded' and old.status = 'running' then
    perform public.notify(new.requested_by, 'report_ready', 'Analyse prête', 'Le rapport de votre dossier est disponible.', '/vehicles/' || new.case_id || '#analyse', 'report_ready');
  end if;
  return new;
end $$;
create trigger analysis_runs_notify after update of status on public.analysis_runs for each row execute function public.on_analysis_done();

create function public.on_org_verification() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m record;
begin
  if new.verification_status is distinct from old.verification_status and new.verification_status in ('verified', 'rejected') then
    for m in select user_id from public.organization_members where organization_id = new.id and status = 'active' and role in ('owner', 'admin') loop
      perform public.notify(m.user_id, 'verification',
        case when new.verification_status = 'verified' then 'Entreprise vérifiée' else 'Vérification refusée' end,
        case when new.verification_status = 'verified' then 'Votre fiche publique est en ligne.' else coalesce(new.rejection_reason, '') end,
        '/pro/verification', 'verification_decision', jsonb_build_object('decision', new.verification_status));
    end loop;
  end if;
  return new;
end $$;
create trigger organizations_verification_notify after update of verification_status on public.organizations for each row execute function public.on_org_verification();

create function public.on_subscription_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m record;
begin
  if tg_op = 'UPDATE' and new.status = old.status and new.plan_id = old.plan_id and new.cancel_at_period_end = old.cancel_at_period_end then return new; end if;
  for m in select coalesce(new.user_id, om.user_id) as uid from (select 1) x
           left join public.organization_members om on om.organization_id = new.organization_id and om.status = 'active' and om.role in ('owner', 'admin') loop
    perform public.notify(m.uid, 'subscription', 'Abonnement mis à jour',
      'Offre ' || new.plan_id || ' · ' || new.status::text, case when new.organization_id is null then '/settings/billing' else '/pro/billing' end,
      'subscription_changed', jsonb_build_object('plan_id', new.plan_id, 'status', new.status));
  end loop;
  return new;
end $$;
create trigger subscriptions_notify after insert or update on public.subscriptions for each row execute function public.on_subscription_change();

-- ─── Support ────────────────────────────────────────────────────────
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  case_id uuid references public.vehicle_cases (id) on delete set null,
  category text not null check (category in ('account', 'analysis', 'billing', 'pro', 'bug', 'other')),
  subject text not null check (char_length(btrim(subject)) between 3 and 140),
  status text not null default 'open' check (status in ('open', 'waiting_user', 'resolved', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  assigned_to uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  internal boolean not null default false,
  from_staff boolean not null default false,
  created_at timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, updated_at desc);
create index support_tickets_status_idx on public.support_tickets (status, updated_at desc);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
create policy support_tickets_select on public.support_tickets for select to authenticated using (user_id = auth.uid() or public.is_staff());
-- les notes internes ne sont jamais visibles de l'utilisateur
create policy support_messages_select on public.support_messages for select to authenticated
  using (public.is_staff() or (not internal and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid())));
revoke all on public.support_tickets, public.support_messages from anon, authenticated;
grant select on public.support_tickets, public.support_messages to authenticated;

create function public.create_ticket(p_category text, p_subject text, p_body text, p_case uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  tid uuid;
  uid uuid := public.require_user();
begin
  if p_case is not null and not public.can_read_case(p_case) then raise exception 'forbidden' using errcode = '42501'; end if;
  if (select count(*) from public.support_tickets where user_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'quota_exceeded' using errcode = 'P0001';
  end if;
  insert into public.support_tickets (user_id, case_id, category, subject) values (uid, p_case, p_category, btrim(p_subject)) returning id into tid;
  insert into public.support_messages (ticket_id, author_id, body) values (tid, uid, btrim(p_body));
  return tid;
end $$;

create function public.reply_ticket(p_ticket uuid, p_body text, p_internal boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  t public.support_tickets;
  staff boolean := public.is_staff();
begin
  select * into t from public.support_tickets where id = p_ticket;
  if t.id is null or not (staff or t.user_id = uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_internal and not staff then raise exception 'forbidden' using errcode = '42501'; end if;
  if t.status = 'closed' and not staff then raise exception 'ticket_closed' using errcode = 'P0001'; end if;
  insert into public.support_messages (ticket_id, author_id, body, internal, from_staff) values (p_ticket, uid, btrim(p_body), p_internal, staff and uid <> t.user_id);
  update public.support_tickets set updated_at = now(),
    status = case when staff and not p_internal and uid <> t.user_id then 'waiting_user' when not staff then 'open' else status end
  where id = p_ticket;
  if staff and not p_internal and uid <> t.user_id then
    perform public.notify(t.user_id, 'ticket_reply', 'Réponse du support', t.subject, '/support/' || t.id, 'ticket_reply');
  end if;
end $$;

create function public.set_ticket_status(p_ticket uuid, p_status text, p_priority text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.is_staff() then
    -- l'utilisateur peut seulement clore son propre ticket
    if p_status <> 'closed' or not exists (select 1 from public.support_tickets where id = p_ticket and user_id = auth.uid()) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end if;
  update public.support_tickets set status = p_status, priority = coalesce(p_priority, priority), updated_at = now() where id = p_ticket;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
end $$;

-- Métadonnées de diagnostic d'un dossier, pour le support : comptes et états, jamais de contenu.
create function public.support_case_metadata(p_case uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.is_staff() then null else (
    select jsonb_build_object('status', c.status, 'is_org', c.organization_id is not null, 'created_at', c.created_at, 'updated_at', c.updated_at,
      'photos', (select count(*) from public.case_photos where case_id = c.id),
      'documents', (select count(*) from public.vehicle_documents where case_id = c.id),
      'analyses', (select jsonb_agg(jsonb_build_object('status', a.status, 'error_code', a.error_code, 'engine', a.engine_version, 'provider', a.model_provider, 'at', a.started_at) order by a.started_at desc)
                   from (select * from public.analysis_runs where case_id = c.id order by started_at desc limit 5) a),
      'visits', (select count(*) from public.visits where case_id = c.id))
    from public.vehicle_cases c where c.id = p_case) end;
$$;

-- ─── Signalements ───────────────────────────────────────────────────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null default auth.uid(),
  target_type text not null check (target_type in ('knowledge_item', 'organization', 'share_link', 'other')),
  target_id text,
  reason text not null check (reason in ('inaccurate', 'fraud', 'inappropriate', 'privacy', 'other')),
  message text check (char_length(message) <= 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'rejected')),
  resolution_note text check (char_length(resolution_note) <= 1000),
  handled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy reports_select on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_staff());
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid() and status = 'open');
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
grant insert (target_type, target_id, reason, message) on public.reports to authenticated;

create function public.handle_report(p_report uuid, p_status text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.reports set status = p_status, resolution_note = left(p_note, 1000), handled_by = auth.uid(), updated_at = now() where id = p_report;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public.log_audit('report.' || p_status, null, 'report', p_report);
end $$;

-- ─── Suivi des appels IA (coût / volume / erreurs) ──────────────────
create table public.ai_usage (
  id bigint generated always as identity primary key,
  feature text not null check (feature in ('listing_extract', 'photo_inspection', 'analysis')),
  provider text not null,
  model text not null,
  ok boolean not null,
  latency_ms int,
  error text check (char_length(error) <= 120),
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ai_usage_created_idx on public.ai_usage (created_at desc);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- ─── Administration (équipe plateforme) ─────────────────────────────
create function public.admin_search(p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  q text := '%' || lower(btrim(coalesce(p_query, ''))) || '%';
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', coalesce((select jsonb_agg(x) from (
      select u.id, u.email, p.display_name, u.created_at, u.last_sign_in_at, p.suspended_at, p.suspension_reason,
        (select array_agg(r.role) from public.platform_roles r where r.user_id = u.id) as roles
      from auth.users u left join public.profiles p on p.id = u.id
      where lower(u.email) like q or lower(coalesce(p.display_name, '')) like q or u.id::text = btrim(p_query)
      order by u.created_at desc limit 25) x), '[]'),
    'organizations', coalesce((select jsonb_agg(x) from (
      select o.id, o.name, o.status, o.verification_status, o.siret, o.created_at,
        (select count(*) from public.organization_members m where m.organization_id = o.id and m.status = 'active') as members
      from public.organizations o
      where lower(o.name) like q or coalesce(o.siret, '') like q or o.id::text = btrim(p_query)
      order by o.created_at desc limit 25) x), '[]'));
end $$;

create function public.admin_set_user_suspension(p_user uuid, p_suspend boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.has_platform_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot_target_self' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  update public.profiles set suspended_at = case when p_suspend then now() end, suspension_reason = case when p_suspend then btrim(p_reason) end where id = p_user;
  perform public.log_audit(case when p_suspend then 'user.suspended' else 'user.reactivated' end, null, 'user', p_user, jsonb_build_object('reason', p_reason));
  if p_suspend then perform public.notify(p_user, 'security', 'Compte suspendu', btrim(p_reason), null, 'security', jsonb_build_object('event', 'suspended')); end if;
end $$;

create function public.admin_set_org_suspension(p_org uuid, p_suspend boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.has_platform_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  update public.organizations set status = case when p_suspend then 'suspended' else 'active' end where id = p_org;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public.log_audit(case when p_suspend then 'org.suspended' else 'org.reactivated' end, p_org, 'organization', p_org, jsonb_build_object('reason', p_reason));
end $$;

-- Rôles plateforme : procédure contrôlée (motif, pas d'auto-attribution, jamais retirer le dernier admin).
create function public.admin_set_platform_role(p_user uuid, p_role public.platform_role, p_grant boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.has_platform_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  if p_user = auth.uid() and p_grant then raise exception 'cannot_target_self' using errcode = 'P0001'; end if;
  if p_grant then
    insert into public.platform_roles (user_id, role) values (p_user, p_role) on conflict do nothing;
  else
    if p_role = 'admin' and (select count(*) from public.platform_roles where role = 'admin') <= 1
       and exists (select 1 from public.platform_roles where user_id = p_user and role = 'admin') then
      raise exception 'last_admin' using errcode = 'P0001';
    end if;
    delete from public.platform_roles where user_id = p_user and role = p_role;
  end if;
  perform public.log_audit(case when p_grant then 'platform_role.granted' else 'platform_role.revoked' end, null, 'user', p_user,
    jsonb_build_object('role', p_role, 'reason', p_reason));
  perform public.notify(p_user, 'security', case when p_grant then 'Nouveau rôle : ' else 'Rôle retiré : ' end || p_role::text, null, null, 'security',
    jsonb_build_object('event', 'role_change'));
end $$;

create function public.admin_update_plan(p_plan text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.has_platform_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.plans set
    price_cents_month = case when p ? 'price_cents_month' then (p ->> 'price_cents_month')::int else price_cents_month end,
    stripe_price_id = case when p ? 'stripe_price_id' then nullif(p ->> 'stripe_price_id', '') else stripe_price_id end,
    is_public = case when p ? 'is_public' then (p ->> 'is_public')::boolean else is_public end,
    limits = case when p ? 'limits' then p -> 'limits' else limits end,
    updated_at = now()
  where id = p_plan;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public.log_audit('plan.updated', null, 'plan', null, jsonb_build_object('plan', p_plan, 'changes', p));
end $$;

create function public.admin_set_adapter_status(p_key text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_user();
  if not public.has_platform_role('admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.listing_adapters set status = case when p_active then 'active' else 'disabled' end where key = p_key and key <> 'manual-entry';
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform public.log_audit('adapter.' || case when p_active then 'enabled' else 'disabled' end, null, 'adapter', null, jsonb_build_object('key', p_key));
end $$;

-- Santé et métriques agrégées (aucune donnée personnelle).
create function public.admin_health() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'organizations', (select count(*) from public.organizations),
    'cases', (select count(*) from public.vehicle_cases where deleted_at is null),
    'analyses_24h', (select count(*) from public.analysis_runs where started_at > now() - interval '24 hours'),
    'analyses_failed_24h', (select count(*) from public.analysis_runs where status = 'failed' and started_at > now() - interval '24 hours'),
    'ai_calls_24h', (select count(*) from public.ai_usage where created_at > now() - interval '24 hours'),
    'ai_errors_24h', (select count(*) from public.ai_usage where not ok and created_at > now() - interval '24 hours'),
    'ai_by_model_7d', coalesce((select jsonb_agg(x) from (select feature, provider, model, count(*) as calls, count(*) filter (where not ok) as errors,
        round(avg(latency_ms)) as avg_ms from public.ai_usage where created_at > now() - interval '7 days' group by 1, 2, 3 order by 4 desc) x), '[]'),
    'ai_last_errors', coalesce((select jsonb_agg(x) from (select feature, provider, model, error, created_at from public.ai_usage where not ok order by created_at desc limit 10) x), '[]'),
    'emails_queued', (select count(*) from public.email_outbox where status = 'queued'),
    'emails_failed_24h', (select count(*) from public.email_outbox where status = 'failed' and created_at > now() - interval '24 hours'),
    'billing_events_24h', (select count(*) from public.billing_events where received_at > now() - interval '24 hours'),
    'tickets_open', (select count(*) from public.support_tickets where status in ('open', 'waiting_user')),
    'reports_open', (select count(*) from public.reports where status in ('open', 'reviewing')),
    'verifications_pending', (select count(*) from public.organizations where verification_status = 'pending'),
    'analyses_per_day', coalesce((select jsonb_agg(x order by x.day) from (select date_trunc('day', started_at)::date as day, count(*) as n
        from public.analysis_runs where started_at > now() - interval '14 days' group by 1) x), '[]'));
end $$;

create function public.admin_audit_logs(p_limit int default 100) returns setof public.audit_logs
language sql stable security definer set search_path = '' as $$
  select * from public.audit_logs where public.has_platform_role('admin') order by created_at desc limit least(p_limit, 500);
$$;

revoke execute on function public.is_staff(), public.notify(uuid, text, text, text, text, text, jsonb), public.on_profile_created(), public.on_analysis_done(),
  public.on_org_verification(), public.on_subscription_change(), public.create_ticket(text, text, text, uuid), public.reply_ticket(uuid, text, boolean),
  public.set_ticket_status(uuid, text, text), public.support_case_metadata(uuid), public.handle_report(uuid, text, text), public.admin_search(text),
  public.admin_set_user_suspension(uuid, boolean, text), public.admin_set_org_suspension(uuid, boolean, text),
  public.admin_set_platform_role(uuid, public.platform_role, boolean, text), public.admin_update_plan(text, jsonb),
  public.admin_set_adapter_status(text, boolean), public.admin_health(), public.admin_audit_logs(int) from public, anon;
grant execute on function public.is_staff(), public.create_ticket(text, text, text, uuid), public.reply_ticket(uuid, text, boolean),
  public.set_ticket_status(uuid, text, text), public.support_case_metadata(uuid), public.handle_report(uuid, text, text), public.admin_search(text),
  public.admin_set_user_suspension(uuid, boolean, text), public.admin_set_org_suspension(uuid, boolean, text),
  public.admin_set_platform_role(uuid, public.platform_role, boolean, text), public.admin_update_plan(text, jsonb),
  public.admin_set_adapter_status(text, boolean), public.admin_health(), public.admin_audit_logs(int) to authenticated;
grant execute on function public.notify(uuid, text, text, text, text, text, jsonb) to service_role;
grant select, insert on public.ai_usage to service_role;
grant select, update on public.email_outbox to service_role;
