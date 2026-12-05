-- Relevé HistoVec : lisible et modifiable par qui peut lire / modifier le dossier, invisible pour les autres.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr');
set local role authenticated;

select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into tests.vars values ('ca', public.save_case(null, null, '{"make":"Peugeot","model":"308","mileage_km":90000}'));
insert into public.case_histovec (case_id, data, source)
  values ((select v::uuid from tests.vars where k = 'ca'), '{"owners_count":2,"mileage_history":[{"date":"2024-01-01","km":80000}]}', 'user_input');
select tests.ok((select count(*) = 1 from public.case_histovec), 'le propriétaire voit son relevé');
update public.case_histovec set data = '{"owners_count":3}', source = 'document_ai', updated_at = now();
select tests.ok((select (data ->> 'owners_count')::int = 3 from public.case_histovec), 'modification par le propriétaire');
select tests.throws($q$insert into public.case_histovec (case_id, data, source) values ((select v::uuid from tests.vars where k = 'ca'), '{}', 'user_input')$q$, 'duplicate', 'un seul relevé par dossier');
select tests.throws($q$update public.case_histovec set updated_by = null$q$, 'permission denied', 'auteur non modifiable');

select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.case_histovec), 'invisible pour un autre utilisateur');
update public.case_histovec set data = '{}';
delete from public.case_histovec;
select tests.login('a0000000-0000-0000-0000-00000000000a');
select tests.ok((select (data ->> 'owners_count')::int = 3 from public.case_histovec), 'un autre utilisateur ne peut ni modifier ni supprimer');
select tests.throws($q$insert into public.case_histovec (case_id, data, source) values (gen_random_uuid(), '{}', 'user_input')$q$, 'row-level security', 'pas de relevé sur un dossier inaccessible');

set local role anon;
select tests.throws($q$select * from public.case_histovec$q$, 'permission denied', 'aucun accès anonyme');
rollback;
\echo '✔ histovec_rls : tous les tests passent'
