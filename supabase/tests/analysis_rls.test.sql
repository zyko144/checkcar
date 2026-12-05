-- Tests phase 6 : seules les fonctions serveur écrivent les analyses ; quotas ; lecture comme le dossier.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr');
set local role authenticated;
select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into tests.vars values ('c', public.save_case(null, null, '{"make":"Peugeot","model":"308"}'));

-- ── Un utilisateur ne peut ni démarrer ni écrire une analyse lui-même ──
select tests.throws($q$select public.start_analysis((select v::uuid from tests.vars where k = 'c'), auth.uid())$q$, 'permission denied', 'start_analysis réservé au serveur');
select tests.throws($q$select public.complete_analysis(gen_random_uuid(), 'succeeded', '{}', 'x', null, null, null, null, null)$q$, 'permission denied', 'complete_analysis réservé au serveur');
select tests.throws($q$insert into public.analysis_runs (case_id) values ((select v::uuid from tests.vars where k = 'c'))$q$, 'permission denied', 'pas d''insertion directe');

-- ── Côté serveur (rôle service) ──
reset role;
set local role service_role;
select tests.throws($q$select public.start_analysis((select v::uuid from tests.vars where k = 'c'), 'b0000000-0000-0000-0000-00000000000b')$q$, 'forbidden', 'B ne peut pas analyser le dossier de A');
insert into tests.vars values ('r1', public.start_analysis((select v::uuid from tests.vars where k = 'c'), 'a0000000-0000-0000-0000-00000000000a', 3));
select tests.throws($q$select public.start_analysis((select v::uuid from tests.vars where k = 'c'), 'a0000000-0000-0000-0000-00000000000a', 3)$q$, 'analysis_in_progress', 'une seule analyse en cours par dossier');
select public.complete_analysis((select v::uuid from tests.vars where k = 'r1'), 'succeeded', '{"summary":"ok"}', 'rules@1', null, null, null, 'h', null);
select tests.throws($q$select public.complete_analysis((select v::uuid from tests.vars where k = 'r1'), 'failed', null, null, null, null, null, null, 'x')$q$, 'not_found', 'une analyse terminée n''est pas réécrite');
select public.complete_analysis(public.start_analysis((select v::uuid from tests.vars where k = 'c'), 'a0000000-0000-0000-0000-00000000000a', 3), 'failed', null, null, 'gemini', 'm', 'p', null, 'ai_failed');
select public.complete_analysis(public.start_analysis((select v::uuid from tests.vars where k = 'c'), 'a0000000-0000-0000-0000-00000000000a', 3), 'succeeded', '{}', null, null, null, null, null, null);
select tests.throws($q$select public.start_analysis((select v::uuid from tests.vars where k = 'c'), 'a0000000-0000-0000-0000-00000000000a', 3)$q$, 'quota_exceeded', 'quota quotidien atteint');
-- analyse « running » abandonnée depuis plus de 2 min : libérée
update public.analysis_runs set status = 'running', finished_at = null, started_at = now() - interval '5 minutes' where id = (select v::uuid from tests.vars where k = 'r1');
select tests.ok((select public.start_analysis((select v::uuid from tests.vars where k = 'c'), 'a0000000-0000-0000-0000-00000000000a', 10) is not null), 'analyse abandonnée libérée (timeout)');
select tests.ok((select error_code = 'timeout' from public.analysis_runs where id = (select v::uuid from tests.vars where k = 'r1')), 'marquée en échec « timeout »');

-- ── Lecture : comme le dossier ──
reset role;
set local role authenticated;
select tests.login('a0000000-0000-0000-0000-00000000000a');
select tests.ok((select count(*) = 4 from public.analysis_runs), 'A lit les analyses de son dossier');
select tests.throws($q$update public.analysis_runs set result = '{"summary":"faux"}'$q$, 'permission denied', 'A ne peut pas modifier un rapport');
select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.analysis_runs), 'B ne voit pas les analyses de A');

rollback;
\echo '✔ analysis_rls : tous les tests passent'
