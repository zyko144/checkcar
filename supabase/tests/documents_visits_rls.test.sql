-- Tests phase 7 : documents et visites. A = propriétaire ; B = autre particulier ; V = viewer de l'org X.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr'),
  ('00000000-0000-0000-0000-0000000000a1', 'o@t.fr'), ('00000000-0000-0000-0000-0000000000a3', 'v@t.fr');
insert into public.organizations (id, name) values ('11111111-0000-0000-0000-000000000001', 'Org X');
insert into public.organization_members (organization_id, user_id, role) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a3', 'viewer');
set local role authenticated;

select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into tests.vars values ('c', public.save_case(null, null, '{"make":"Peugeot","model":"308"}'));
select tests.login('00000000-0000-0000-0000-0000000000a1');
insert into tests.vars values ('co', public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"Renault","model":"Clio"}'));

-- ── Documents ──
select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into storage.objects (bucket_id, name) values ('case-documents', 'cases/' || (select v from tests.vars where k = 'c') || '/ct.pdf');
insert into public.vehicle_documents (case_id, storage_path, document_type, file_name, mime, size_bytes)
  values ((select v::uuid from tests.vars where k = 'c'), 'cases/' || (select v from tests.vars where k = 'c') || '/ct.pdf', 'technical_inspection', 'ct.pdf', 'application/pdf', 1000);
select tests.ok((select count(*) = 1 from public.vehicle_documents), 'A ajoute un document');
select tests.throws($q$insert into public.vehicle_documents (case_id, storage_path, document_type, file_name, mime, size_bytes, status)
  values ((select v::uuid from tests.vars where k = 'c'), 'cases/' || (select v from tests.vars where k = 'c') || '/x.pdf', 'invoice', 'x.pdf', 'application/pdf', 10, 'extracted')$q$, 'permission denied', 'statut de traitement non modifiable par le client');
select tests.throws($q$update public.vehicle_documents set extraction = '{"mileage_km":1}'$q$, 'permission denied', 'extraction non modifiable par le client');
select tests.throws($q$insert into public.vehicle_documents (case_id, storage_path, document_type, file_name, mime, size_bytes)
  values ((select v::uuid from tests.vars where k = 'c'), 'cases/' || (select v from tests.vars where k = 'c') || '/e.exe', 'invoice', 'e.exe', 'application/x-msdownload', 10)$q$, 'check', 'type de fichier refusé');
select tests.throws($q$insert into public.vehicle_documents (case_id, storage_path, document_type, file_name, mime, size_bytes)
  values ((select v::uuid from tests.vars where k = 'c'), 'cases/' || (select v from tests.vars where k = 'c') || '/big.pdf', 'invoice', 'big.pdf', 'application/pdf', 20000000)$q$, 'check', 'fichier trop lourd refusé');
update public.vehicle_documents set comment = 'CT de mars', document_date = '2025-03-01';
select tests.ok((select comment = 'CT de mars' from public.vehicle_documents), 'A modifie commentaire et date');

select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.vehicle_documents), 'B ne voit pas les documents de A');
select tests.throws($q$insert into storage.objects (bucket_id, name) values ('case-documents', 'cases/' || (select v from tests.vars where k = 'c') || '/intrus.pdf')$q$, 'row-level security', 'B ne dépose pas de fichier chez A');
select tests.ok((select count(*) = 0 from storage.objects where bucket_id = 'case-documents'), 'B ne lit pas les fichiers de A');
delete from public.vehicle_documents;
select tests.login('a0000000-0000-0000-0000-00000000000a');
select tests.ok((select count(*) = 1 from public.vehicle_documents), 'suppression par B sans effet');

-- ── Visites ──
insert into tests.vars values ('v', public.start_visit((select v::uuid from tests.vars where k = 'c'), 'visit@1',
  '[{"key":"ext_body","step":"Extérieur","label":"Carrosserie"},{"key":"eng_noise","step":"Moteur","label":"Bruits"}]'));
select tests.ok((select public.start_visit((select v::uuid from tests.vars where k = 'c'), 'visit@1', '[]') = (select v::uuid from tests.vars where k = 'v')), 'reprise de la visite en cours');
select tests.ok((select count(*) = 2 from public.visit_items), 'points créés');
select public.set_visit_item((select id from public.visit_items where item_key = 'ext_body'), 'issue_found', 'Rayure aile AR', null);
select tests.ok((select status = 'issue_found' and updated_by = auth.uid() and updated_at is not null from public.visit_items where item_key = 'ext_body'), 'observation datée et signée');
select tests.throws($q$select public.set_visit_item((select id from public.visit_items where item_key = 'ext_body'), 'checked_ok', null, 'cases/autre/p.jpg')$q$, 'invalid_photo', 'photo hors du dossier refusée');
select tests.throws($q$update public.visit_items set status = 'checked_ok'$q$, 'permission denied', 'pas d''écriture directe');

select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.visit_items), 'B ne voit pas la visite de A');
select tests.throws($q$select public.set_visit_item((select id from public.visit_items limit 1), 'checked_ok', null, null)$q$, 'forbidden', 'B ne peut pas annoter');
select tests.throws($q$select public.start_visit((select v::uuid from tests.vars where k = 'c'), 'visit@1', '[{"key":"a","step":"s","label":"l"}]')$q$, 'forbidden', 'B ne démarre pas de visite chez A');

select tests.login('a0000000-0000-0000-0000-00000000000a');
select public.set_visit_completed((select v::uuid from tests.vars where k = 'v'), true);
select tests.throws($q$select public.set_visit_item((select id from public.visit_items where item_key = 'eng_noise'), 'checked_ok', null, null)$q$, 'visit_completed', 'visite terminée non modifiable');
select tests.ok((select public.start_visit((select v::uuid from tests.vars where k = 'c'), 'visit@1', '[{"key":"x","step":"s","label":"l"}]') <> (select v::uuid from tests.vars where k = 'v')), 'nouvelle visite après la précédente');

-- Org : viewer lit, n'écrit pas
select tests.login('00000000-0000-0000-0000-0000000000a1');
select public.start_visit((select v::uuid from tests.vars where k = 'co'), 'visit@1', '[{"key":"a","step":"s","label":"l"}]');
select tests.login('00000000-0000-0000-0000-0000000000a3');
select tests.ok((select count(*) = 1 from public.visits), 'viewer lit la visite de son organisation');
select tests.throws($q$select public.set_visit_item((select id from public.visit_items limit 1), 'checked_ok', null, null)$q$, 'forbidden', 'viewer n''annote pas');

rollback;
\echo '✔ documents_visits_rls : tous les tests passent'
