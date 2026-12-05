-- Tests phase 8 : note de favori privée, liens de partage (jeton haché, sections, révocation, expiration, audit).
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr');
set local role authenticated;
select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into tests.vars values ('c', public.save_case(null, null, '{"make":"Peugeot","model":"308","year":2019,"price_eur":14990,"source_url":"https://www.leboncoin.fr/ad/voitures/1","private_notes":"vendeur pressé, 06 12 34 56 78"}'));

-- ── Favori + note privée ──
insert into public.saved_cases (case_id) values ((select v::uuid from tests.vars where k = 'c'));
update public.saved_cases set note = 'Rappeler samedi';
select tests.ok((select note = 'Rappeler samedi' from public.saved_cases), 'A annote son favori');
select tests.throws($q$update public.saved_cases set user_id = 'b0000000-0000-0000-0000-00000000000b'$q$, 'permission denied', 'seule la note est modifiable');

-- ── Création de lien ──
insert into tests.vars select 'tok', token from public.create_share_link((select v::uuid from tests.vars where k = 'c'), array['vehicle', 'visit'], 7, 'Pour Paul');
select tests.ok((select count(*) = 1 from public.share_links), 'lien créé');
select tests.throws($q$select token_hash from public.share_links$q$, 'permission denied', 'empreinte du jeton illisible');
select tests.throws($q$select * from public.create_share_link((select v::uuid from tests.vars where k = 'c'), array['vehicle'], 90)$q$, 'invalid_expiry', 'durée max 30 jours');
select tests.throws($q$select * from public.create_share_link((select v::uuid from tests.vars where k = 'c'), array['private_notes'], 7)$q$, 'check', 'section inconnue refusée');

select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.share_links), 'B ne voit pas les liens de A');
select tests.ok((select count(*) = 0 from public.saved_cases), 'B ne voit pas la note de A');
select tests.throws($q$select * from public.create_share_link((select v::uuid from tests.vars where k = 'c'), array['vehicle'], 7)$q$, 'forbidden', 'B ne partage pas le dossier de A');
select tests.throws($q$select public.revoke_share_link((select id from public.share_links limit 1))$q$, 'forbidden', 'B ne révoque pas');

-- ── Lecture anonyme : seulement les sections choisies, rien de sensible ──
reset role;
set local role anon;
select tests.ok((select public.share_link_payload((select v from tests.vars where k = 'tok')) -> 'values' ->> 'price_eur' = '14990'), 'destinataire voit la section véhicule');
select tests.ok((select not (public.share_link_payload((select v from tests.vars where k = 'tok')) ? 'analysis')), 'section non choisie absente');
select tests.ok((select public.share_link_payload((select v from tests.vars where k = 'tok'))::text !~ '(leboncoin|pressé|06 12|Rappeler|a@t\.fr|a0000000)'), 'ni notes, ni annonce, ni e-mail, ni identifiant');
select tests.ok((select public.share_link_payload('x' || (select v from tests.vars where k = 'tok')) is null), 'jeton faux : rien');
select tests.throws($q$select * from public.vehicle_cases$q$, 'permission denied', 'anon ne lit toujours aucune table');

reset role;
set local role authenticated;
select tests.login('a0000000-0000-0000-0000-00000000000a');
select tests.ok((select view_count = 3 from public.share_links), 'consultations comptées');
select public.revoke_share_link((select id from public.share_links limit 1));
reset role;
set local role anon;
select tests.ok((select public.share_link_payload((select v from tests.vars where k = 'tok')) is null), 'lien révoqué : rien');
reset role;
select tests.ok((select count(*) = 2 and bool_and(metadata::text !~ (select v from tests.vars where k = 'tok')) from public.audit_logs where action like 'share_link.%'), 'création et révocation journalisées sans le jeton');
-- expiration
update public.share_links set revoked_at = null, expires_at = now() - interval '1 second';
set local role anon;
select tests.ok((select public.share_link_payload((select v from tests.vars where k = 'tok')) is null), 'lien expiré : rien');

rollback;
\echo '✔ compare_share_rls : tous les tests passent'
