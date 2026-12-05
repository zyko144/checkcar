# ADR-0009 — Opérations de comptes via fonctions SQL `security definer`

**Statut :** accepté · **Date :** 2026-12-05 · **Agent :** Claude

**Contexte.** Création d'organisation, invitations, changements de rôle et retraits de membres doivent être appliqués de façon identique depuis le web et le mobile, sans faire confiance au client, et sans clé `service_role` côté application.

**Décision.** Ces opérations sont des fonctions PostgreSQL `security definer` (`create_organization`, `create_invitation`, `accept_invitation`, `revoke_invitation`, `update_member_role`, `remove_member`, `request_data`) qui vérifient elles-mêmes l'identité (`auth.uid()`) et le rôle, écrivent l'audit, et sont appelées via `supabase.rpc()` avec le JWT de l'utilisateur. Les tables n'accordent à `authenticated` que `select` (filtré par RLS) et quelques `update` par colonne ; `anon` n'a aucun droit. Un trigger garantit qu'une organisation garde toujours un owner actif.

Cela précise l'ADR-0003 : l'API Next `/api/v1` reste réservée aux opérations qui exigent un secret serveur (IA, paiement, e-mails, traitement des demandes RGPD).

**Alternatives.** Routes API Next avec `service_role` (logique dupliquée hors de la base, clé puissante exposée à plus de code) ; écritures directes sur les tables avec policies complexes (difficiles à auditer, invariants multi-tables impossibles).

**Conséquences.** Logique d'autorisation centralisée et testée en SQL (`supabase/tests`). Les invitations stockent uniquement le hash SHA-256 d'un jeton de 256 bits, renvoyé une seule fois. Toute nouvelle fonction doit révoquer `execute` à `public`/`anon` et n'être accordée qu'à `authenticated`.

**Note (2026-12-05).** Le linter Supabase signale `authenticated_security_definer_function_executable` (0029) pour ces fonctions : c'est **intentionnel**. Chacune vérifie `auth.uid()` et le rôle, et le comportement est couvert par `supabase/tests/accounts_rls.test.sql` (exécuté aussi sur le projet distant, 40/40). Les trois fonctions d'aide (`is_org_member`, `shares_org_with`, `has_platform_role`) ne révèlent que des informations sur l'utilisateur appelant ; elles pourront être déplacées dans un schéma `private` non exposé lors d'une prochaine migration.
