-- Garde-fou : aucune fonction SECURITY DEFINER exécutable sans compte, sauf la liste blanche ;
-- les fonctions réservées au serveur ne sont jamais exécutables par un utilisateur connecté.
begin;
\ir _helpers.sql
select tests.ok((select coalesce(array_agg(p.proname order by p.proname), '{}') = array['public_garage', 'share_link_payload']::name[]
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')), 'seules les fonctions publiques voulues sont ouvertes aux anonymes');
select tests.ok((select not bool_or(has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('apply_billing_event', 'notify', 'start_analysis', 'complete_analysis', 'case_writable_by',
    'effective_plan', 'feature_usage', 'feature_allowed', 'enforce_vehicle_limit', 'enforce_member_limit', 'handle_new_user',
    'on_profile_created', 'on_analysis_done', 'on_org_verification', 'on_subscription_change')), 'fonctions serveur fermées aux utilisateurs connectés');
rollback;
\echo '✔ zz_privileges : tous les tests passent'
