-- ════════════════════════════════════════════════════════════════════
-- Phase 3 — Comptes, profils, organisations, invitations, rôles
-- Toute écriture sensible passe par des fonctions SECURITY DEFINER qui
-- vérifient elles-mêmes les droits (ADR-0009). RLS sur toutes les tables.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

-- ─── Types ──────────────────────────────────────────────────────────
create type public.account_type as enum ('individual', 'professional');
create type public.org_role as enum ('owner', 'admin', 'seller', 'viewer');
create type public.member_status as enum ('active', 'removed');
create type public.platform_role as enum ('editor', 'reviewer', 'support', 'admin');
create type public.data_request_type as enum ('export', 'deletion');
create type public.data_request_status as enum ('pending', 'processing', 'completed', 'rejected');

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ─── Tables ─────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  locale text not null default 'fr' check (locale in ('fr', 'en')),
  account_type public.account_type not null default 'individual',
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.platform_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  plan_id uuid,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_by uuid references auth.users (id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null,
  status public.member_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members (user_id) where status = 'active';

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.org_role not null check (role <> 'owner'),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index organization_invitations_org_idx on public.organization_invitations (organization_id);

create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type public.data_request_type not null,
  status public.data_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create unique index data_requests_one_open_idx on public.data_requests (user_id, type)
  where status in ('pending', 'processing');

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  organization_id uuid references public.organizations (id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb, -- jamais de contenu sensible ni de token
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs (organization_id, created_at desc);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger organizations_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();
create trigger organization_members_updated_at before update on public.organization_members
  for each row execute function public.set_updated_at();

-- ─── Fonctions d'accès (utilisées par les policies) ─────────────────
create function public.is_org_member(org uuid, roles public.org_role[] default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = auth.uid() and m.status = 'active'
      and (roles is null or m.role = any (roles))
  );
$$;

create function public.shares_org_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members a
    join public.organization_members b on b.organization_id = a.organization_id
    where a.user_id = auth.uid() and a.status = 'active' and b.user_id = other and b.status = 'active'
  );
$$;

create function public.has_platform_role(r public.platform_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_roles p where p.user_id = auth.uid() and p.role = r);
$$;

create function public.log_audit(p_action text, p_org uuid, p_target_type text, p_target_id uuid, p_metadata jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, organization_id, action, target_type, target_id, metadata)
  values (auth.uid(), p_org, p_action, p_target_type, p_target_id, coalesce(p_metadata, '{}'));
$$;

create function public.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

-- ─── Création automatique du profil ─────────────────────────────────
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, account_type)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 60),
    case when new.raw_user_meta_data ->> 'account_type' = 'professional'
      then 'professional'::public.account_type else 'individual'::public.account_type end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Garde-fou : une organisation garde toujours au moins un owner actif ───
create function public.ensure_org_has_owner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.role = 'owner' and old.status = 'active'
     -- suppression en cascade de l'organisation entière : rien à protéger
     and exists (select 1 from public.organizations where id = old.organization_id)
     and not exists (
       select 1 from public.organization_members
       where organization_id = old.organization_id and role = 'owner' and status = 'active'
     ) then
    raise exception 'last_owner' using errcode = 'P0001';
  end if;
  return null;
end $$;
create trigger organization_members_keep_owner after update or delete on public.organization_members
  for each row execute function public.ensure_org_has_owner();

-- ─── RPC : organisations ────────────────────────────────────────────
create function public.create_organization(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  org uuid;
begin
  insert into public.organizations (name, created_by) values (btrim(p_name), uid) returning id into org;
  insert into public.organization_members (organization_id, user_id, role) values (org, uid, 'owner');
  update public.profiles set account_type = 'professional' where id = uid;
  perform public.log_audit('organization.create', org, 'organization', org);
  return org;
end $$;

create function public.create_invitation(p_org uuid, p_email text, p_role public.org_role) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  raw text;
  inv uuid;
begin
  if not public.is_org_member(p_org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role = 'owner' then
    raise exception 'invalid_role' using errcode = 'P0001';
  end if;
  -- Une seule invitation ouverte par e-mail et organisation
  update public.organization_invitations set revoked_at = now()
  where organization_id = p_org and lower(email) = lower(btrim(p_email))
    and accepted_at is null and revoked_at is null;

  raw := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.organization_invitations (organization_id, email, role, token_hash, invited_by)
  values (p_org, lower(btrim(p_email)), p_role, encode(extensions.digest(raw, 'sha256'), 'hex'), uid)
  returning id into inv;
  perform public.log_audit('invitation.create', p_org, 'invitation', inv, jsonb_build_object('role', p_role));
  return raw; -- renvoyé une seule fois, seul le hash est stocké
end $$;

create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
begin
  perform public.require_user();
  select organization_id into org from public.organization_invitations where id = p_id;
  if org is null or not public.is_org_member(org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.organization_invitations set revoked_at = now() where id = p_id and accepted_at is null;
  perform public.log_audit('invitation.revoke', org, 'invitation', p_id);
end $$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  inv public.organization_invitations;
  my_email text;
begin
  select * into inv from public.organization_invitations
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and accepted_at is null and revoked_at is null and expires_at > now()
  for update;
  if inv.id is null then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  select lower(email) into my_email from auth.users where id = uid;
  if my_email is distinct from inv.email then
    raise exception 'invitation_email_mismatch' using errcode = 'P0001';
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (inv.organization_id, uid, inv.role)
  on conflict (organization_id, user_id) do update set role = excluded.role, status = 'active';
  update public.organization_invitations set accepted_at = now(), accepted_by = uid where id = inv.id;
  perform public.log_audit('invitation.accept', inv.organization_id, 'invitation', inv.id);
  return inv.organization_id;
end $$;

create function public.update_member_role(p_org uuid, p_user uuid, p_role public.org_role) returns void
language plpgsql security definer set search_path = '' as $$
declare
  current_role_ public.org_role;
begin
  perform public.require_user();
  select role into current_role_ from public.organization_members
  where organization_id = p_org and user_id = p_user and status = 'active';
  if current_role_ is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- owner/admin gèrent les membres ; seul un owner touche au rôle owner
  if not public.is_org_member(p_org, array['owner', 'admin']::public.org_role[])
     or ((p_role = 'owner' or current_role_ = 'owner')
         and not public.is_org_member(p_org, array['owner']::public.org_role[])) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.organization_members set role = p_role where organization_id = p_org and user_id = p_user;
  perform public.log_audit('member.role_change', p_org, 'user', p_user,
    jsonb_build_object('from', current_role_, 'to', p_role));
end $$;

create function public.remove_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  target_role public.org_role;
begin
  select role into target_role from public.organization_members
  where organization_id = p_org and user_id = p_user and status = 'active';
  if target_role is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- quitter soi-même est permis ; sinon owner/admin, et seul un owner retire un owner
  if p_user <> uid and (
       not public.is_org_member(p_org, array['owner', 'admin']::public.org_role[])
       or (target_role = 'owner' and not public.is_org_member(p_org, array['owner']::public.org_role[]))
     ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.organization_members set status = 'removed' where organization_id = p_org and user_id = p_user;
  perform public.log_audit('member.remove', p_org, 'user', p_user);
end $$;

-- ─── RPC : droits RGPD ──────────────────────────────────────────────
create function public.request_data(p_type public.data_request_type) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.require_user();
  req uuid;
begin
  select id into req from public.data_requests
  where user_id = uid and type = p_type and status in ('pending', 'processing');
  if req is null then
    insert into public.data_requests (user_id, type) values (uid, p_type) returning id into req;
    perform public.log_audit('data_request.create', null, 'data_request', req, jsonb_build_object('type', p_type));
  end if;
  return req;
end $$;

-- ─── RLS ────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.platform_roles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.data_requests enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_org_with(id) or public.has_platform_role('admin'));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy platform_roles_select on public.platform_roles for select to authenticated
  using (user_id = auth.uid() or public.has_platform_role('admin'));

create policy organizations_select on public.organizations for select to authenticated
  using (public.is_org_member(id) or public.has_platform_role('admin'));
create policy organizations_update on public.organizations for update to authenticated
  using (public.is_org_member(id, array['owner', 'admin']::public.org_role[]))
  with check (public.is_org_member(id, array['owner', 'admin']::public.org_role[]));
create policy organizations_delete on public.organizations for delete to authenticated
  using (public.is_org_member(id, array['owner']::public.org_role[]));

create policy organization_members_select on public.organization_members for select to authenticated
  using (public.is_org_member(organization_id) or public.has_platform_role('admin'));

create policy organization_invitations_select on public.organization_invitations for select to authenticated
  using (public.is_org_member(organization_id, array['owner', 'admin']::public.org_role[]));

create policy data_requests_select on public.data_requests for select to authenticated
  using (user_id = auth.uid() or public.has_platform_role('admin'));

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.has_platform_role('admin')
         or (organization_id is not null and public.is_org_member(organization_id, array['owner', 'admin']::public.org_role[])));

-- ─── Privilèges : anon n'a rien, authenticated n'écrit que via RPC ou colonnes listées ───
revoke all on public.profiles, public.platform_roles, public.organizations, public.organization_members,
  public.organization_invitations, public.data_requests, public.audit_logs from anon, authenticated;
grant select on public.profiles, public.platform_roles, public.organizations, public.organization_members,
  public.organization_invitations, public.data_requests, public.audit_logs to authenticated;
grant update (display_name, avatar_url, locale, account_type, preferences) on public.profiles to authenticated;
grant update (name) on public.organizations to authenticated;
grant delete on public.organizations to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_org_member(uuid, public.org_role[]), public.shares_org_with(uuid),
  public.has_platform_role(public.platform_role), public.create_organization(text),
  public.create_invitation(uuid, text, public.org_role), public.revoke_invitation(uuid),
  public.accept_invitation(text), public.update_member_role(uuid, uuid, public.org_role),
  public.remove_member(uuid, uuid), public.request_data(public.data_request_type) to authenticated;
