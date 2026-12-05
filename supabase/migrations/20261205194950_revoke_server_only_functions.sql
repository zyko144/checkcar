-- Correctif de sécurité : Supabase accorde EXECUTE aux rôles anon/authenticated par défaut sur les nouvelles fonctions.
-- Les fonctions réservées au serveur ou internes (déclencheurs) doivent aussi être retirées à authenticated.
revoke execute on function public.apply_billing_event(text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.effective_plan(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.feature_usage(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.feature_allowed(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.subscription_grants(public.subscriptions) from public, anon, authenticated;
revoke execute on function public.enforce_vehicle_limit() from public, anon, authenticated;
revoke execute on function public.enforce_member_limit() from public, anon, authenticated;
revoke execute on function public.notify(uuid, text, text, text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.on_profile_created() from public, anon, authenticated;
revoke execute on function public.on_analysis_done() from public, anon, authenticated;
revoke execute on function public.on_org_verification() from public, anon, authenticated;
revoke execute on function public.on_subscription_change() from public, anon, authenticated;
revoke execute on function public.knowledge_snapshot(uuid) from public, anon, authenticated;
revoke execute on function public.enforce_knowledge_publish() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.ensure_org_has_owner() from public, anon, authenticated;
grant execute on function public.apply_billing_event(text, text, text, jsonb), public.effective_plan(uuid, uuid),
  public.feature_usage(uuid, uuid, text), public.feature_allowed(uuid, uuid, text), public.notify(uuid, text, text, text, text, text, jsonb) to service_role;
-- les futures fonctions ne sont plus exécutables par défaut : chaque migration accorde explicitement ce qu'il faut
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
