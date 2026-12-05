-- Tests phase 11 : back-office réservé, suspension, rôles contrôlés, support sans fuite des notes internes, notifications.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@checkcar.fr'), ('00000000-0000-0000-0000-0000000000a5', 'support@checkcar.fr');
insert into public.platform_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'admin'), ('00000000-0000-0000-0000-0000000000a5', 'support');
insert into public.organizations (id, name) values ('11111111-0000-0000-0000-000000000001', 'Garage X');
insert into public.organization_members (organization_id, user_id, role) values ('11111111-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-00000000000b', 'owner');
set local role authenticated;

-- ── Notifications : bienvenue créée, chacun ne voit que les siennes ──
select tests.login('a0000000-0000-0000-0000-00000000000a');
select tests.ok((select count(*) = 1 and bool_and(type = 'welcome') from public.notifications), 'notification de bienvenue');
update public.notifications set read_at = now();
select tests.ok((select bool_and(read_at is not null) from public.notifications), 'marquée comme lue');
select tests.throws($q$update public.notifications set title = 'x'$q$, 'permission denied', 'contenu non modifiable');
select tests.throws($q$select * from public.email_outbox$q$, 'permission denied', 'file d''e-mails invisible');

-- ── Support : ticket, réponse, note interne ──
insert into tests.vars values ('c', public.save_case(null, null, '{"make":"Peugeot"}'));
insert into tests.vars values ('t', public.create_ticket('analysis', 'Analyse bloquée', 'L’analyse ne se lance pas.', (select v::uuid from tests.vars where k = 'c')));
select tests.throws($q$select public.reply_ticket((select v::uuid from tests.vars where k = 't'), 'note', true)$q$, 'forbidden', 'utilisateur ne fait pas de note interne');
select tests.throws($q$select public.admin_search('a')$q$, 'forbidden', 'utilisateur sans accès admin');
select tests.ok((select public.support_case_metadata((select v::uuid from tests.vars where k = 'c')) is null), 'métadonnées de diagnostic refusées hors équipe');

select tests.login('00000000-0000-0000-0000-0000000000a5'); -- support
select tests.ok((select count(*) = 1 from public.support_tickets), 'support voit le ticket');
select public.reply_ticket((select v::uuid from tests.vars where k = 't'), 'Note : erreur fournisseur IA', true);
select public.reply_ticket((select v::uuid from tests.vars where k = 't'), 'Bonjour, c’est corrigé.', false);
select tests.ok((select (public.support_case_metadata((select v::uuid from tests.vars where k = 'c')) ->> 'photos')::int = 0), 'support voit les métadonnées du dossier');
select tests.ok((select count(*) = 0 from public.vehicle_cases), 'support n''ouvre pas le dossier lui-même');
select tests.throws($q$select public.admin_set_user_suspension('a0000000-0000-0000-0000-00000000000a', true, 'abus répété')$q$, 'forbidden', 'support ne suspend pas');

select tests.login('a0000000-0000-0000-0000-00000000000a');
select tests.ok((select count(*) = 2 from public.support_messages), 'utilisateur voit ses messages et la réponse');
select tests.ok((select count(*) = 0 from public.support_messages where internal), 'note interne invisible pour l''utilisateur');
select tests.ok((select status = 'waiting_user' from public.support_tickets), 'ticket en attente de l''utilisateur');
select tests.ok((select count(*) = 1 from public.notifications where type = 'ticket_reply'), 'notification de réponse');
select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.support_tickets) and (select count(*) = 0 from public.support_messages), 'autre utilisateur ne voit rien');

-- ── Signalement ──
insert into public.reports (target_type, target_id, reason, message) values ('organization', '11111111-0000-0000-0000-000000000001', 'fraud', 'Faux garage');
select tests.throws($q$update public.reports set status = 'resolved'$q$, 'permission denied', 'l''auteur ne traite pas son signalement');

-- ── Admin : suspension, rôles, organisations ──
select tests.login('00000000-0000-0000-0000-0000000000ad', 'aal1');
select tests.throws($q$select public.admin_search('t.fr')$q$, 'forbidden', 'admin sans MFA (aal1) : aucun droit');
select tests.ok((select not public.is_staff()), 'admin sans MFA : pas staff');
select tests.login('00000000-0000-0000-0000-0000000000ad');
select tests.ok((select jsonb_array_length(public.admin_search('t.fr') -> 'users') = 2), 'recherche d''utilisateurs');
select tests.throws($q$select public.admin_set_user_suspension('a0000000-0000-0000-0000-00000000000a', true, '')$q$, 'reason_required', 'motif obligatoire');
select public.admin_set_user_suspension('a0000000-0000-0000-0000-00000000000a', true, 'Fraude avérée');
select tests.throws($q$select public.admin_set_platform_role('00000000-0000-0000-0000-0000000000ad', 'admin', false, 'départ prévu')$q$, 'last_admin', 'impossible de retirer le dernier admin');
select tests.throws($q$select public.admin_set_platform_role('00000000-0000-0000-0000-0000000000ad', 'editor', true, 'auto-promotion')$q$, 'cannot_target_self', 'pas d''auto-attribution');
select public.admin_set_platform_role('b0000000-0000-0000-0000-00000000000b', 'editor', true, 'Rédacteur bénévole');
select public.admin_set_org_suspension('11111111-0000-0000-0000-000000000001', true, 'Signalement fraude confirmé');
select public.handle_report((select id from public.reports), 'resolved', 'Organisation suspendue');
select tests.ok((select count(*) >= 4 from public.admin_audit_logs()), 'actions journalisées');
select tests.ok((select (public.admin_health() ->> 'tickets_open')::int = 1), 'tableau de santé');

select tests.login('a0000000-0000-0000-0000-00000000000a');
select tests.throws($q$select public.save_case(null, null, '{"make":"X"}')$q$, 'account_suspended', 'compte suspendu : plus d''écriture');
select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select not public.is_org_member('11111111-0000-0000-0000-000000000001')), 'organisation suspendue : accès coupé');
select tests.ok((select count(*) = 1 from public.platform_roles where user_id = auth.uid()), 'rôle accordé visible');
insert into public.reports (target_type, reason) select 'other', 'other' from generate_series(1, 20 - (select count(*)::int from public.reports where reporter_id = auth.uid()));
select tests.throws($q$insert into public.reports (target_type, reason) values ('other', 'other')$q$, 'quota_exceeded', 'signalements limités à 20 par jour');

rollback;
\echo '✔ backoffice_rls : tous les tests passent'
