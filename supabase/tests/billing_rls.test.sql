-- Tests phase 10 : droits pilotés par le serveur, événements idempotents, impayé, annulation, changement de plan, expiration.
begin;
\ir _helpers.sql

insert into auth.users (id, email) values ('a0000000-0000-0000-0000-00000000000a', 'a@t.fr'), ('b0000000-0000-0000-0000-00000000000b', 'b@t.fr');
set local role authenticated;
select tests.login('a0000000-0000-0000-0000-00000000000a');

-- ── Sans abonnement : Free, limites appliquées côté base ──
select tests.ok((select public.my_entitlements() ->> 'plan_id' = 'free'), 'plan Free par défaut');
select public.save_case(null, null, '{"make":"A"}'); select public.save_case(null, null, '{"make":"B"}'); select public.save_case(null, null, '{"make":"C"}');
select public.save_case(null, null, '{"make":"D"}'); select public.save_case(null, null, '{"make":"E"}');
select tests.throws($q$select public.save_case(null, null, '{"make":"F"}')$q$, 'plan_limit_vehicles', 'accès premium refusé sans droit (6e véhicule en Free)');

-- ── Le client ne peut pas s'octroyer un abonnement ──
select tests.throws($q$insert into public.subscriptions (user_id, plan_id, provider, provider_subscription_id, status) values (auth.uid(), 'premium', 'mock', 'x', 'active')$q$, 'permission denied', 'pas d''abonnement créé par le client');
select tests.throws($q$select public.apply_billing_event('stripe', 'evt_x', 'customer.subscription.created', '{}')$q$, 'permission denied', 'événements réservés au serveur');
select tests.throws($q$select * from public.billing_events$q$, 'permission denied', 'journal des paiements illisible');

-- ── Webhook vérifié (serveur) : abonnement Premium ──
reset role;
set local role service_role;
select tests.ok((select public.apply_billing_event('stripe', 'evt_1', 'customer.subscription.created',
  '{"kind":"subscription","subscription_id":"sub_1","customer_id":"cus_1","status":"active","plan_id":"premium","period_end":"2099-01-01T00:00:00Z","user_id":"a0000000-0000-0000-0000-00000000000a"}') = 'applied'), 'abonnement créé par événement vérifié');
select tests.ok((select public.apply_billing_event('stripe', 'evt_1', 'customer.subscription.created',
  '{"kind":"subscription","subscription_id":"sub_1","status":"canceled","plan_id":"premium"}') = 'duplicate'), 'événement dupliqué ignoré');
select tests.ok((select (public.effective_plan('a0000000-0000-0000-0000-00000000000a', null)).id = 'premium'), 'droit Premium actif');
select tests.ok((select public.feature_allowed('a0000000-0000-0000-0000-00000000000a', null, 'vehicles')), 'limite relevée avec Premium');

-- paiement échoué : impayé, accès conservé jusqu'à la fin de la période payée
select public.apply_billing_event('stripe', 'evt_2', 'invoice.payment_failed', '{"kind":"invoice","invoice_id":"in_1","subscription_id":"sub_1","amount_cents":499,"currency":"eur","status":"failed"}');
select tests.ok((select status = 'past_due' from public.subscriptions where provider_subscription_id = 'sub_1'), 'paiement échoué → impayé');
select tests.ok((select (public.effective_plan('a0000000-0000-0000-0000-00000000000a', null)).id = 'premium'), 'accès conservé pendant la période payée');

-- changement de plan
select public.apply_billing_event('stripe', 'evt_3', 'customer.subscription.updated', '{"kind":"subscription","subscription_id":"sub_1","status":"active","plan_id":"pro_plus"}');
select tests.ok((select plan_id = 'pro_plus' from public.subscriptions where provider_subscription_id = 'sub_1'), 'changement de plan appliqué');

-- annulation en fin de période puis expiration
select public.apply_billing_event('stripe', 'evt_4', 'customer.subscription.updated', '{"kind":"subscription","subscription_id":"sub_1","status":"canceled","plan_id":"premium","period_end":"2099-01-01T00:00:00Z","cancel_at_period_end":true}');
select tests.ok((select (public.effective_plan('a0000000-0000-0000-0000-00000000000a', null)).id = 'premium'), 'annulé : droit jusqu''à la fin de période');
select public.apply_billing_event('stripe', 'evt_5', 'customer.subscription.deleted', '{"kind":"subscription","subscription_id":"sub_1","status":"canceled","period_end":"2020-01-01T00:00:00Z"}');
select tests.ok((select (public.effective_plan('a0000000-0000-0000-0000-00000000000a', null)).id = 'free'), 'période expirée : retour en Free');
select tests.ok((select public.apply_billing_event('stripe', 'evt_6', 'customer.subscription.created', '{"kind":"subscription","subscription_id":"sub_orphan","status":"active","plan_id":"premium"}') = 'ignored'), 'abonnement sans titulaire connu ignoré');

-- ── Lecture : seulement ses propres abonnements et factures ──
reset role;
set local role authenticated;
select tests.ok((select count(*) = 1 from public.subscriptions), 'A voit son abonnement');
select tests.ok((select count(*) = 1 from public.invoices), 'A voit sa facture');
select tests.login('b0000000-0000-0000-0000-00000000000b');
select tests.ok((select count(*) = 0 from public.subscriptions) and (select count(*) = 0 from public.invoices), 'B ne voit rien de A');
select tests.ok((select count(*) >= 4 from public.plans), 'plans publics lisibles');

rollback;
\echo '✔ billing_rls : tous les tests passent'
