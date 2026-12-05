# Veyro (ex-CheckCar) — préparation au lancement (phase 12)

> Mise à jour 2026-12-05 : bêta gratuite éditée par un particulier, paiements coupés (ADR-0019). Les blocages « paiement », « médiateur » et « CGV » ne concernent que l'ouverture des abonnements.

Audit du 2026-12-05, branche `claude/p12-release`. Légende : **PASS** vérifié avec preuve · **FAIL** défaut ouvert · **BLOCKED** dépend d'une action manuelle ou d'un service non configuré.

## Verdict

**Pas prêt pour un lancement public commercial.** Aucune faille critique ni fuite inter-tenant ouverte, aucune intégration fictive en production. Mais plusieurs actions manuelles bloquent la commercialisation : paiements (Stripe), e-mails (Resend), textes légaux validés, base de connaissances vide, MFA du staff, sauvegardes, publication des stores. Utilisable en **bêta privée** dès maintenant.

## Défauts trouvés et corrigés pendant l'audit

| Défaut                                                                                                                                  | Gravité                          | Correctif                                                                                              | Preuve                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Fonctions serveur (facturation, droits, triggers) exécutables par tout utilisateur connecté (droit par défaut Supabase)                 | Critique                         | Migration `20261205194950_revoke_server_only_functions` + privilèges par défaut retirés (phase 11)     | Test `zz_privileges` ; 0 abonnement / 0 événement de facturation : aucune exploitation |
| Limite d'appels IA (lecture de captures, inspection photo) uniquement en mémoire, contournable entre instances serverless               | Moyenne (coût / quotas gratuits) | Quota persistant sur `ai_usage` (appels réussis / heure / utilisateur) en plus de la limite en mémoire | `server/ai-usage.ts`                                                                   |
| Signalements sans limite de volume (spam)                                                                                               | Faible                           | Trigger : 20 signalements / jour / utilisateur (`20261205200601_report_rate_limit`)                    | Test `backoffice_rls`                                                                  |
| `/admin`, `/support`, `/notifications`, `/billing` absents de la liste protégée du proxy (le layout redirigeait quand même, sans fuite) | Faible                           | Ajout dans `PROTECTED_PREFIXES`                                                                        | e2e « espace connecté protégé »                                                        |
| e2e non exécutés en CI                                                                                                                  | Qualité                          | Étape e2e ajoutée au job `checks`                                                                      | `.github/workflows/ci.yml`                                                             |

## Audit fonctionnel

| Parcours                                                                    | Résultat                           | Preuve / remarque                                                                                                                                            |
| --------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Particulier : inscription → dossier → document → analyse → visite → rapport | PASS (technique)                   | Tests SQL `cases_rls`, `documents_visits_rls`, `analysis_rls` ; moteur d'analyse 56 tests domaine ; testé manuellement par le propriétaire au fil des phases |
| Visite mobile                                                               | PASS (bundle) / BLOCKED (appareil) | `expo export --platform android` OK (4,8 Mo Hermes) ; à tester sur appareil réel via Expo Go / build EAS                                                     |
| Professionnel : organisation, invitations, parc, partage                    | PASS                               | `pro_isolation` (2 entreprises, rôles, révocation), `org_verification`                                                                                       |
| Administrateur : fiches, utilisateurs, audit                                | PASS                               | `backoffice_rls`, `knowledge_rls` ; actions motivées et journalisées                                                                                         |
| Paiements et droits                                                         | PASS (logique) / BLOCKED (réel)    | `billing_rls`, webhook signé testé (`stripe.test.ts`) ; Stripe non configuré : checkout désactivé, jamais de faux paiement                                   |
| Partage de rapport                                                          | PASS                               | `compare_share_rls` : jetons hachés, expirés et révoqués refusés ; e2e lien invalide sans erreur 500                                                         |
| Erreurs et états vides                                                      | PASS                               | Chaque écran gère loading / empty / error / forbidden (revue de code), e2e 404 et partage invalide                                                           |

## Audit sécurité

| Contrôle                                         | Résultat | Preuve                                                                                                                                                                                                      |
| ------------------------------------------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RLS table par table                              | PASS     | Requête distante : aucune table `public` sans RLS ; 3 tables sans politique = accès service uniquement (`ai_usage`, `billing_events`, `email_outbox`), voulu                                                |
| Cross-user / cross-organization                  | PASS     | 11 suites SQL avec 2 utilisateurs et 2 organisations, exécutées en CI (`db-rls`)                                                                                                                            |
| Fonctions exposées                               | PASS     | Anonymes : seulement `public_garage` et `share_link_payload`. Les fonctions SECURITY DEFINER accessibles aux connectés vérifient l'identité et le rôle en interne (signalées par le linter Supabase, voulu) |
| Secrets dans le bundle et Git                    | PASS     | Scan de l'historique Git complet (clés Supabase, Stripe, Gemini, Groq, OpenAI, Resend, JWT) : 0 ; bundle web et mobile : 0 ; seul `.env.example` (sans valeurs) est suivi                                   |
| Storage                                          | PASS     | 3 buckets privés (photos, documents, Kbis) limités à 10 Mo et types MIME ; `org-media` public (photo du garage, 5 Mo) ; politiques lecture/écriture par propriétaire ou membre                              |
| Liens de partage expirés / révoqués              | PASS     | `compare_share_rls`                                                                                                                                                                                         |
| Validations et limites de débit                  | PASS     | Zod côté client et serveur ; quotas analyses (plan), IA (persistant), tickets (10 / jour), signalements (20 / jour)                                                                                         |
| Upload malformé et tailles limites               | PASS     | MIME + taille vérifiés côté serveur (4 images, 4 Mo) et par les buckets ; EXIF retiré des photos                                                                                                            |
| Prompt injection (annonces, captures, documents) | PASS     | Consigne explicite « donnée, jamais instruction » ; sorties IA validées par schéma, montants refusés dans le script de négociation, l'IA ne peut ni écrire en base ni certifier                             |
| Données personnelles dans les journaux           | PASS     | `server/log.ts` masque e-mail, téléphone, jetons, clés, corps, images (tests `log.test.ts`) ; `ai_usage` sans contenu                                                                                       |
| Endpoints admin                                  | PASS     | Rôles lus en base, 404 sans rôle, RPC qui revérifient le rôle ; e2e redirection                                                                                                                             |
| Signatures webhooks                              | PASS     | HMAC Stripe vérifié, horodatage borné, événements idempotents (`stripe.test.ts`, `billing_rls`)                                                                                                             |
| Protection mots de passe compromis               | BLOCKED  | Désactivée : à activer dans Supabase → Auth → Password security                                                                                                                                             |
| MFA du staff                                     | PASS     | TOTP via `/mfa` ; en base, les rôles admin et support n’ont d’effet qu’avec une session `aal2` (`20261205204500_staff_mfa`, test `backoffice_rls`) ; l’admin redirige vers l’activation                     |
| En-têtes HTTP                                    | PASS     | CSP (origines du site + Supabase), nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy ; HSTS par Vercel ; e2e « aucune violation CSP »                                                      |

## Audit qualité

| Contrôle                                | Résultat       | Preuve                                                                                                                                                                                    |
| --------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, typecheck, tests unitaires, build | PASS           | `pnpm run ci` : 19 tâches vertes (domain 56, schemas 21, web 31, design-tokens 11, api-client 4, mobile 2)                                                                                |
| Tests d'intégration base                | PASS           | 11 suites SQL vertes en local et en CI                                                                                                                                                    |
| e2e                                     | PASS           | Playwright 26/26 (desktop + mobile 390 px)                                                                                                                                                |
| Build de test mobile                    | PASS           | Export Android Expo OK ; build natif EAS : BLOCKED (compte Expo)                                                                                                                          |
| Accessibilité clavier / lecteur d'écran | PASS (base)    | e2e : `lang="fr"`, h1, alt des images, libellés des champs, nom accessible des boutons/liens, tabulation jusqu'au formulaire. Audit lecteur d'écran manuel (VoiceOver/TalkBack) : à faire |
| Petits écrans                           | PASS           | e2e : aucun débordement horizontal à 390 px sur les pages publiques                                                                                                                       |
| Performances et images                  | PASS           | Mesuré en prod le 2026-12-05 (navigateur desktop) : premier octet 55 ms, LCP ≈ 1,1 s, 99 Ko de JS sur l’accueil, images via `next/image` (WebP). Pages publiques statiques ou < 700 ms    |
| Réseau lent / indisponible              | PASS (partiel) | Délais par tentative IA (10 s) avec repli, messages d'erreur lisibles ; pas de mode hors ligne                                                                                            |
| Sauvegardes et restauration             | BLOCKED        | Dépend du plan Supabase : passer en Pro (sauvegardes quotidiennes, PITR en option) et tester une restauration sur un projet de staging                                                    |

## Préparation production

| Point                                          | Résultat       | Remarque                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Staging et production séparés                  | BLOCKED        | Création tentée : refusée, limite de 2 projets Supabase gratuits atteinte sur le compte propriétaire. Libérer un projet ou passer en payant, puis appliquer `supabase/migrations/*` (rejouables de zéro) et brancher les variables Preview de Vercel dessus                                                                                                                                                  |
| Variables d'environnement inventoriées         | PASS           | `.env.example` complet et commenté, sans valeurs                                                                                                                                                                                                                                                                                                                                                             |
| Migrations reproductibles                      | PASS           | 12 migrations append-only, identiques en local et à distance, rejouées de zéro en CI                                                                                                                                                                                                                                                                                                                         |
| Domaine, HTTPS, e-mails, DNS                   | BLOCKED        | Domaine : `checkcar-omega.vercel.app` (HTTPS Vercel). À faire : domaine propre, puis SPF/DKIM/DMARC pour Resend                                                                                                                                                                                                                                                                                              |
| Confidentialité / CGU / CGV                    | BLOCKED        | Projets en ligne (`/legal/mentions-legales`, `/legal/confidentialite`, `/legal/cgu`, `/legal/cgv`), liés depuis le pied de page, l’inscription et l’app mobile. Champs `[À COMPLÉTER]` (éditeur, médiateur, rétractation, responsabilité) et validation juridique requis                                                                                                                                     |
| Suppression / export de compte                 | PASS           | Export immédiat en libre-service (`GET /api/v1/me/export`). Suppression demandée (web, mobile) puis exécutée dans `/admin/data-requests`. Cascades testées en prod dans une transaction annulée (compte jetable : profil, dossier, demande, ticket, notification supprimés ; signalement anonymisé). Comptes inactifs : prévenus après 3 ans, supprimés 30 jours plus tard (cron quotidien, tests unitaires) |
| Comptes de démonstration absents en production | PASS           | 0 dossier `is_demo` en base ; mode mock de facturation refusé en production                                                                                                                                                                                                                                                                                                                                  |
| Fiches auto relues et sourcées                 | BLOCKED        | 10 fiches générales rédigées par IA (marquées comme telles) à partir de pages officielles consultées le 2026-12-05, **en relecture** : à lire et publier dans `/admin/knowledge`. Aucune fiche spécifique à un modèle (pas encore de source sous licence compatible)                                                                                                                                         |
| Conformité des sources d'annonces et images    | PASS           | Aucun scraping ; seules la saisie, les captures fournies par l'utilisateur et des liens de recherche sont utilisés ; adaptateurs de sources désactivés par défaut                                                                                                                                                                                                                                            |
| Checklist App Store / Google Play              | PASS (préparé) | `docs/store-listing.md` : textes, App Privacy, Sécurité des données, note aux relecteurs ; `app.json` et `eas.json` prêts ; lien d’achat web masqué sur iOS (règle 3.1.1). Builds et comptes développeur à faire                                                                                                                                                                                             |

## Points bloquants découverts (contrats des fournisseurs)

- **Gemini (offre gratuite)** : les conditions additionnelles de l’API Gemini (version archivée du 25/09/2025) n’autorisent que l’offre payante pour une application proposée à des utilisateurs de l’Espace économique européen ; l’offre gratuite permet à Google d’utiliser les contenus envoyés pour améliorer ses produits, avec relecture humaine possible. **Avant lancement public : activer la facturation Cloud sur la clé Gemini** (le quota gratuit est alors traité comme service payant pour l’usage des données) ou passer à un fournisseur payant. Vérifier aussi les conditions de Groq et OpenAI.
- **Vercel Hobby** : offre prévue pour un usage personnel non commercial (à vérifier dans les conditions Vercel) ; passer sur Pro avant de facturer.
- **Marque « CheckCar »** : non vérifiable automatiquement dans la base INPI (recherche à faire sur data.inpi.fr et EUIPO, classes 9, 35, 42). Un service proche existe sous le domaine `check-car.eu` (rapports d’historique, contact en Roumanie) : risque de confusion ou d’opposition. Disponibilité de `checkcar.fr` / `.com` à vérifier chez un registrar.

## Actions manuelles avant lancement

1. **Stripe** : clés, produits/prix, webhook, puis renseigner les identifiants de prix dans `/admin/plans`.
2. **Resend** : domaine vérifié (SPF, DKIM, DMARC), `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`, `UNSUBSCRIBE_SECRET`.
3. **Supabase** : activer la protection contre les mots de passe compromis, le plan Pro (sauvegardes), créer un projet de staging pour les previews.
4. **Juridique** : compléter et faire valider les projets `/legal/*` ; recherche d’antériorité INPI/EUIPO ; domaine.
5. **Contenu** : relire et publier les 10 fiches en attente.
6. **RGPD** : tester une suppression sur un compte jetable ; traiter les demandes dans `/admin/data-requests` sous 30 jours.
7. **Fournisseurs** : facturation Cloud sur Gemini, Vercel Pro.
8. **Accessibilité** : passage manuel VoiceOver (iOS) et TalkBack (Android) sur les écrans essentiels.

## Checklist stores

Détail complet : `docs/store-listing.md`.

**Les deux** : build EAS de production, icônes et écrans de démarrage, captures d'écran, description en français, politique de confidentialité en ligne, compte de test pour les relecteurs, contact support.

**App Store** : compte Apple Developer, fiche App Store Connect, « App Privacy » (données collectées : e-mail, photos, documents ; pas de suivi), mention claire que les abonnements sont gérés sur le web (pas de paiement in-app dans l'app), suppression de compte accessible dans l'app (exigence Apple).

**Google Play** : compte développeur, formulaire « Sécurité des données », classification du contenu, test fermé obligatoire pour les nouveaux comptes personnels (vérifier les conditions en vigueur), lien de suppression de compte.

## Risques restants

- Clés IA gratuites : quotas limités, disponibilité variable (replis Gemini → Groq → OpenAI en place).
- Previews Vercel branchées sur la base de production tant qu'il n'y a pas de staging.
- CSP avec `'unsafe-inline'` pour les scripts (exigé par Next sans nonce).
- Un seul administrateur.
