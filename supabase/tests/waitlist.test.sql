-- Liste d'attente : chacun gère ses inscriptions, l'admin voit le total, aucun accès anonyme.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@t.fr');
insert into public.platform_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'admin');
set local role authenticated;

select tests.login('a0000000-0000-0000-0000-00000000000a');
insert into public.waitlist_signups (plan_id) values ('premium');
select tests.throws($q$insert into public.waitlist_signups (plan_id) values ('premium')$q$, 'duplicate', 'une seule inscription par offre');
select tests.throws($q$insert into public.waitlist_signups (user_id, plan_id) values ('b0000000-0000-0000-0000-00000000000b', 'premium')$q$, 'permission denied', 'impossible d''inscrire quelqu''un d''autre');

select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.waitlist_signups), 'inscriptions des autres invisibles');
insert into public.waitlist_signups (plan_id) values ('premium');
delete from public.waitlist_signups;
select tests.ok((select count(*) = 0 from public.waitlist_signups), 'désinscription');

select tests.login('00000000-0000-0000-0000-0000000000ad');
select tests.ok((select count(*) = 1 from public.waitlist_signups), 'l''admin voit le total');

set local role anon;
select tests.throws($q$select * from public.waitlist_signups$q$, 'permission denied', 'aucun accès anonyme');

rollback;
\echo '✔ waitlist : tous les tests passent'
