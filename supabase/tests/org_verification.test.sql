-- Tests : vérification des comptes pro, justificatifs privés, fiche publique, offres Pro réservées aux vérifiés.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'o@x.fr'), ('00000000-0000-0000-0000-0000000000a3', 'v@x.fr'),
  ('00000000-0000-0000-0000-0000000000a4', 'z@y.fr'), ('00000000-0000-0000-0000-0000000000ad', 'admin@checkcar.fr');
insert into public.organizations (id, name) values ('11111111-0000-0000-0000-000000000001', 'Garage Martin');
insert into public.organization_members (organization_id, user_id, role) values
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a3', 'viewer');
insert into public.platform_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'admin');
set local role authenticated;

select tests.ok((select public.siret_valid('73282932000074') and not public.siret_valid('12345678901234') and public.siret_valid('35600000000001')), 'contrôle de clé SIRET (et exception La Poste)');

select tests.login('00000000-0000-0000-0000-0000000000a1');
select tests.throws($q$update public.organizations set verification_status = 'verified'$q$, 'permission denied', 'le client ne se déclare pas vérifié');
select tests.throws($q$select public.update_org_profile('11111111-0000-0000-0000-000000000001', '{"siret":"12345678901234"}')$q$, 'invalid_siret', 'SIRET invalide refusé');
select tests.throws($q$select public.submit_org_verification('11111111-0000-0000-0000-000000000001')$q$, 'verification_incomplete', 'demande incomplète refusée');
select public.update_org_profile('11111111-0000-0000-0000-000000000001', '{"legal_name":"MARTIN AUTO SARL","siret":"73282932000074","address":"1 rue du Port","postal_code":"69007","city":"Lyon","website":"https://garage-martin.fr","description":"Garage indépendant"}');
select tests.throws($q$select public.submit_org_verification('11111111-0000-0000-0000-000000000001')$q$, 'kbis_required', 'Kbis obligatoire');
insert into storage.objects (bucket_id, name) values ('org-documents', 'orgs/11111111-0000-0000-0000-000000000001/kbis.pdf');
insert into public.organization_documents (organization_id, doc_type, storage_path, file_name, mime)
  values ('11111111-0000-0000-0000-000000000001', 'kbis', 'orgs/11111111-0000-0000-0000-000000000001/kbis.pdf', 'kbis.pdf', 'application/pdf');
select public.submit_org_verification('11111111-0000-0000-0000-000000000001');
select tests.ok((select verification_status = 'pending' from public.organizations), 'demande envoyée : en attente');
select tests.throws($q$select public.update_org_profile('11111111-0000-0000-0000-000000000001', '{"siret":"35600000000048"}')$q$, 'legal_locked', 'données légales figées pendant l''examen');
select tests.throws($q$select public.review_org_verification('11111111-0000-0000-0000-000000000001', 'verified')$q$, 'forbidden', 'l''entreprise ne se valide pas elle-même');
select tests.ok((select public.public_garage(public_slug) is null from public.organizations), 'pas de fiche publique avant validation');

-- Justificatifs : ni le lecteur de l'org, ni une autre entreprise
select tests.login('00000000-0000-0000-0000-0000000000a3');
select tests.ok((select count(*) = 0 from public.organization_documents), 'lecteur ne voit pas les justificatifs');
select tests.login('00000000-0000-0000-0000-0000000000a4');
select tests.ok((select count(*) = 0 from public.organization_documents) and (select count(*) = 0 from storage.objects where bucket_id = 'org-documents'), 'autre entreprise ne voit rien');
select tests.throws($q$select public.review_org_verification('11111111-0000-0000-0000-000000000001', 'verified')$q$, 'forbidden', 'utilisateur lambda ne valide pas');

-- Admin CheckCar
select tests.login('00000000-0000-0000-0000-0000000000ad');
select tests.ok((select count(*) = 1 from public.pending_org_verifications()), 'admin voit la demande');
select tests.ok((select count(*) = 1 from public.organization_documents), 'admin lit le Kbis');
select tests.throws($q$select public.review_org_verification('11111111-0000-0000-0000-000000000001', 'rejected', '')$q$, 'reason_required', 'refus motivé obligatoire');
select public.review_org_verification('11111111-0000-0000-0000-000000000001', 'verified');
select tests.ok((select public.org_is_verified('11111111-0000-0000-0000-000000000001')), 'entreprise vérifiée');

-- Fiche publique sans compte : champs publics seulement
reset role;
insert into tests.vars select 'slug', public_slug from public.organizations;
set local role anon;
select tests.ok((select (public.public_garage((select v from tests.vars where k = 'slug')) ->> 'website') = 'https://garage-martin.fr'), 'fiche publique visible sans compte');
select tests.ok((select public.public_garage((select v from tests.vars where k = 'slug'))::text !~ '(kbis|o@x\.fr|00000000-)'), 'aucun justificatif ni identifiant dans la fiche');
select tests.throws($q$select * from public.organizations$q$, 'permission denied', 'anon ne lit pas la table');

rollback;
\echo '✔ org_verification : tous les tests passent'
