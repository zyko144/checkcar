-- ════════════════════════════════════════════════════════════════════
-- Phase 10 — Plans, abonnements, événements de facturation, droits (ADR-0007, ADR-0016)
-- Montants et limites en base (modifiables sans redéploiement). Les abonnements et factures ne sont
-- écrits QUE par le serveur, à partir d'événements de paiement vérifiés (jamais d'une redirection navigateur).
-- Aucune donnée de carte n'est stockée.
-- ════════════════════════════════════════════════════════════════════

create table public.plans (
  id text primary key check (id ~ '^[a-z_]{2,30}$'),
  name text not null,
  audience text not null check (audience in ('individual', 'organization')),
  price_cents_month int check (price_cents_month >= 0),
  currency text not null default 'eur',
  stripe_price_id text,
  is_public boolean not null default true,
  sort int not null default 0,
  -- null = illimité
  limits jsonb not null default '{}'::jsonb,
  features text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- Tarifs et limites INDICATIFS (à valider après tests utilisateurs, cahier §13) : modifiables en base.
insert into public.plans (id, name, audience, price_cents_month, sort, limits, features) values
  ('free', 'Free', 'individual', 0, 0,
   '{"analyses_per_month": 5, "vehicles": 5, "members": 1, "exports_per_month": 3, "storage_mb": 200, "photo_inspections_per_month": 3}',
   array['5 dossiers', '5 analyses par mois', '3 rapports PDF par mois', 'Checklist de visite', 'Comparateur']),
  ('premium', 'Premium', 'individual', 499, 1,
   '{"analyses_per_month": 50, "vehicles": 50, "members": 1, "exports_per_month": null, "storage_mb": 2000, "photo_inspections_per_month": 30}',
   array['50 dossiers', '50 analyses par mois', 'Rapports PDF illimités', 'Inspection photo IA (30/mois)', 'Partage sécurisé']),
  ('pro', 'Pro', 'organization', 2900, 2,
   '{"analyses_per_month": 300, "vehicles": 300, "members": 5, "exports_per_month": null, "storage_mb": 20000, "photo_inspections_per_month": 200}',
   array['Espace équipe (5 membres)', '300 véhicules', '300 analyses par mois', 'Import CSV', 'Statistiques']),
  ('pro_plus', 'Pro Plus', 'organization', 7900, 3,
   '{"analyses_per_month": null, "vehicles": null, "members": 25, "exports_per_month": null, "storage_mb": 100000, "photo_inspections_per_month": 1000}',
   array['25 membres', 'Véhicules et analyses illimités', 'Inspection photo IA (1000/mois)', 'Support prioritaire']),
  -- organisation sans abonnement : petit palier gratuit (non affiché sur la page tarifs)
  ('org_free', 'Organisation gratuite', 'organization', 0, -1,
   '{"analyses_per_month": 25, "vehicles": 25, "members": 5, "exports_per_month": 10, "storage_mb": 1000, "photo_inspections_per_month": 10}',
   array['5 membres', '25 véhicules', '25 analyses par mois']);
update public.plans set is_public = false where id = 'org_free';

create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'unpaid');

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  plan_id text not null references public.plans (id),
  provider text not null check (provider in ('stripe', 'mock')),
  provider_customer_id text,
  provider_subscription_id text not null unique,
  status public.subscription_status not null,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((user_id is null) <> (organization_id is null))
);
create index subscriptions_user_idx on public.subscriptions (user_id);
create index subscriptions_org_idx on public.subscriptions (organization_id);

create table public.billing_events (
  id bigint generated always as identity primary key,
  provider text not null,
  provider_event_id text not null,
  type text not null,
  received_at timestamptz not null default now(),
  outcome text,
  unique (provider, provider_event_id)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid references public.subscriptions (id) on delete set null,
  user_id uuid references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  provider_invoice_id text not null unique,
  amount_cents int not null,
  currency text not null,
  status text not null check (status in ('paid', 'open', 'failed', 'void')),
  hosted_url text check (hosted_url is null or hosted_url ~ '^https://'),
  period_end timestamptz,
  created_at timestamptz not null default now()
);

alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.billing_events enable row level security;
alter table public.invoices enable row level security;

create policy plans_select on public.plans for select to anon, authenticated using (is_public);
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id, array['owner', 'admin']::public.org_role[])));
create policy invoices_select on public.invoices for select to authenticated
  using (user_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id, array['owner', 'admin']::public.org_role[])));

revoke all on public.plans, public.subscriptions, public.billing_events, public.invoices from anon, authenticated;
grant select on public.plans to anon, authenticated;
grant select on public.subscriptions, public.invoices to authenticated;
-- billing_events : serveur uniquement

-- ─── Droits ──────────────────────────────────────────────────────────
-- Un abonnement donne droit à son plan s'il est actif / en essai, ou impayé / résilié MAIS période payée en cours.
create function public.subscription_grants(s public.subscriptions) returns boolean
language sql immutable set search_path = '' as $$
  select s.status in ('active', 'trialing')
      or (s.status in ('past_due', 'canceled') and s.current_period_end is not null and s.current_period_end > now());
$$;

-- Plan effectif d'un utilisateur (p_org null) ou d'une organisation. Free par défaut.
create function public.effective_plan(p_user uuid, p_org uuid) returns public.plans
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p from public.subscriptions s join public.plans p on p.id = s.plan_id
      where public.subscription_grants(s)
        and ((p_org is null and s.user_id = p_user) or (p_org is not null and s.organization_id = p_org))
      order by p.sort desc limit 1),
    (select p from public.plans p where p.id = case when p_org is null then 'free' else 'org_free' end)
  );
$$;

-- Usage courant d'une ressource (comptée côté serveur, jamais transmise par le client).
create function public.feature_usage(p_user uuid, p_org uuid, p_feature text) returns int
language plpgsql stable security definer set search_path = '' as $$
declare
  month_start timestamptz := date_trunc('month', now());
begin
  return case p_feature
    when 'vehicles' then (select count(*) from public.vehicle_cases c where c.deleted_at is null and c.status <> 'archived'
      and ((p_org is null and c.owner_id = p_user) or (p_org is not null and c.organization_id = p_org)))
    when 'analyses_per_month' then (select count(*) from public.analysis_runs a join public.vehicle_cases c on c.id = a.case_id
      where a.started_at >= month_start and a.status <> 'failed'
        and ((p_org is null and c.owner_id = p_user) or (p_org is not null and c.organization_id = p_org)))
    when 'members' then (select count(*) from public.organization_members m where p_org is not null and m.organization_id = p_org and m.status = 'active')
    else 0
  end;
end $$;

-- Autorisé si la limite du plan effectif n'est pas atteinte (null = illimité).
create function public.feature_allowed(p_user uuid, p_org uuid, p_feature text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  lim jsonb := (public.effective_plan(p_user, p_org)).limits -> p_feature;
begin
  if lim is null or jsonb_typeof(lim) = 'null' then return true; end if;
  return public.feature_usage(p_user, p_org, p_feature) < (lim)::int;
end $$;

-- Pour l'interface : plan, limites et usage de l'appelant (ou de son organisation, s'il en est membre).
create function public.my_entitlements(p_org uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  p public.plans;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_org is not null and not public.is_org_member(p_org) then raise exception 'forbidden' using errcode = '42501'; end if;
  p := public.effective_plan(uid, p_org);
  return jsonb_build_object('plan_id', p.id, 'plan_name', p.name, 'limits', p.limits,
    'usage', jsonb_build_object(
      'vehicles', public.feature_usage(uid, p_org, 'vehicles'),
      'analyses_per_month', public.feature_usage(uid, p_org, 'analyses_per_month'),
      'members', public.feature_usage(uid, p_org, 'members')));
end $$;

-- Limite de véhicules appliquée à la création (y compris via import CSV).
create function public.enforce_vehicle_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.feature_allowed(new.owner_id, new.organization_id, 'vehicles') then
    raise exception 'plan_limit_vehicles' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger vehicle_cases_plan_limit before insert on public.vehicle_cases for each row execute function public.enforce_vehicle_limit();

-- Limite de membres appliquée quand un membre devient actif.
create function public.enforce_member_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active')
     and not public.feature_allowed(null, new.organization_id, 'members') then
    raise exception 'plan_limit_members' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger organization_members_plan_limit before insert or update of status on public.organization_members
  for each row execute function public.enforce_member_limit();

-- ─── Événements de paiement (serveur uniquement, idempotents) ───────────────
-- p_data : événement déjà vérifié et normalisé par le serveur.
--   subscription : {kind:'subscription', subscription_id, customer_id, status, plan_id, period_end, cancel_at_period_end, user_id?, organization_id?}
--   invoice      : {kind:'invoice', invoice_id, subscription_id, amount_cents, currency, status, hosted_url, period_end}
create function public.apply_billing_event(p_provider text, p_event_id text, p_type text, p_data jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  s public.subscriptions;
begin
  insert into public.billing_events (provider, provider_event_id, type) values (p_provider, p_event_id, p_type)
  on conflict (provider, provider_event_id) do nothing;
  if not found then return 'duplicate'; end if;

  if p_data ->> 'kind' = 'subscription' then
    select * into s from public.subscriptions where provider_subscription_id = p_data ->> 'subscription_id';
    if s.id is null then
      if coalesce(p_data ->> 'user_id', p_data ->> 'organization_id') is null then
        update public.billing_events set outcome = 'ignored_unknown_owner' where provider = p_provider and provider_event_id = p_event_id;
        return 'ignored';
      end if;
      insert into public.subscriptions (user_id, organization_id, plan_id, provider, provider_customer_id, provider_subscription_id,
        status, current_period_end, cancel_at_period_end)
      values (nullif(p_data ->> 'user_id', '')::uuid, nullif(p_data ->> 'organization_id', '')::uuid, p_data ->> 'plan_id', p_provider,
        p_data ->> 'customer_id', p_data ->> 'subscription_id', (p_data ->> 'status')::public.subscription_status,
        (p_data ->> 'period_end')::timestamptz, coalesce((p_data ->> 'cancel_at_period_end')::boolean, false))
      returning id into sid;
    else
      update public.subscriptions set
        plan_id = coalesce(p_data ->> 'plan_id', plan_id),
        status = (p_data ->> 'status')::public.subscription_status,
        current_period_end = coalesce((p_data ->> 'period_end')::timestamptz, current_period_end),
        cancel_at_period_end = coalesce((p_data ->> 'cancel_at_period_end')::boolean, cancel_at_period_end),
        provider_customer_id = coalesce(p_data ->> 'customer_id', provider_customer_id),
        updated_at = now()
      where id = s.id returning id into sid;
    end if;
    perform public.log_audit('billing.subscription', (select organization_id from public.subscriptions where id = sid), 'subscription', sid,
      jsonb_build_object('status', p_data ->> 'status', 'plan_id', p_data ->> 'plan_id', 'event', p_type));
  elsif p_data ->> 'kind' = 'invoice' then
    select * into s from public.subscriptions where provider_subscription_id = p_data ->> 'subscription_id';
    insert into public.invoices (subscription_id, user_id, organization_id, provider_invoice_id, amount_cents, currency, status, hosted_url, period_end)
    values (s.id, s.user_id, s.organization_id, p_data ->> 'invoice_id', (p_data ->> 'amount_cents')::int, coalesce(p_data ->> 'currency', 'eur'),
      p_data ->> 'status', p_data ->> 'hosted_url', (p_data ->> 'period_end')::timestamptz)
    on conflict (provider_invoice_id) do update set status = excluded.status, hosted_url = excluded.hosted_url;
    -- paiement échoué : l'abonnement passe « impayé » (accès conservé jusqu'à la fin de la période payée)
    if p_data ->> 'status' = 'failed' and s.id is not null then
      update public.subscriptions set status = 'past_due', updated_at = now() where id = s.id;
    end if;
  end if;
  update public.billing_events set outcome = 'applied' where provider = p_provider and provider_event_id = p_event_id;
  return 'applied';
end $$;

revoke execute on function public.subscription_grants(public.subscriptions), public.effective_plan(uuid, uuid), public.feature_usage(uuid, uuid, text),
  public.feature_allowed(uuid, uuid, text), public.my_entitlements(uuid), public.apply_billing_event(text, text, text, jsonb),
  public.enforce_vehicle_limit(), public.enforce_member_limit() from public, anon;
grant execute on function public.my_entitlements(uuid) to authenticated;
grant execute on function public.effective_plan(uuid, uuid), public.feature_usage(uuid, uuid, text), public.feature_allowed(uuid, uuid, text),
  public.apply_billing_event(text, text, text, jsonb) to service_role;
