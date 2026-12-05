-- Tests d'isolation phase 3 : 5 utilisateurs, 2 organisations.
-- A = owner org X, B = owner org Y, C = seller X, D = viewer X, E = extérieur.
-- Tout s'exécute dans une transaction annulée à la fin : aucune donnée ne reste.
begin;

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'ÉCHEC : %', label; end if;
  raise notice 'ok — %', label;
end $$;

-- Exécute `q` avec les droits courants et vérifie qu'une erreur contenant `expected` est levée
create function tests.throws(q text, expected text, label text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'ÉCHEC (aucune erreur) : %', label;
exception when others then
  if sqlerrm like 'ÉCHEC%' then raise; end if;
  if position(expected in sqlerrm) = 0 then
    raise exception 'ÉCHEC : % — erreur inattendue : %', label, sqlerrm;
  end if;
  raise notice 'ok — %', label;
end $$;

create function tests.login(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
grant execute on all functions in schema tests to anon, authenticated;
create table tests.vars (k text primary key, v text);
grant all on tests.vars to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.fr', '{"display_name":"Alice","account_type":"professional"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.fr', '{"display_name":"Bob"}'),
  ('cccccccc-0000-0000-0000-000000000003', 'c@test.fr', '{"display_name":"Chloé"}'),
  ('dddddddd-0000-0000-0000-000000000004', 'd@test.fr', '{"display_name":"David"}'),
  ('eeeeeeee-0000-0000-0000-000000000005', 'e@test.fr', '{"display_name":"Eve"}');

select tests.ok((select count(*) = 5 from public.profiles), 'trigger : un profil créé par utilisateur');
select tests.ok((select account_type = 'professional' from public.profiles where display_name = 'Alice'), 'trigger : type de compte repris des métadonnées');

-- ── anon ──
set local role anon;
select tests.throws('select * from public.profiles', 'permission denied', 'anon ne lit pas les profils');
select tests.throws($q$select public.create_organization('X')$q$, 'permission denied', 'anon ne crée pas d''organisation');

-- ── A crée X ; B crée Y ──
set local role authenticated;
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
insert into tests.vars values ('x', public.create_organization('Garage X'));
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');
insert into tests.vars values ('y', public.create_organization('Concession Y'));

-- ── Profils ──
select tests.ok((select count(*) = 1 from public.profiles), 'B ne voit que son propre profil');
update public.profiles set display_name = 'piraté' where display_name = 'Alice';
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select tests.ok((select display_name = 'Alice' from public.profiles where id = auth.uid()), 'B ne peut pas modifier le profil de A');
select tests.throws($q$update public.profiles set id = gen_random_uuid() where id = auth.uid()$q$, 'permission denied', 'colonne id non modifiable');

-- ── Isolation des organisations ──
select tests.ok((select count(*) = 1 from public.organizations), 'A ne voit que son organisation');
select tests.ok((select not exists (select 1 from public.organizations where id = (select v::uuid from tests.vars where k = 'y'))), 'A ne voit pas Y');
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');
select tests.ok((select count(*) = 0 from public.organization_members where organization_id = (select v::uuid from tests.vars where k = 'x')), 'B ne voit pas les membres de X');
select tests.throws($q$select public.create_invitation((select v::uuid from tests.vars where k = 'x'), 'pirate@test.fr', 'admin')$q$, 'forbidden', 'B ne peut pas inviter dans X');
select tests.throws($q$insert into public.organization_members values ((select v::uuid from tests.vars where k = 'x'), auth.uid(), 'owner')$q$, 'permission denied', 'B ne peut pas s''ajouter directement à X');
select tests.throws($q$insert into public.platform_roles (user_id, role) values (auth.uid(), 'admin')$q$, 'permission denied', 'B ne peut pas se donner un rôle plateforme');
update public.organizations set name = 'Piraté' where id = (select v::uuid from tests.vars where k = 'x');

-- ── Invitations ──
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select tests.ok((select name = 'Garage X' from public.organizations where id = (select v::uuid from tests.vars where k = 'x')), 'B ne peut pas renommer X');
select tests.throws($q$select public.create_invitation((select v::uuid from tests.vars where k = 'x'), 'z@test.fr', 'owner')$q$, 'invalid_role', 'impossible d''inviter un owner');
insert into tests.vars values ('tc', public.create_invitation((select v::uuid from tests.vars where k = 'x'), 'C@test.fr', 'seller'));
insert into tests.vars values ('td', public.create_invitation((select v::uuid from tests.vars where k = 'x'), 'd@test.fr', 'viewer'));
select tests.ok((select count(*) = 2 from public.organization_invitations), 'A voit les invitations de X');
select tests.ok((select bool_and(token_hash <> (select v from tests.vars where k = 'tc')) from public.organization_invitations), 'le token brut n''est pas stocké');

select tests.login('eeeeeeee-0000-0000-0000-000000000005');
select tests.throws($q$select public.accept_invitation((select v from tests.vars where k = 'tc'))$q$, 'invitation_email_mismatch', 'E ne peut pas utiliser l''invitation de C');
select tests.throws($q$select public.accept_invitation('jeton-bidon')$q$, 'invitation_invalid', 'jeton inconnu refusé');

select tests.login('cccccccc-0000-0000-0000-000000000003');
select public.accept_invitation((select v from tests.vars where k = 'tc'));
select tests.ok((select count(*) = 1 from public.organizations), 'C voit X après acceptation');
select tests.throws($q$select public.accept_invitation((select v from tests.vars where k = 'tc'))$q$, 'invitation_invalid', 'une invitation ne sert qu''une fois');
select tests.ok((select count(*) = 0 from public.organization_invitations), 'un seller ne voit pas les invitations');
select tests.throws($q$select public.create_invitation((select v::uuid from tests.vars where k = 'x'), 'f@test.fr', 'viewer')$q$, 'forbidden', 'un seller ne peut pas inviter');
select tests.ok((select count(*) = 2 from public.profiles), 'C voit le profil de A (même organisation), pas les autres');
select tests.ok((select count(*) = 0 from public.audit_logs), 'un seller ne lit pas le journal d''audit');

select tests.login('dddddddd-0000-0000-0000-000000000004');
select public.accept_invitation((select v from tests.vars where k = 'td'));
update public.organizations set name = 'Viewer' where id = (select v::uuid from tests.vars where k = 'x');
select tests.ok((select name = 'Garage X' from public.organizations), 'un viewer ne peut pas renommer l''organisation');
select tests.throws($q$select public.remove_member((select v::uuid from tests.vars where k = 'x'), 'cccccccc-0000-0000-0000-000000000003')$q$, 'forbidden', 'un viewer ne retire pas de membre');

-- ── Invitation expirée ──
reset role;
update public.organization_invitations set accepted_at = null, expires_at = now() - interval '1 day'
where token_hash = encode(extensions.digest((select v from tests.vars where k = 'td'), 'sha256'), 'hex');
set local role authenticated;
select tests.throws($q$select public.accept_invitation((select v from tests.vars where k = 'td'))$q$, 'invitation_invalid', 'invitation expirée refusée');

-- ── Rôles et dernier owner ──
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select public.update_member_role((select v::uuid from tests.vars where k = 'x'), 'dddddddd-0000-0000-0000-000000000004', 'admin');
select tests.login('dddddddd-0000-0000-0000-000000000004');
select tests.throws($q$select public.remove_member((select v::uuid from tests.vars where k = 'x'), 'aaaaaaaa-0000-0000-0000-000000000001')$q$, 'forbidden', 'un admin ne retire pas un owner');
select tests.throws($q$select public.update_member_role((select v::uuid from tests.vars where k = 'x'), 'dddddddd-0000-0000-0000-000000000004', 'owner')$q$, 'forbidden', 'un admin ne se promeut pas owner');
select tests.ok((select count(*) > 0 from public.audit_logs), 'un admin lit le journal d''audit de son organisation');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select tests.throws($q$select public.remove_member((select v::uuid from tests.vars where k = 'x'), auth.uid())$q$, 'last_owner', 'le dernier owner ne peut pas partir');
select tests.throws($q$select public.update_member_role((select v::uuid from tests.vars where k = 'x'), auth.uid(), 'admin')$q$, 'last_owner', 'le dernier owner ne peut pas se rétrograder');

-- ── Retrait d'un membre : perte d'accès immédiate ──
select public.remove_member((select v::uuid from tests.vars where k = 'x'), 'cccccccc-0000-0000-0000-000000000003');
select tests.login('cccccccc-0000-0000-0000-000000000003');
select tests.ok((select count(*) = 0 from public.organizations), 'un membre retiré ne voit plus l''organisation');
select tests.ok((select count(*) = 1 from public.profiles), 'un membre retiré ne voit plus les profils de l''équipe');

-- ── Demandes RGPD ──
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
insert into tests.vars values ('r1', public.request_data('deletion'));
select tests.ok((select public.request_data('deletion') = (select v::uuid from tests.vars where k = 'r1')), 'une seule demande de suppression ouverte');
select tests.login('bbbbbbbb-0000-0000-0000-000000000002');
select tests.ok((select count(*) = 0 from public.data_requests), 'B ne voit pas les demandes de A');

-- ── Suppression d'organisation ──
select tests.login('dddddddd-0000-0000-0000-000000000004');
delete from public.organizations where id = (select v::uuid from tests.vars where k = 'x');
select tests.ok((select count(*) = 1 from public.organizations), 'un admin ne supprime pas l''organisation');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
delete from public.organizations where id = (select v::uuid from tests.vars where k = 'x');
select tests.ok((select count(*) = 0 from public.organizations), 'l''owner supprime son organisation (membres en cascade)');

rollback;
\echo '✔ accounts_rls : tous les tests passent'
