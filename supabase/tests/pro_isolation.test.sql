-- Tests phase 9 : isolation entre deux entreprises, permissions par rôle, révocation d'un membre.
-- Org X : O owner, A admin, S seller, S2 seller, V viewer. Org Y : Z owner.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'o@x.fr'), ('00000000-0000-0000-0000-0000000000a5', 'a@x.fr'),
  ('00000000-0000-0000-0000-0000000000a2', 's@x.fr'), ('00000000-0000-0000-0000-0000000000a6', 's2@x.fr'),
  ('00000000-0000-0000-0000-0000000000a3', 'v@x.fr'), ('00000000-0000-0000-0000-0000000000a4', 'z@y.fr');
insert into public.organizations (id, name) values
  ('11111111-0000-0000-0000-000000000001', 'Garage X'), ('22222222-0000-0000-0000-000000000002', 'Garage Y');
insert into public.organization_members (organization_id, user_id, role) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a5', 'admin'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a2', 'seller'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a6', 'seller'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a3', 'viewer'),
  ('22222222-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a4', 'owner');
set local role authenticated;

-- Données de X : un dossier créé par O, avec document, visite et lien de partage
select tests.login('00000000-0000-0000-0000-0000000000a1');
insert into tests.vars values ('cx', public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"Peugeot","model":"308","year":2019,"mileage_km":72000,"price_eur":14990}'));
insert into tests.vars values ('cx2', public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"Renault"}'));
insert into storage.objects (bucket_id, name) values ('case-documents', 'cases/' || (select v from tests.vars where k = 'cx') || '/ct.pdf');
insert into public.vehicle_documents (case_id, storage_path, document_type, file_name, mime, size_bytes)
  values ((select v::uuid from tests.vars where k = 'cx'), 'cases/' || (select v from tests.vars where k = 'cx') || '/ct.pdf', 'technical_inspection', 'ct.pdf', 'application/pdf', 10);
select public.start_visit((select v::uuid from tests.vars where k = 'cx'), 'visit@1', '[{"key":"a","step":"s","label":"l"}]');
select public.create_share_link((select v::uuid from tests.vars where k = 'cx'), array['vehicle'], 7);
reset role;
insert into public.analysis_runs (case_id, requested_by, status, result) values ((select v::uuid from tests.vars where k = 'cx'), '00000000-0000-0000-0000-0000000000a1', 'succeeded', '{}');
set local role authenticated;

-- ── Isolation : Z (org Y) ne voit rien de X ──
select tests.login('00000000-0000-0000-0000-0000000000a4');
select tests.ok((select count(*) = 0 from public.vehicle_cases), 'Y ne voit pas les véhicules de X');
select tests.ok((select count(*) = 0 from public.vehicle_documents), 'Y ne voit pas les documents de X');
select tests.ok((select count(*) = 0 from public.analysis_runs), 'Y ne voit pas les rapports de X');
select tests.ok((select count(*) = 0 from public.visits), 'Y ne voit pas les visites de X');
select tests.ok((select count(*) = 0 from public.share_links), 'Y ne voit pas les partages de X');
select tests.ok((select count(*) = 0 from public.organization_members where organization_id = '11111111-0000-0000-0000-000000000001'), 'Y ne voit pas les membres de X');
select tests.ok((select count(*) = 0 from storage.objects where bucket_id = 'case-documents'), 'Y ne lit pas les fichiers de X');
select tests.throws($q$select public.org_stats('11111111-0000-0000-0000-000000000001')$q$, 'forbidden', 'Y ne lit pas les statistiques de X');
select tests.throws($q$select public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"Intrus"}')$q$, 'forbidden', 'un ID d''organisation fourni ne suffit pas');
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'cx'), null, '{"price_eur":1}')$q$, 'forbidden', 'Y ne modifie pas un dossier de X');
select tests.throws($q$select public.assign_case((select v::uuid from tests.vars where k = 'cx'), '00000000-0000-0000-0000-0000000000a4')$q$, 'forbidden', 'Y ne s''affecte pas un dossier de X');
select tests.throws($q$select public.update_organization('11111111-0000-0000-0000-000000000001', 'Volé')$q$, 'forbidden', 'Y ne renomme pas X');

-- ── Rôles dans X ──
select tests.login('00000000-0000-0000-0000-0000000000a3'); -- viewer
select tests.ok((select count(*) = 2 from public.vehicle_cases), 'viewer lit le parc');
select tests.ok((select (public.org_stats('11111111-0000-0000-0000-000000000001') -> 'cases' ->> 'active')::int >= 0), 'viewer lit les statistiques');
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'cx'), null, '{"price_eur":1}')$q$, 'forbidden', 'viewer ne modifie pas');
select tests.throws($q$select public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"X"}')$q$, 'forbidden', 'viewer ne crée pas');
select tests.throws($q$select public.assign_case((select v::uuid from tests.vars where k = 'cx'), '00000000-0000-0000-0000-0000000000a3')$q$, 'forbidden', 'viewer n''affecte pas');

select tests.login('00000000-0000-0000-0000-0000000000a2'); -- seller S
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'cx'), null, '{"price_eur":1}')$q$, 'forbidden', 'vendeur ne modifie pas un dossier non affecté');
select tests.throws($q$select public.assign_case((select v::uuid from tests.vars where k = 'cx'), '00000000-0000-0000-0000-0000000000a2')$q$, 'forbidden', 'vendeur ne s''affecte pas lui-même');
select tests.throws($q$select public.update_organization('11111111-0000-0000-0000-000000000001', 'Nouveau')$q$, 'forbidden', 'vendeur ne gère pas l''organisation');

select tests.login('00000000-0000-0000-0000-0000000000a5'); -- admin
select tests.throws($q$select public.assign_case((select v::uuid from tests.vars where k = 'cx'), '00000000-0000-0000-0000-0000000000a3')$q$, 'invalid_assignee', 'pas d''affectation à un lecteur');
select tests.throws($q$select public.assign_case((select v::uuid from tests.vars where k = 'cx'), '00000000-0000-0000-0000-0000000000a4')$q$, 'invalid_assignee', 'pas d''affectation hors organisation');
select public.assign_case((select v::uuid from tests.vars where k = 'cx'), '00000000-0000-0000-0000-0000000000a2');
select public.update_organization('11111111-0000-0000-0000-000000000001', 'Garage X Pro');
select tests.ok((select (public.org_stats('11111111-0000-0000-0000-000000000001') -> 'cases' ->> 'incomplete')::int = 1), 'statistique « incomplets » exacte');

select tests.login('00000000-0000-0000-0000-0000000000a2'); -- seller S, désormais affecté
select public.save_case((select v::uuid from tests.vars where k = 'cx'), null, '{"price_eur":14500}');
select tests.ok((select price_eur = 14500 from public.vehicle_cases where id = (select v::uuid from tests.vars where k = 'cx')), 'vendeur modifie le dossier qui lui est affecté');
select tests.login('00000000-0000-0000-0000-0000000000a6'); -- seller S2
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'cx'), null, '{"price_eur":1}')$q$, 'forbidden', 'un autre vendeur ne modifie pas ce dossier');

-- ── Révocation immédiate ──
select tests.login('00000000-0000-0000-0000-0000000000a1');
select public.remove_member('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a2');
select tests.login('00000000-0000-0000-0000-0000000000a2');
select tests.ok((select count(*) = 0 from public.vehicle_cases), 'membre retiré : plus aucun véhicule visible');
select tests.ok((select count(*) = 0 from public.vehicle_documents), 'membre retiré : plus aucun document');
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'cx'), null, '{"price_eur":1}')$q$, 'forbidden', 'membre retiré : même son dossier affecté est fermé');
select tests.throws($q$select public.org_stats('11111111-0000-0000-0000-000000000001')$q$, 'forbidden', 'membre retiré : plus de statistiques');

rollback;
\echo '✔ pro_isolation : tous les tests passent'
