-- Tests phase 5 : workflow éditorial, visibilité, correspondance avec un dossier.
-- E = éditeur, R = relecteur, A = admin, U = utilisateur, N = anonyme.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('e0000000-0000-0000-0000-00000000000e', 'e@t.fr'), ('f0000000-0000-0000-0000-00000000000f', 'r@t.fr'),
  ('a1000000-0000-0000-0000-0000000000a1', 'admin@t.fr'), ('c0000000-0000-0000-0000-00000000000c', 'u@t.fr');
insert into public.platform_roles (user_id, role) values
  ('e0000000-0000-0000-0000-00000000000e', 'editor'), ('f0000000-0000-0000-0000-00000000000f', 'reviewer'),
  ('a1000000-0000-0000-0000-0000000000a1', 'admin');

set local role authenticated;

-- ── Un utilisateur ne peut pas écrire ──
select tests.login('c0000000-0000-0000-0000-00000000000c');
select tests.throws($q$select public.save_knowledge_item(null, '{"title":"Pirate fiche"}', '[]', '[]')$q$, 'forbidden', 'un utilisateur ne crée pas de fiche');
select tests.throws($q$insert into public.knowledge_items (title) values ('Directe ici')$q$, 'permission denied', 'pas d''insertion directe');

-- ── L'éditeur crée un brouillon, sans source qualifiée ──
select tests.login('e0000000-0000-0000-0000-00000000000e');
insert into tests.vars values ('k', public.save_knowledge_item(null,
  '{"title":"Peugeot 1.2 PureTech : courroie de distribution humide","summary":"Point de vigilance de test.","questions":["Date du dernier remplacement ?",""],"checks":["Facture de remplacement"],"severity":"high"}',
  '[{"make":"Peugeot","model":"308","engine_code":"EB2","year_from":"2014","year_to":"2022"}]',
  '[{"url":"https://exemple.fr/source","publisher":"Source de test","checked_at":"2026-12-01","qualified":false}]'));
select tests.ok((select status = 'draft' and author_id = auth.uid() and questions = array['Date du dernier remplacement ?'] from public.knowledge_items), 'brouillon créé, lignes vides retirées');
select tests.ok((select count(*) = 1 from public.knowledge_item_revisions), 'révision enregistrée');
select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k'), 'in_review', 'à relire');
select tests.throws($q$select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k'), 'published')$q$, 'forbidden', 'l''éditeur ne publie pas');

-- ── Le relecteur ne peut pas publier sans source qualifiée ni date de vérification ──
select tests.login('f0000000-0000-0000-0000-00000000000f');
select tests.ok((select count(*) = 1 from public.knowledge_items), 'le relecteur voit les fiches en relecture');
select tests.throws($q$select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k'), 'published')$q$, 'knowledge_not_publishable', 'publication refusée sans source qualifiée');
select tests.throws($q$select public.save_knowledge_item(null, '{"title":"Fiche relecteur"}', '[]', '[]')$q$, 'forbidden', 'un relecteur ne rédige pas');

-- ── L'éditeur complète : source qualifiée + date de vérification ──
select tests.login('e0000000-0000-0000-0000-00000000000e');
select public.save_knowledge_item((select v::uuid from tests.vars where k = 'k'),
  '{"title":"Peugeot 1.2 PureTech : courroie de distribution humide","summary":"Point de vigilance de test.","severity":"high","verified_at":"2026-12-01"}',
  '[{"make":"Peugeot","model":"308","engine_code":"EB2","year_from":"2014","year_to":"2022"},{"make":"Peugeot"}]',
  '[{"url":"https://exemple.fr/source","publisher":"Source de test","checked_at":"2026-12-01","qualified":true}]');
select tests.ok((select count(*) = 2 from public.knowledge_item_scopes), 'portées remplacées');

select tests.login('c0000000-0000-0000-0000-00000000000c');
select tests.ok((select count(*) = 0 from public.knowledge_items), 'l''utilisateur ne voit pas une fiche en relecture');
select tests.ok((select count(*) = 0 from public.knowledge_sources), 'ni ses sources');

-- ── Publication par le relecteur (≠ auteur) ──
select tests.login('f0000000-0000-0000-0000-00000000000f');
select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k'), 'published', 'sources vérifiées');
select tests.ok((select reviewer_id = auth.uid() and published_at is not null from public.knowledge_items), 'publiée avec relecteur et date');

select tests.login('c0000000-0000-0000-0000-00000000000c');
select tests.ok((select count(*) = 1 from public.knowledge_items), 'l''utilisateur voit la fiche publiée');
select tests.ok((select count(*) = 1 from public.knowledge_sources), 'avec ses sources');
select tests.ok((select count(*) = 0 from public.knowledge_item_revisions), 'mais pas l''historique éditorial');

-- ── Fiche publiée verrouillée ; modification = dépublier d'abord ──
select tests.login('e0000000-0000-0000-0000-00000000000e');
select tests.throws($q$select public.save_knowledge_item((select v::uuid from tests.vars where k = 'k'), '{"title":"Titre modifié en douce"}', '[]', '[]')$q$, 'knowledge_locked', 'une fiche publiée n''est pas modifiable directement');

-- ── Auto-relecture : interdite à l'éditeur, permise à l'admin (structure solo, journalisée) ──
select tests.login('a1000000-0000-0000-0000-0000000000a1');
insert into tests.vars values ('k2', public.save_knowledge_item(null, '{"title":"Fiche admin solo","verified_at":"2026-12-01"}',
  '[{"make":"Renault","model":"Clio"}]', '[{"url":"https://exemple.fr/b","publisher":"Source B","checked_at":"2026-12-01","qualified":true}]'));
select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k2'), 'in_review');
select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k2'), 'published');
select tests.ok((select status = 'published' from public.knowledge_items where id = (select v::uuid from tests.vars where k = 'k2')), 'l''admin peut relire sa propre fiche');
reset role;
insert into public.platform_roles (user_id, role) values ('e0000000-0000-0000-0000-00000000000e', 'reviewer');
set local role authenticated;
select tests.login('e0000000-0000-0000-0000-00000000000e');
insert into tests.vars values ('k3', public.save_knowledge_item(null, '{"title":"Fiche auto-relue","verified_at":"2026-12-01"}',
  '[{"make":"Audi"}]', '[{"url":"https://exemple.fr/c","publisher":"Source C","checked_at":"2026-12-01","qualified":true}]'));
select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k3'), 'in_review');
select tests.throws($q$select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k3'), 'published')$q$, 'knowledge_self_review', 'un éditeur-relecteur ne publie pas sa propre fiche');
select tests.throws($q$select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k3'), 'archived')$q$, 'invalid_transition', 'transition invalide refusée');

-- ── Correspondance avec un dossier ──
select tests.login('c0000000-0000-0000-0000-00000000000c');
insert into tests.vars values ('c1', public.save_case(null, null, '{"make":"peugeot","model":"308 SW","year":2018,"engine":"1.2 PureTech 130 (EB2DTS)"}'));
insert into tests.vars values ('c2', public.save_case(null, null, '{"make":"Peugeot","model":"308","year":2018}'));
select tests.ok((select match = 'specific' from public.knowledge_for_case((select v::uuid from tests.vars where k = 'c1'))), 'motorisation correspondante : fiche spécifique');
select tests.ok((select match = 'general' from public.knowledge_for_case((select v::uuid from tests.vars where k = 'c2'))), 'motorisation inconnue : fiche générale (variante non confirmée)');
select tests.ok((select count(*) = 0 from public.knowledge_for_case(
  (select public.save_case(null, null, '{"make":"Renault","model":"Megane"}')))), 'autre modèle : aucune fiche');

-- ── Archivage : la fiche disparaît pour les utilisateurs ──
select tests.login('f0000000-0000-0000-0000-00000000000f');
select public.set_knowledge_status((select v::uuid from tests.vars where k = 'k'), 'archived', 'obsolète');
select tests.login('c0000000-0000-0000-0000-00000000000c');
select tests.ok((select not exists (select 1 from public.knowledge_items where id = (select v::uuid from tests.vars where k = 'k'))), 'fiche archivée invisible');

-- ── Anonyme ──
set local role anon;
select tests.throws('select * from public.knowledge_items', 'permission denied', 'anonyme : aucun accès');

rollback;
\echo '✔ knowledge_rls : tous les tests passent'
