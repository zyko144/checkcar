-- Tests phase 4 : dossiers, provenance, photos, favoris.
-- A = particulier ; B = particulier ; O = owner org X ; S = seller X ; V = viewer X ; Z = owner org Y.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr'),
  ('00000000-0000-0000-0000-0000000000a1', 'o@t.fr'), ('00000000-0000-0000-0000-0000000000a2', 's@t.fr'),
  ('00000000-0000-0000-0000-0000000000a3', 'v@t.fr'), ('00000000-0000-0000-0000-0000000000a4', 'z@t.fr');
insert into public.organizations (id, name) values
  ('11111111-0000-0000-0000-000000000001', 'Org X'), ('22222222-0000-0000-0000-000000000002', 'Org Y');
insert into public.organization_members (organization_id, user_id, role) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a2', 'seller'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a3', 'viewer'),
  ('22222222-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a4', 'owner');

set local role authenticated;

-- ── Dossier personnel de A, avec provenance ──
select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into tests.vars values ('ca', public.save_case(null, null,
  '{"make":"Peugeot","model":"308","year":2019,"mileage_km":72000,"price_eur":14500,"owner_id":"b0000000-0000-0000-0000-00000000000b","id":"00000000-0000-0000-0000-000000000000"}',
  '{"price_eur":{"source_type":"external_source","source_ref":"url-reference"}}'));
select tests.ok((select owner_id = auth.uid() and status = 'draft' from public.vehicle_cases where id = (select v::uuid from tests.vars where k = 'ca')),
  'save_case ignore owner_id/id injectés et crée un brouillon personnel');
select tests.ok((select count(*) = 5 from public.vehicle_field_sources where case_id = (select v::uuid from tests.vars where k = 'ca')),
  'une provenance par champ renseigné');
select tests.ok((select source_type = 'external_source' from public.vehicle_field_sources where field_name = 'price_eur'),
  'provenance fournie respectée');
select tests.ok((select source_type = 'user_input' from public.vehicle_field_sources where field_name = 'make'),
  'provenance par défaut : saisie utilisateur');

-- modification : prix corrigé → saisie utilisateur ; kilométrage vidé → provenance supprimée ; autres champs inchangés
select public.save_case((select v::uuid from tests.vars where k = 'ca'), null, '{"price_eur":13900,"mileage_km":null}');
select tests.ok((select price_eur = 13900 and mileage_km is null and make = 'Peugeot' from public.vehicle_cases), 'mise à jour partielle');
select tests.ok((select source_type = 'user_input' from public.vehicle_field_sources where field_name = 'price_eur'), 'correction → saisie utilisateur');
select tests.ok((select not exists (select 1 from public.vehicle_field_sources where field_name = 'mileage_km')), 'champ vidé → provenance supprimée');
select tests.throws($q$select public.save_case(null, null, '{"year":1900}')$q$, 'check', 'contrainte année');

-- ── Isolation entre particuliers ──
select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.vehicle_cases), 'B ne voit pas le dossier de A');
select tests.ok((select count(*) = 0 from public.vehicle_field_sources), 'B ne voit pas la provenance de A');
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'ca'), null, '{"price_eur":1}')$q$, 'forbidden', 'B ne modifie pas le dossier de A');
select tests.throws($q$select public.delete_case((select v::uuid from tests.vars where k = 'ca'))$q$, 'forbidden', 'B ne supprime pas le dossier de A');
select tests.throws($q$insert into public.saved_cases (case_id) values ((select v::uuid from tests.vars where k = 'ca'))$q$, 'row-level security', 'B ne met pas en favori un dossier invisible');
select tests.throws($q$select public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"X"}')$q$, 'forbidden', 'B ne crée pas de dossier dans X');
select tests.throws($q$insert into public.vehicle_cases (owner_id, make) values (auth.uid(), 'Direct')$q$, 'permission denied', 'pas d''insertion directe');

-- ── Organisation X : seller crée (auto-affecté), viewer lit seulement ──
select tests.login('00000000-0000-0000-0000-0000000000a2');
insert into tests.vars values ('cs', public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"Renault","model":"Clio"}'));
select tests.ok((select assigned_to = auth.uid() and owner_id is null from public.vehicle_cases where id = (select v::uuid from tests.vars where k = 'cs')), 'dossier org affecté au seller créateur');
select public.save_case((select v::uuid from tests.vars where k = 'cs'), null, '{"price_eur":9900}');
select tests.login('00000000-0000-0000-0000-0000000000a1');
insert into tests.vars values ('co', public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"Audi","model":"A3"}'));
select tests.ok((select count(*) = 2 from public.vehicle_cases), 'owner voit tous les dossiers de X');
select tests.login('00000000-0000-0000-0000-0000000000a2');
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'co'), null, '{"price_eur":1}')$q$, 'forbidden', 'seller ne modifie pas un dossier non affecté');
select tests.throws($q$select public.delete_case((select v::uuid from tests.vars where k = 'cs'))$q$, 'forbidden', 'seller ne supprime pas');
select tests.login('00000000-0000-0000-0000-0000000000a3');
select tests.ok((select count(*) = 2 from public.vehicle_cases), 'viewer lit les dossiers de X');
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'cs'), null, '{"price_eur":1}')$q$, 'forbidden', 'viewer ne modifie pas');
select tests.throws($q$select public.save_case(null, '11111111-0000-0000-0000-000000000001', '{"make":"X"}')$q$, 'forbidden', 'viewer ne crée pas');
select tests.login('00000000-0000-0000-0000-0000000000a4');
select tests.ok((select count(*) = 0 from public.vehicle_cases), 'org Y ne voit rien de X');

-- ── Photos : table + stockage ──
select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into storage.objects (bucket_id, name) values ('case-photos', 'cases/' || (select v from tests.vars where k = 'ca') || '/p1.jpg');
insert into public.case_photos (case_id, storage_path, kind)
  values ((select v::uuid from tests.vars where k = 'ca'), 'cases/' || (select v from tests.vars where k = 'ca') || '/p1.jpg', 'exterior');
select tests.ok((select count(*) = 1 from public.case_photos), 'A ajoute une photo à son dossier');
select tests.throws($q$insert into public.case_photos (case_id, storage_path) values ((select v::uuid from tests.vars where k = 'ca'), 'cases/autre/p.jpg')$q$, 'check', 'chemin de photo hors du dossier refusé');
select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from storage.objects), 'B ne voit pas les fichiers de A');
select tests.throws($q$insert into storage.objects (bucket_id, name) values ('case-photos', 'cases/' || (select v from tests.vars where k = 'ca') || '/intrus.jpg')$q$, 'row-level security', 'B ne dépose pas de fichier dans le dossier de A');
select tests.throws($q$insert into public.case_photos (case_id, storage_path) values ((select v::uuid from tests.vars where k = 'ca'), 'cases/' || (select v from tests.vars where k = 'ca') || '/x.jpg')$q$, 'row-level security', 'B n''ajoute pas de photo chez A');
select tests.login('00000000-0000-0000-0000-0000000000a3');
select tests.throws($q$insert into storage.objects (bucket_id, name) values ('case-photos', 'cases/' || (select v from tests.vars where k = 'cs') || '/v.jpg')$q$, 'row-level security', 'viewer ne dépose pas de photo');

-- ── Favoris ──
select tests.login('00000000-0000-0000-0000-0000000000a3');
insert into public.saved_cases (case_id) values ((select v::uuid from tests.vars where k = 'cs'));
select tests.ok((select count(*) = 1 from public.saved_cases), 'viewer met en favori un dossier lisible');
select tests.login('00000000-0000-0000-0000-0000000000a1');
select tests.ok((select count(*) = 0 from public.saved_cases), 'les favoris sont personnels');

-- ── Suppression logique ──
select tests.login('a0000000-0000-0000-0000-00000000000a');
select public.delete_case((select v::uuid from tests.vars where k = 'ca'));
select tests.ok((select count(*) = 0 from public.vehicle_cases), 'dossier supprimé invisible');
select tests.ok((select count(*) = 0 from public.case_photos), 'photos du dossier supprimé invisibles');
select tests.throws($q$select public.save_case((select v::uuid from tests.vars where k = 'ca'), null, '{"price_eur":1}')$q$, 'forbidden', 'dossier supprimé non modifiable');

-- ── Retrait d'un membre ──
reset role;
update public.organization_members set status = 'removed' where user_id = '00000000-0000-0000-0000-0000000000a2';
set local role authenticated;
select tests.login('00000000-0000-0000-0000-0000000000a2');
select tests.ok((select count(*) = 0 from public.vehicle_cases), 'seller retiré : plus aucun accès aux dossiers');

rollback;
\echo '✔ cases_rls : tous les tests passent'
