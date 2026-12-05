# CheckCar — Sécurité et confidentialité

## 1. Modèle de menaces (résumé)

| Menace                                | Vecteur                                                                              | Contre-mesures                                                                                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fuite inter-utilisateur / inter-org   | Policy RLS manquante, ID d'org fourni par le client, requête service_role mal placée | RLS sur toutes les tables, fonctions `can_read/write_case`, `server-only` sur le client service_role, tests pgTAP A/B/X/Y                                          |
| Élévation de privilèges               | Rôle envoyé dans un payload, modification de `platform_roles`                        | Rôles lus en base uniquement ; tables de rôles en écriture service_role ; audit                                                                                    |
| Vol de secrets                        | Clé dans le bundle ou Git                                                            | Variables serveur uniquement, `.env.example` sans valeur, scan secrets en CI (gitleaks), préfixe `NEXT_PUBLIC_`/`EXPO_PUBLIC_` réservé aux valeurs publiques       |
| Accès non autorisé aux fichiers       | URL publique, chemin devinable                                                       | Buckets privés, URL signées ≤ 5 min, policies Storage par dossier                                                                                                  |
| Upload malveillant                    | Fichier piégé, taille énorme, MIME falsifié                                          | Liste blanche MIME + vérif magic bytes, taille max, EXIF strip, antivirus si disponible, jamais d'exécution                                                        |
| Prompt injection                      | Texte d'annonce/document contenant des instructions                                  | Contenu utilisateur encapsulé et marqué non fiable dans le prompt, sortie JSON stricte, aucune action outillée déclenchée par l'IA, vérification des `source_refs` |
| Hallucination IA présentée comme fait | Modèle invente une panne/un prix                                                     | Points de vigilance uniquement depuis fiches publiées fournies ; références vérifiées ; prix `unavailable` sans `PriceSource` ; badge « Déduction IA »             |
| Fraude facturation                    | Accès premium via redirection, rejeu webhook                                         | Droits uniquement par webhook signé, `billing_events` idempotent                                                                                                   |
| Abus / coût IA                        | Relances massives                                                                    | Rate limit, quotas par plan, plafond de coût journalier global, alertes                                                                                            |
| Liens de partage fuités               | Transfert du lien                                                                    | Token 256 bits hashé, expiration, révocation, sections minimales, données perso masquées                                                                           |
| Accès admin abusif                    | Consultation de documents privés                                                     | Pas d'accès direct ; grant support motivé, temporaire, journalisé ; MFA admin                                                                                      |
| Énumération / brute force auth        | Login, reset                                                                         | Rate limit Supabase Auth + route ; messages neutres                                                                                                                |

## 2. Secrets et environnements

- Secrets uniquement dans les variables serveur (Vercel/hébergeur, Supabase secrets, EAS secrets pour config non sensible).
- Le mobile ne contient que l'URL Supabase et la clé **anon** (publique par conception, protégée par RLS) et l'URL de l'API.
- `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `EMAIL_API_KEY` : serveur uniquement.
- Environnements local / staging / production strictement séparés (projets Supabase et comptes fournisseurs distincts).

## 3. Permissions organisation

| Action                                             | owner |      admin      |      seller      | viewer |
| -------------------------------------------------- | :---: | :-------------: | :--------------: | :----: |
| Voir parc, dossiers, documents, rapports           |   ✔   |        ✔        |        ✔         |   ✔    |
| Créer un dossier                                   |   ✔   |        ✔        | ✔ (auto-affecté) |   —    |
| Modifier un dossier                                |   ✔   |        ✔        |    si affecté    |   —    |
| Supprimer / archiver un dossier                    |   ✔   |        ✔        |        —         |   —    |
| Lancer une analyse / générer un PDF                |   ✔   |        ✔        |    si affecté    |   —    |
| Créer / révoquer un lien de partage                |   ✔   |        ✔        |    si affecté    |   —    |
| Inviter / retirer des membres                      |   ✔   | ✔ (hors owners) |        —         |   —    |
| Gérer la facturation                               |   ✔   |        ✔        |        —         |   —    |
| Supprimer l'organisation / transférer la propriété |   ✔   |        —        |        —         |   —    |

Rôles plateforme (`platform_roles`) : `editor` (brouillons de fiches), `reviewer` (publication), `support` (tickets + métadonnées ; documents via grant uniquement), `admin` (tout le back-office, MFA requis).

## 4. Stockage

Buckets privés : `case-documents`, `case-photos`, `inspection-photos`, `reports`, `avatars` (avatar : lecture publique possible, rien de sensible). Chemins : `{bucket}/cases/{case_id}/{uuid}.{ext}`. Limites initiales : 15 Mo/document, 10 Mo/photo (configurable). Les photos sont ré-encodées côté serveur sans EXIF.

## 5. Données personnelles (RGPD)

| Catégorie               | Exemples                                                            | Finalité               | Base légale (à valider)     | Conservation (proposition à valider)                   |
| ----------------------- | ------------------------------------------------------------------- | ---------------------- | --------------------------- | ------------------------------------------------------ |
| Compte                  | e-mail, nom affiché                                                 | fournir le service     | contrat                     | durée du compte + 30 j                                 |
| Dossiers & notes        | caractéristiques, notes privées                                     | service                | contrat                     | durée du compte ; dossiers inactifs : alerte à 24 mois |
| Documents & photos      | CT, factures, HistoVec (peuvent contenir nom, adresse, plaque, VIN) | service                | contrat                     | jusqu'à suppression par l'utilisateur ou du compte     |
| Analyses IA             | entrées hashées, résultats                                          | service, traçabilité   | contrat / intérêt légitime  | durée du dossier                                       |
| Facturation             | refs Stripe, factures                                               | obligations comptables | obligation légale           | 10 ans (pièces comptables)                             |
| Logs techniques / audit | IP, actions                                                         | sécurité               | intérêt légitime            | 12 mois (audit sensible : à décider)                   |
| Analytics               | usage agrégé                                                        | amélioration           | consentement si non exempté | 13 mois max                                            |
| Marketing               | préférences                                                         | communication          | consentement                | jusqu'au retrait                                       |

Engagements :

- Collecte minimale ; identité du vendeur non demandée ; plaque/VIN non publiés par défaut et masqués dans les partages.
- Export et suppression de compte depuis les paramètres (traitement serveur, suivi dans `data_requests`).
- Aucun document utilisateur réutilisé pour entraîner un modèle ; vérifier les options de non-rétention du fournisseur IA (paramètre côté API) et l'inscrire au registre des sous-traitants.
- Registre des sous-traitants : Supabase (hébergement — choisir région UE), OpenAI, Stripe, fournisseur e-mail, Sentry.
- Procédure de violation de données documentée avant lancement (notification CNIL sous 72 h).
- Centre de préférences : consentements analytics/marketing distincts, révocables.
- CGU/CGV/politique de confidentialité/cookies à faire valider par un juriste.

## 6. Journalisation

- Logs structurés JSON, sans secrets, sans contenu de document, sans notes privées ; IDs plutôt que valeurs.
- `audit_logs` append-only pour : changement de rôle, suspension, publication de fiche, accès support, création/révocation de lien de partage, changement d'abonnement, export/suppression de compte, configuration d'adaptateur.

## 7. Limites des données (à afficher)

- Les annonces et documents restent sous la responsabilité de leurs émetteurs et peuvent être faux, incomplets ou modifiés.
- CheckCar ne consulte ni le SIV ni HistoVec ; un rapport HistoVec n'est qu'un document fourni volontairement.
- L'analyse IA peut se tromper ; une inspection mécanique indépendante est recommandée en cas de doute.
- La checklist n'est pas un contrôle technique réglementaire.
