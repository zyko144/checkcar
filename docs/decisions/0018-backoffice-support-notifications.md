# ADR-0018 — Back-office, support, notifications, e-mails et supervision

Statut : accepté — 2026-12-05 (phase 11)

## Décision

- **Rôles plateforme** (`editor`, `reviewer`, `support`, `admin`) lus en base (`platform_roles`, `is_staff()`), jamais fournis par le client. Le back-office renvoie 404 sans rôle.
- **Actions sensibles** (suspension utilisateur/organisation, rôles, offres, adaptateurs) : RPC `SECURITY DEFINER`, motif obligatoire, pas d'action sur soi-même, impossible de retirer le dernier admin, entrée dans `audit_logs`. Un compte suspendu est bloqué par `require_user()` ; une organisation suspendue perd l'accès membre (`is_org_member`).
- **Support** : `support_tickets` / `support_messages`. Les notes `internal` ne sont visibles que du staff. Le diagnostic d'un dossier lié (`support_case_metadata`) ne renvoie que des compteurs et états, jamais le contenu ni les documents privés.
- **Signalements** (`reports`) sur fiches de connaissance, garages, partages ; traités par le staff avec note.
- **Notifications in-app** créées par triggers (bienvenue, rapport prêt, décision de vérification, abonnement, réponse support). L'utilisateur ne peut que les lire et les marquer lues.
- **E-mails** : file `email_outbox` (service uniquement), envoi par Resend si `RESEND_API_KEY`, sinon journalisés. E-mails non essentiels (bienvenue, rapport prêt) respectent `preferences.email_product` et portent un lien de désinscription signé HMAC. Envoi par cron quotidien Vercel + déclenchement opportuniste après une analyse.
- **Supervision** : `ai_usage` (fonction, fournisseur, modèle, latence, erreur, jamais le contenu), `admin_health` (agrégats sans donnée personnelle), journaux JSON avec masquage des clés sensibles, alerte webhook facultative.
- **Privilèges** : Supabase accorde EXECUTE par défaut aux rôles `anon`/`authenticated`. Les fonctions serveur (facturation, droits, triggers, `notify`) sont révoquées et les privilèges par défaut du schéma retirés ; un test (`zz_privileges`) l'empêche de revenir.

## Suite

- ~~MFA (TOTP) obligatoire pour `admin`/`support`~~ : fait (phase 12) — `has_platform_role('admin'|'support')` exige `aal2`.
- Bannissement Auth (révocation des sessions) en complément de la suspension.
