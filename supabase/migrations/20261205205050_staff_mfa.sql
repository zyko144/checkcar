-- Phase 12 — MFA obligatoire pour les rôles sensibles (admin, support) : leurs droits n'existent qu'avec une session aal2 (TOTP vérifié).
create or replace function public.has_platform_role(r public.platform_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_roles p where p.user_id = auth.uid() and p.role = r)
    and (r not in ('admin', 'support') or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
$$;
