-- Bêta : liste d'attente des abonnements (« Me prévenir »). Une ligne par utilisateur et par offre.
create table public.waitlist_signups (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  plan_id text not null references public.plans (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, plan_id)
);
alter table public.waitlist_signups enable row level security;
create policy waitlist_select on public.waitlist_signups for select to authenticated
  using (user_id = auth.uid() or public.has_platform_role('admin'));
create policy waitlist_insert on public.waitlist_signups for insert to authenticated with check (user_id = auth.uid());
create policy waitlist_delete on public.waitlist_signups for delete to authenticated using (user_id = auth.uid());
revoke all on public.waitlist_signups from anon, authenticated;
grant select, delete on public.waitlist_signups to authenticated;
grant insert (plan_id) on public.waitlist_signups to authenticated;
