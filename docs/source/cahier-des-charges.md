# CHECKCAR
## Cahier des charges produit, maquettes fonctionnelles, architecture technique et prompts de développement

**Version :** 1.0  
**Marché initial :** France  
**Plateformes :** Web, iOS et Android  
**Positionnement visuel :** Dark premium — noir, gris et bleu électrique  
**Public :** particuliers et professionnels de l'automobile  
**Promesse :** aider l'acheteur à mieux comprendre une annonce, préparer une visite et prendre une décision plus éclairée.

> **Règle fondatrice :** CheckCar est un assistant à l'achat et à l'inspection visuelle/documentaire. Ce n'est ni un expert automobile certifié, ni un service d'accès privilégié aux fichiers administratifs, ni une garantie qu'un véhicule est exempt de défauts.

---

# 1. Vision et positionnement

## 1.1 Le problème

L'achat d'une voiture d'occasion est difficile pour un particulier : les annonces sont incomplètes, les motorisations et boîtes sont difficiles à distinguer, les défauts potentiels sont peu connus, les documents ne sont pas toujours disponibles et l'acheteur ne sait pas toujours quoi vérifier pendant la visite.

Les professionnels ont d'autres besoins : préparer et documenter leurs véhicules, centraliser les pièces, partager un dossier clair avec les clients et gagner du temps dans le suivi des demandes.

## 1.2 La solution CheckCar

CheckCar réunit dans un même produit :

- la création d'un dossier véhicule à partir d'une annonce, d'une saisie manuelle ou de documents transmis par l'utilisateur ;
- l'explication des caractéristiques du véhicule ;
- une base de connaissances documentée sur les motorisations, générations, boîtes et points de vigilance connus ;
- une analyse de cohérence de l'annonce et de complétude du dossier ;
- une checklist de visite utilisable sur téléphone ;
- un espace de documents et d'historique ;
- la comparaison de plusieurs véhicules ;
- des outils professionnels pour gérer un stock et partager des dossiers ;
- un panneau d'administration pour contrôler les contenus et la qualité des données.

## 1.3 Promesse à l'utilisateur

« Comprenez ce que vous achetez, sachez quoi vérifier et gardez toutes les informations au même endroit. »

Ne jamais promettre « voiture garantie sans problème », « diagnostic mécanique certain », « historique officiel complet » ou « prix exact ».

## 1.4 Cibles

### Particulier acheteur
- recherche une voiture d'occasion ;
- compare plusieurs annonces ;
- veut comprendre une motorisation et ses points de vigilance ;
- prépare une visite et collecte les preuves ;
- veut partager un rapport avec un proche ou un professionnel.

### Professionnel automobile
- vendeur ou négociant de véhicules d'occasion ;
- petite concession ou parc automobile ;
- professionnel partenaire qui prépare ou inspecte des véhicules.

Le compte professionnel doit être multi-utilisateur, avec rôles, équipe, parc et partage des dossiers.

## 1.5 Différenciation

La différence ne doit pas être « une IA qui met une note à une annonce ». Elle doit être l'accompagnement de bout en bout : annonce → informations vérifiables → points de vigilance → visite → documents → comparaison → décision.

---

# 2. Périmètre fonctionnel

## 2.1 Modules de la plateforme

| Module | Particulier | Professionnel | Administration |
|---|---:|---:|---:|
| Inscription, connexion, profil | Oui | Oui | Gestion des comptes |
| Dossier véhicule | Oui | Oui | Modération si signalement |
| Import d'annonce | Oui | Oui | Configuration des sources autorisées |
| Saisie manuelle | Oui | Oui | — |
| Documents et HistoVec transmis | Oui | Oui | Contrôles de sécurité |
| Base de connaissances fiabilité | Consultation | Consultation | Création et validation |
| Analyse assistée par IA | Oui | Oui | Supervision et audit |
| Checklist de visite | Oui | Oui | Modèles de checklists |
| Rapports PDF | Oui, selon offre | Oui | Modèles et logs |
| Favoris et comparateur | Oui | Oui | — |
| Gestion de parc | Optionnel | Oui | — |
| Équipe et permissions | Non | Oui | Administration des organisations |
| Abonnements et facturation | Oui | Oui | Gestion des plans et incidents |
| Tableau de bord analytique | Personnel | Organisation | Plateforme |

## 2.2 Parcours particulier — du lien au rapport

1. L'utilisateur crée un compte ou commence une analyse en mode invité avec sauvegarde proposée après coup.
2. Il choisit « Analyser une voiture ».
3. Il colle une URL d'annonce ou choisit « Saisie manuelle ».
4. CheckCar conserve l'URL comme référence. Une extraction automatique n'est exécutée que pour les sources et méthodes autorisées ; sinon, l'utilisateur saisit ou confirme les informations.
5. Il renseigne au minimum marque, modèle, année, motorisation ou version si connue, kilométrage et prix demandé.
6. Il peut joindre des photos, factures, contrôle technique et rapport HistoVec partagé volontairement par le vendeur.
7. CheckCar détecte les champs manquants et demande des précisions utiles.
8. L'analyse présente séparément les faits fournis, les éléments recoupés, les points de vigilance et les informations inconnues.
9. L'utilisateur sauvegarde le véhicule, lance une checklist avant visite ou le compare à un autre.
10. Il exporte ou partage le rapport.

## 2.3 Import d'annonce : règle produit essentielle

Ne pas développer de scraper universel qui contourne les protections ou les conditions d'utilisation des sites d'annonces.

Prévoir une architecture d'adaptateurs :
- `manual-entry` : toujours disponible ;
- `authorized-provider` : API ou flux contractuel approuvé ;
- `user-supplied-data` : texte, captures et photos fournis par l'utilisateur ;
- `url-reference` : enregistre l'URL et permet de revenir à l'annonce sans extraction.

Chaque adaptateur doit avoir son statut, les domaines autorisés, les règles de collecte, la date de vérification et un test. À défaut d'autorisation ou d'API fiable, afficher un formulaire de saisie assistée. Ne jamais présenter une donnée non obtenue comme si elle provenait de l'annonce.

## 2.4 Dossier véhicule

Informations possibles :
- marque, modèle, génération, finition ;
- date ou année de première mise en circulation ;
- motorisation, carburant, puissance, cylindrée, code moteur si connu ;
- boîte de vitesses, transmission ;
- kilométrage ;
- prix ;
- vendeur particulier ou professionnel ;
- localisation approximative (facultative) ;
- URL source ;
- photos extérieures/intérieures/moteur ;
- documents joints ;
- notes privées de l'utilisateur.

Chaque champ doit porter une origine : saisi par l'utilisateur, extrait d'un document, fourni par une source partenaire, ou estimé. Stocker la date et la source lorsque disponibles.

## 2.5 Analyse de l'annonce

L'analyse doit contenir :
- résumé des caractéristiques déclarées ;
- champs importants manquants ;
- incohérences possibles (ex. année/version/puissance incompatibles, kilométrage contradictoire entre documents) ;
- éléments à confirmer auprès du vendeur ;
- points de vigilance documentés relatifs à la génération/motorisation ;
- niveau de complétude du dossier ;
- fourchette de prix indicative seulement si une source de marché/licence et un échantillon suffisant sont disponibles ;
- date de génération et sources.

Ne pas fusionner tout cela dans une note globale « état mécanique ». Afficher clairement les éléments inconnus.

## 2.6 Fiabilité et base de connaissances

Créer une base de connaissances éditorialisée. Une entrée peut viser une marque, un modèle, une génération, un moteur, une boîte ou une plage d'années.

Champs d'une fiche :
- véhicule et variantes concernées ;
- période de production ;
- problème ou point de vigilance ;
- symptômes possibles ;
- contexte et fréquence si connue et sourcée ;
- conséquences potentielles ;
- questions à poser ;
- vérifications recommandées ;
- entretien préventif documenté ;
- gravité indicative ;
- sources primaires/fiables ;
- date de vérification ;
- statut : brouillon, en revue, publié, archivé ;
- nom ou rôle du relecteur.

Une fiche générée par IA reste en brouillon jusqu'à validation humaine. Si aucune source fiable n'est disponible, indiquer « information insuffisante » ; ne pas conclure que le véhicule est fiable.

## 2.7 Documents et historique

Documents pouvant être ajoutés par l'utilisateur :
- rapport HistoVec partagé par le vendeur ;
- certificat de situation administrative ;
- contrôle technique ;
- factures d'entretien ;
- carnet d'entretien ;
- devis et rapports d'expertise ;
- photos de défauts.

Le rapport HistoVec doit être fourni volontairement par le vendeur ou l'utilisateur. CheckCar ne doit pas prétendre générer ce rapport, accéder au SIV ou vérifier automatiquement un historique officiel sans habilitation et intégration explicitement autorisées.

Pour chaque document : type, date, nom du fichier, taille, propriétaire, statut de traitement, extraction structurée éventuelle, avertissement en cas de document incomplet ou illisible. Prévoir suppression et téléchargement par l'utilisateur.

## 2.8 Checklist de visite

Mode mobile prioritaire, utilisable sur place :
- identité du véhicule et correspondance avec les documents ;
- carrosserie et alignement des éléments ;
- vitrages et éclairage ;
- pneus et usure ;
- habitacle, commandes et témoins ;
- démarrage à froid si possible ;
- compartiment moteur (constats visuels sans démontage) ;
- essai routier selon conditions légales et de sécurité ;
- documents, entretien et factures ;
- questions au vendeur ;
- photos et notes ;
- résultat : vérifié, à vérifier, non vérifiable, anomalie constatée.

La checklist ne remplace pas un contrôle par un mécanicien. Elle doit recommander une inspection professionnelle lorsque des anomalies ou doutes importants apparaissent.

## 2.9 Comparateur

Comparer 2 à 4 véhicules avec : prix, année, kilométrage, motorisation, boîte, consommation/données officielles disponibles, nombre de propriétaires si un document fiable le prouve, complétude documentaire, points de vigilance, garantie annoncée et frais prévisibles renseignés.

Ne jamais classer arbitrairement un véhicule comme meilleur si les informations sont incomplètes. Permettre de personnaliser les critères et d'afficher les différences inconnues.

## 2.10 Espace professionnel

Fonctions prévues :
- création d'une organisation ;
- invitations et gestion des collaborateurs ;
- rôles : propriétaire, administrateur d'organisation, vendeur, lecteur ;
- gestion d'un stock de véhicules ;
- création et duplication de dossiers ;
- ajout de documents et photos ;
- rapports partageables avec le client ;
- historique des modifications ;
- gestion des demandes et notes internes ;
- export PDF ;
- abonnement et factures ;
- statistiques simples : dossiers créés, rapports partagés, véhicules actifs.

Les données d'une organisation sont isolées de celles des autres organisations.

## 2.11 Administration

Panneau d'administration distinct et protégé :
- gestion des utilisateurs, organisations et rôles ;
- gestion des plans et abonnements ;
- gestion des fiches de fiabilité et de leurs sources ;
- validation éditoriale ;
- gestion des modèles de checklist ;
- configuration des adaptateurs d'annonces ;
- consultation des erreurs techniques et traitements IA ;
- gestion des signalements et demandes RGPD ;
- audit log des opérations sensibles ;
- statistiques agrégées.

L'administrateur ne doit pas pouvoir consulter les documents privés sans motif et autorisation appropriés. Prévoir un accès de support limité, journalisé et si possible temporaire.

---

# 3. Maquettes fonctionnelles

Les maquettes ci-dessous sont des wireframes fonctionnels de référence. L'IA de développement doit les transformer en interfaces responsives soignées ; elle ne doit pas les traiter comme des copies d'écran pixel-perfect.

## 3.1 Direction artistique

**Ambiance :** premium, automobile, nette, technique et rassurante. Pas de surcharge, pas de faux effet carbone omniprésent, pas de dégradés flashy partout.

Palette initiale :
- fond principal : `#080B11` ;
- fond secondaire : `#0E141E` ;
- cartes : `#121B28` ;
- bordures : `#263244` ;
- texte principal : `#F4F7FB` ;
- texte secondaire : `#9AA8BA` ;
- bleu électrique : `#2F80FF` ;
- bleu clair : `#67A6FF` ;
- succès : `#36B37E` ;
- avertissement : `#F4B740` ;
- erreur : `#F06464`.

Le bleu électrique est réservé aux actions principales, liens actifs et indicateurs de focus. Les couleurs de statut doivent rester accompagnées de libellés, icônes ou textes pour ne pas dépendre uniquement de la couleur.

Typographie : sans-serif moderne et lisible. Titres courts, chiffres lisibles, interlignage généreux. Prévoir les tailles mobiles et les contrastes accessibles.

Composants : boutons primaire/secondaire/tertiaire, champs, sélecteurs, badges de statut, cartes, tableaux, accordéons, modales, notifications, skeleton loaders, états vides, erreurs et confirmations.

## 3.2 Navigation web

Barre latérale après connexion :
- Vue d'ensemble
- Analyser un véhicule
- Mes véhicules
- Comparateur
- Checklist / visites
- Documents
- Base de connaissances
- Paramètres

Navigation professionnelle complémentaire :
- Parc automobile
- Dossiers partagés
- Équipe
- Statistiques
- Facturation

## 3.3 Dashboard particulier — wireframe desktop

```text
┌────────────────────────────────────────────────────────────────────────┐
│ CHECKCAR   Rechercher...                       Aide   Notifications  Moi │
├───────────────┬────────────────────────────────────────────────────────┤
│ Vue générale  │ Bonjour, [Prénom]                                      │
│ Analyser      │ Votre prochain achat commence ici.                    │
│ Mes véhicules │                                                        │
│ Comparer      │ [ + Analyser une voiture ]  [ Comparer des véhicules ] │
│ Visites       │                                                        │
│ Documents     │ ┌───────────────┐ ┌───────────────┐ ┌────────────────┐ │
│ Connaissances │ │ Analyses      │ │ Favoris       │ │ Visites à venir│ │
│               │ │       08      │ │       04      │ │       02       │ │
│ Paramètres    │ └───────────────┘ └───────────────┘ └────────────────┘ │
│               │                                                        │
│               │ Vos dernières analyses                                 │
│               │ [Véhicule / prix / date / complétude / ouvrir]         │
│               │                                                        │
│               │ Conseils pour votre prochain achat                    │
│               │ [Documents manquants] [Questions à poser]              │
└───────────────┴────────────────────────────────────────────────────────┘
```

## 3.4 Écran « Analyser une voiture »

```text
Étape 1 — Ajouter le véhicule
[ Coller le lien d'une annonce ______________________________ ]
[ Analyser le lien ]

Ou
[ Saisir les informations manuellement ]
[ Importer photos / documents ]

Étape 2 — Confirmer les informations
Marque | Modèle | Année | Version | Moteur | Boîte
Kilométrage | Prix | Type de vendeur

Étape 3 — Compléter le dossier
[ Ajouter contrôle technique ] [ Ajouter factures ]
[ Ajouter rapport HistoVec partagé ] [ Ajouter photos ]

[ Générer l'analyse ]
```

Le formulaire doit fonctionner même si l'utilisateur ne connaît pas la motorisation exacte. Dans ce cas, le dossier affiche « version à confirmer » et la qualité d'analyse est réduite.

## 3.5 Résultat d'analyse — wireframe

```text
┌────────────────────────────────────────────────────────────────────────┐
│ [Photo]  BMW Série 1 — 118i — 2020                [Sauvegarder]         │
│          78 000 km  |  18 900 €  |  annonce ajoutée le ...              │
├────────────────────────────────────────────────────────────────────────┤
│ DOSSIER : informations partielles                                      │
│ Les données ci-dessous sont à confirmer avant toute décision.          │
├──────────────────────────────┬─────────────────────────────────────────┤
│ Points à vérifier             │ Informations manquantes                 │
│ • Historique d'entretien      │ • Factures récentes                    │
│ • Cohérence version/moteur    │ • Rapport HistoVec                     │
│ • État pneus                  │ • Confirmation du code moteur         │
├──────────────────────────────┴─────────────────────────────────────────┤
│ Fiche de motorisation                                                  │
│ Points de vigilance documentés + sources + date de vérification       │
├────────────────────────────────────────────────────────────────────────┤
│ [Préparer ma visite] [Comparer] [Télécharger le rapport]               │
└────────────────────────────────────────────────────────────────────────┘
```

Éviter une note unique « fiabilité : 93/100 ». Préférer des indicateurs distincts : complétude du dossier, cohérence des informations, entretien documenté, points à vérifier et confiance des estimations.

## 3.6 Checklist visite — mobile

```text
┌──────────────────────────────┐
│ ‹ Visite de la BMW 118i      │
│ Progression : 5 / 12         │
│ ━━━━━━━━━━━░░░░░             │
│                              │
│ CARROSSERIE                  │
│ □ Rayures / bosses           │
│ □ Alignement des panneaux    │
│ □ Traces de réparation       │
│                              │
│ [ Ajouter une photo ]        │
│ [ Ajouter une note ]         │
│                              │
│ [Non vérifiable] [Anomalie]  │
│                              │
│       [Étape suivante →]     │
└──────────────────────────────┘
```

Prévoir de sauvegarder automatiquement la progression, y compris en cas de fermeture de l'application. Prévoir un mode réseau faible et une synchronisation ultérieure si possible.

## 3.7 Espace professionnel — wireframe

```text
┌────────────────────────────────────────────────────────────────────────┐
│ CHECKCAR PRO     Organisation : Garage / Concession       Profil       │
├────────────────┬───────────────────────────────────────────────────────┤
│ Vue générale   │ Parc automobile                                       │
│ Parc           │ [ + Ajouter un véhicule ] [ Importer un fichier ]      │
│ Rapports       │                                                       │
│ Clients        │ [Véhicule] [Stock] [Dossier] [Dernière activité]       │
│ Équipe         │ [Ligne véhicule 1]                                    │
│ Statistiques   │ [Ligne véhicule 2]                                    │
│ Facturation    │ [Ligne véhicule 3]                                    │
│ Paramètres     │                                                       │
└────────────────┴───────────────────────────────────────────────────────┘
```

## 3.8 États d'interface obligatoires

Pour chaque écran, concevoir : état initial vide, chargement, erreur réseau, erreur serveur, succès, accès refusé, contenu partiel, absence de résultat et permission refusée. Les formulaires doivent conserver les saisies lors d'une erreur récupérable.

---

# 4. Architecture technique recommandée

## 4.1 Principes

- TypeScript partout où c'est possible.
- Monorepo pour partager les types, validations, règles métier et tokens de design.
- Web et mobile restent deux interfaces adaptées à leurs usages ; ne pas forcer une UI web dans une WebView.
- PostgreSQL comme source de vérité.
- Toutes les opérations sensibles et appels IA passent côté serveur.
- Contrôle d'accès au niveau serveur et Row Level Security (RLS) dans la base.
- Les intégrations externes doivent être derrière des adaptateurs remplaçables.
- Les fonctionnalités doivent être testables avec des données de démonstration clairement identifiées.

## 4.2 Monorepo

```text
checkcar/
├── apps/
│   ├── web/                 # Next.js : site public + espace connecté
│   └── mobile/              # Expo / React Native : iOS + Android
├── packages/
│   ├── domain/              # modèles métier, règles, constantes
│   ├── schemas/             # schémas Zod et validation partagée
│   ├── api-client/          # client typé vers le backend
│   ├── design-tokens/       # couleurs, espacements, typographie
│   └── config/              # configuration TypeScript / ESLint
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── functions/           # fonctions backend si pertinentes
├── docs/
│   ├── product-requirements.md
│   ├── architecture.md
│   ├── data-model.md
│   ├── security.md
│   └── decisions/
├── .github/workflows/
├── package.json
└── pnpm-workspace.yaml
```

## 4.3 Stack proposée

### Web
- Next.js App Router ;
- TypeScript strict ;
- composants accessibles ;
- React Hook Form + Zod pour les formulaires ;
- TanStack Query si les flux de données côté client le justifient.

### Mobile
- React Native avec Expo ;
- TypeScript ;
- Expo Router ;
- stockage local sécurisé pour les jetons/session selon le SDK ;
- file locale pour les brouillons de checklist et synchronisation contrôlée.

### Backend et données
- Supabase PostgreSQL ;
- Supabase Auth ;
- Supabase Storage avec politiques d'accès ;
- RLS sur toutes les tables exposées aux clients ;
- fonctions serveur / API routes pour les opérations privilégiées.

### Services externes
- OpenAI API pour les tâches IA strictement cadrées ;
- Stripe pour les paiements web ;
- service e-mail transactionnel ;
- Sentry ou équivalent pour les erreurs ;
- analytics respectueuse de la vie privée et configurable.

Ne pas imposer tous les fournisseurs immédiatement. Les interfaces doivent être isolées derrière des modules pour pouvoir changer de fournisseur.

## 4.4 Schéma d'architecture

```text
[ Site Next.js ]              [ App Expo iOS/Android ]
        |                                |
        +----------- API HTTPS ----------+
                         |
                [ Couche serveur ]
        Auth / droits / validation / quotas
                         |
        +----------------+------------------+
        |                |                  |
 [PostgreSQL]       [Stockage privé]   [Services externes]
 Supabase           Documents/photos   IA / Stripe / e-mail
        |
 [RLS + audit + migrations]
```

## 4.5 Structure des couches backend

- **Routes / contrôleurs :** valident la requête, authentifient, appliquent le rate limit.
- **Services métier :** logique d'analyse, véhicule, rapport, organisations et facturation.
- **Repositories :** accès aux tables.
- **Adapters :** OpenAI, Stripe, sources de données et e-mail.
- **Jobs :** traitements longs de documents, analyses IA et génération de rapports.

L'interface client ne doit jamais appeler directement un fournisseur IA avec une clé secrète.

---

# 5. Modèle de données initial

Créer les tables avec UUID, horodatage UTC, index utiles, contraintes, relations et politiques RLS.

| Table | Rôle | Champs clés indicatifs |
|---|---|---|
| `profiles` | Profil utilisateur | `id`, `display_name`, `avatar_url`, `locale` |
| `organizations` | Compte professionnel | `id`, `name`, `plan_id`, `created_by` |
| `organization_members` | Équipe et rôles | `organization_id`, `user_id`, `role`, `status` |
| `vehicles` | Véhicule normalisé | `id`, `make`, `model`, `generation`, `year`, `engine`, `gearbox` |
| `vehicle_cases` | Dossier/annonce utilisateur | `id`, `owner_id`, `organization_id`, `vehicle_id`, `price`, `mileage`, `source_url`, `status` |
| `vehicle_field_sources` | Provenance des champs | `case_id`, `field_name`, `source_type`, `source_ref`, `verified_at` |
| `vehicle_documents` | Documents privés | `case_id`, `storage_path`, `document_type`, `status`, `uploaded_by` |
| `analysis_runs` | Exécutions IA | `case_id`, `status`, `model_provider`, `prompt_version`, `created_at` |
| `analysis_findings` | Résultats structurés | `analysis_id`, `category`, `severity`, `description`, `confidence`, `source_ids` |
| `knowledge_items` | Fiches de fiabilité | `id`, `vehicle_scope`, `title`, `content`, `status`, `reviewed_at` |
| `knowledge_sources` | Sources documentaires | `knowledge_item_id`, `url`, `publisher`, `published_at`, `checked_at` |
| `inspection_templates` | Modèles de checklist | `id`, `title`, `vehicle_scope`, `version`, `published` |
| `inspection_sessions` | Visite en cours | `id`, `case_id`, `user_id`, `status`, `started_at`, `completed_at` |
| `inspection_items` | Points contrôlés | `session_id`, `template_item_id`, `result`, `note`, `photo_path` |
| `saved_cases` | Favoris | `user_id`, `case_id` |
| `comparisons` | Comparaisons | `id`, `user_id`, `title` |
| `comparison_items` | Véhicules comparés | `comparison_id`, `case_id` |
| `subscriptions` | Abonnements | `owner_id`, `provider`, `provider_ref`, `status`, `period_end` |
| `entitlements` | Droits d'accès | `owner_id`, `feature_key`, `limit_value`, `valid_until` |
| `notifications` | Notifications | `user_id`, `type`, `payload`, `read_at` |
| `audit_logs` | Actions sensibles | `actor_id`, `organization_id`, `action`, `target_type`, `target_id`, `created_at` |
| `support_tickets` | Support | `user_id`, `category`, `status`, `message` |

## Règles multi-tenant

- Un particulier ne voit que ses dossiers.
- Un membre professionnel ne voit que les données de son organisation selon son rôle.
- Un dossier peut être personnel ou appartenir à une organisation, pas les deux sans règle explicite.
- Le partage externe se fait par lien sécurisé, révocable, expirant et limité aux champs autorisés.
- Les rôles administrateur de plateforme ne sont jamais attribués via une simple valeur envoyée par le client.
- La RLS doit être testée avec au moins deux utilisateurs et deux organisations distinctes.

---

# 6. API et flux métier

Créer une API versionnée, documentée et typée. Exemples indicatifs :

| Méthode | Route | Fonction |
|---|---|---|
| `POST` | `/api/v1/cases` | Créer un dossier véhicule |
| `GET` | `/api/v1/cases` | Lister les dossiers accessibles |
| `GET` | `/api/v1/cases/:id` | Lire un dossier |
| `PATCH` | `/api/v1/cases/:id` | Modifier un dossier |
| `POST` | `/api/v1/cases/:id/documents` | Déclarer un upload document |
| `POST` | `/api/v1/cases/:id/analyze` | Démarrer une analyse |
| `GET` | `/api/v1/analyses/:id` | Lire le résultat et le statut |
| `POST` | `/api/v1/cases/:id/inspection-sessions` | Démarrer une visite |
| `PATCH` | `/api/v1/inspection-sessions/:id/items/:itemId` | Mettre à jour un point |
| `POST` | `/api/v1/comparisons` | Créer une comparaison |
| `POST` | `/api/v1/organizations` | Créer une organisation |
| `POST` | `/api/v1/organizations/:id/invitations` | Inviter un membre |
| `GET` | `/api/v1/organizations/:id/vehicles` | Lister le parc accessible |
| `POST` | `/api/v1/billing/checkout` | Créer une session de paiement côté serveur |
| `POST` | `/api/v1/webhooks/stripe` | Traiter un webhook signé |

Toutes les routes doivent vérifier l'identité, les droits sur la ressource, la validation des entrées, la limite de requêtes et la journalisation appropriée.

---

# 7. Intelligence artificielle : règles et format

## 7.1 Ce que l'IA peut faire

- extraire des champs à partir de documents fournis par l'utilisateur ;
- résumer les informations ;
- repérer des incohérences entre champs et documents ;
- expliquer des termes mécaniques ;
- mettre en relation le véhicule avec des fiches de connaissances validées ;
- générer des questions pertinentes à poser au vendeur ;
- classer les points à vérifier ;
- aider à produire un rapport lisible.

## 7.2 Ce que l'IA ne doit pas prétendre faire

- consulter le SIV ou HistoVec sans accès autorisé ;
- certifier l'état mécanique d'un véhicule à partir d'une annonce ;
- garantir qu'une photo ne montre aucun défaut ;
- inventer des pannes connues, des rappels, des intervalles d'entretien ou des prix ;
- présenter une estimation comme un prix de marché exact sans données suffisantes ;
- conclure qu'une voiture est sans risque.

## 7.3 Format structuré d'une analyse

```json
{
  "summary": "Résumé neutre et compréhensible",
  "vehicle_match": {
    "status": "confirmed | probable | insufficient_data",
    "matched_variant": null,
    "missing_fields": []
  },
  "listing_completeness": {
    "level": "low | medium | high",
    "missing_items": []
  },
  "consistency_checks": [
    {
      "label": "Cohérence année/version",
      "status": "ok | to_verify | inconsistent | unknown",
      "explanation": "...",
      "evidence_refs": []
    }
  ],
  "document_checks": [],
  "known_watch_points": [
    {
      "title": "...",
      "applicability": "confirmed | possible | not_enough_data",
      "severity": "low | medium | high",
      "why_it_matters": "...",
      "what_to_ask": [],
      "what_to_check": [],
      "source_refs": []
    }
  ],
  "visit_checklist": [],
  "questions_for_seller": [],
  "price_assessment": {
    "status": "unavailable | indicative",
    "range_min": null,
    "range_max": null,
    "currency": "EUR",
    "method": null,
    "sample_size": null,
    "confidence": "low | medium | high"
  },
  "limitations": [],
  "generated_at": "ISO-8601"
}
```

Valider la sortie par un schéma strict. Rejeter ou corriger les champs invalides. Garder la version du prompt, du modèle et des sources utilisées. Les sources doivent être consultables depuis l'interface.

## 7.4 Expérience des résultats

Distinguer visuellement :
- **Information fournie** par l'utilisateur ;
- **Information issue d'un document** ;
- **Information provenant d'une source externe** ;
- **Déduction IA** ;
- **Information inconnue ou non vérifiée**.

Afficher le niveau de confiance et les limites en langage simple. Une information inconnue ne doit jamais être convertie en indicateur positif.

---

# 8. Sécurité, confidentialité et conformité

## 8.1 Principes techniques

- HTTPS partout ;
- aucun secret dans le code client ;
- clés privées uniquement dans l'environnement serveur ;
- RLS et tests de permissions ;
- validation stricte des entrées ;
- upload avec limites de taille et types MIME autorisés ;
- stockage privé et URL signées à durée limitée ;
- protection contre les injections dans les prompts et documents ;
- rate limiting et quotas IA ;
- journalisation des actions sensibles ;
- sauvegardes et procédure de restauration ;
- séparation environnements développement, staging et production ;
- suppression des métadonnées EXIF sensibles des photos si inutile ;
- contrôle antivirus ou pipeline de sécurité pour les fichiers si disponible.

## 8.2 RGPD

Prévoir dès la conception :
- notice de confidentialité compréhensible ;
- collecte minimale des données ;
- finalités et bases légales documentées ;
- durées de conservation décidées pour chaque catégorie ;
- suppression et export du compte ;
- gestion des droits d'accès, rectification, opposition et effacement selon le cas ;
- consentement distinct lorsque requis pour analytics ou marketing ;
- registre des sous-traitants ;
- procédure de violation de données ;
- centre de gestion des préférences et demandes de droits.

Les photos de documents peuvent contenir des informations personnelles : limiter les accès, éviter les copies inutiles et ne pas les réutiliser pour entraîner des modèles sans base légale et information explicite adaptée.

## 8.3 Documents et véhicules

- Ne pas rendre publique une plaque d'immatriculation par défaut.
- Éviter la collecte d'identité du vendeur si elle n'est pas nécessaire.
- Masquer les données personnelles non nécessaires dans les rapports partagés.
- Un lien de partage doit être révocable et expirer.
- Un document externe est une donnée non fiable : il peut être faux, incomplet ou modifié.

## 8.4 Mentions produit

Afficher clairement que CheckCar fournit une aide à la décision, que les annonces et documents restent sous la responsabilité de leurs émetteurs, que l'analyse IA peut se tromper, et qu'une inspection mécanique indépendante est recommandée en cas de doute.

Faire valider les CGU, CGV, politique de confidentialité, politique cookies, contrats professionnels et mentions de responsabilité par un professionnel juridique avant lancement.

---

# 9. Modèle économique et offres

Tarification à tester avec des utilisateurs, pas à considérer comme définitive.

| Offre | Public | Exemple de limites/fonctions |
|---|---|---|
| Gratuit | Particuliers | Dossiers limités, aperçu des analyses, checklist de base |
| Premium | Particuliers | Plus d'analyses, rapports PDF, comparateur avancé, historique |
| Rapport à l'unité | Particuliers | Achat ponctuel d'un rapport complet |
| Pro | Vendeurs et garages | Parc, équipe, modèles, partage de rapports, statistiques |
| Pro Plus | Structures multi-sites | Plusieurs équipes, permissions avancées, exports et support renforcé |

Ne pas coder les tarifs en dur. Créer une table/configuration des plans, des droits (`entitlements`) et des limites, modifiables sans redéploiement.

Les paiements mobiles doivent être étudiés en fonction des règles applicables de l'App Store et de Google Play au moment de la publication. Garder une couche de facturation indépendante du fournisseur.

---

# 10. Stratégie de livraison

Le périmètre cible est complet, mais le développement doit être exécuté par phases validées. « Plateforme complète » ne signifie pas générer tout le code en une seule réponse.

| Phase | Livrable | Critère de validation |
|---|---|---|
| 0 — Cadrage | PRD, parcours, décisions d'architecture, risques | Documents cohérents et arbitrages consignés |
| 1 — Fondation | Monorepo, CI, design system, environnements | Web et mobile démarrent, lint/tests passent |
| 2 — Comptes | Auth, profils, organisations et rôles | Tests d'accès inter-utilisateurs réussis |
| 3 — Dossiers véhicules | Création, modification, import manuel, photos | Parcours création/sauvegarde complet |
| 4 — Connaissances | Base éditoriale et back-office | Publication avec source/relecture obligatoire |
| 5 — Analyse IA | Job serveur, sortie structurée, résultats | Pas d'affirmation sans preuve, tests de cas limites |
| 6 — Visites et rapports | Checklists, photos, export PDF | Utilisable sur mobile et sauvegarde fiable |
| 7 — Comparateur | Favoris, comparaison, partage | Comparaison cohérente et sécurisée |
| 8 — Espace Pro | Parc, équipe, dossiers, rapports | Isolation stricte entre organisations |
| 9 — Facturation | Plans, paiements et webhooks | Droits mis à jour uniquement par événements vérifiés |
| 10 — Admin et support | Gestion utilisateurs, contenus, signalements | Actions sensibles journalisées |
| 11 — Qualité et lancement | Sécurité, accessibilité, performances, stores | Recette, sauvegarde/restauration et checklist de publication |

À chaque phase : migrations, tests, documentation, démonstration, liste des limites et décision de passage à la phase suivante.

---

# 11. Prompts de développement à donner à l'IA

## Mode d'emploi

Utiliser un agent de programmation qui peut lire et modifier les fichiers du projet, exécuter des commandes et lancer les tests (par exemple un IDE avec agent ou un outil de coding agent).

1. Ouvrir un dépôt vide nommé `checkcar` ou le dépôt existant.
2. Envoyer d'abord le **Prompt 0 — Cadre maître**.
3. Envoyer ensuite les prompts 1, 2, 3… dans l'ordre, un seul prompt de phase à la fois.
4. Ne pas demander à l'IA de coder toutes les phases dans une seule exécution.
5. Après chaque phase, contrôler le résumé, lancer l'application et accepter le résultat avant de passer à la suite.
6. Si un service ou une API requiert un compte, une clé ou une autorisation, l'agent doit créer une interface et un mode mock, pas inventer un accès.

---

## PROMPT 0 — Cadre maître à conserver pendant tout le projet

```text
Tu es l'architecte logiciel principal, développeur full-stack senior, ingénieur mobile React Native et designer produit de CheckCar.

OBJECTIF
Construire CheckCar, une plateforme automobile premium pour la France, avec un site web Next.js, des applications iOS/Android React Native Expo, un backend sécurisé, une base de données, un espace particulier, un espace professionnel et un back-office d'administration.

POSITIONNEMENT
CheckCar aide les particuliers et les professionnels à constituer un dossier véhicule, analyser les informations disponibles, comprendre les points de vigilance documentés, préparer une visite, organiser les documents, comparer les voitures et partager des rapports.
CheckCar n'est ni un expert automobile certifié, ni un diagnostic mécanique à distance, ni un accès garanti aux bases administratives.

DIRECTION ARTISTIQUE
Dark premium : fond #080B11, surfaces #0E141E et #121B28, bordures #263244, texte #F4F7FB, secondaire #9AA8BA, bleu électrique #2F80FF. Style automobile haut de gamme, propre, professionnel et lisible. Animations discrètes. Responsive et accessible.

STACK CIBLE
- Monorepo pnpm + Turborepo ou structure équivalente justifiée.
- apps/web : Next.js App Router, TypeScript strict.
- apps/mobile : Expo + React Native + TypeScript + Expo Router.
- Supabase : PostgreSQL, Auth, Storage, RLS et migrations.
- OpenAI API uniquement depuis un environnement serveur sécurisé.
- Stripe pour la facturation web, avec adaptateur de facturation indépendant.
- Tests web Playwright, tests unitaires/intégration et tests mobiles adaptés.

RÈGLES ABSOLUES
1. Ne fais jamais tout le projet en une seule fois. Travaille par phases et attends un prompt de phase.
2. Avant de coder, inspecte le dépôt et lis les fichiers existants. Ne détruis pas de travail existant.
3. Si le dépôt est vide, crée une structure simple et maintenable.
4. Ne prétends jamais qu'une API, clé, base de données ou intégration fonctionne si elle n'a pas été réellement configurée et testée.
5. N'invente aucune donnée de fiabilité automobile, aucun rappel constructeur, aucun prix de marché, aucun historique de véhicule ni fait administratif.
6. Ne scrape pas des sites d'annonces sans autorisation explicite, API contractuelle ou conditions d'utilisation qui le permettent. Prévois la saisie manuelle et les adaptateurs autorisés.
7. Ne prétends pas interroger HistoVec ou le SIV. Accepte les documents ou rapports que le vendeur partage volontairement.
8. L'IA ne doit jamais certifier l'état mécanique d'un véhicule ni garantir l'absence de défaut.
9. Toute information importante doit afficher sa provenance : saisie utilisateur, document, source externe ou déduction IA.
10. Les secrets ne sont jamais dans le client web/mobile ni dans Git. Utilise des variables d'environnement et des fichiers `.env.example` sans vraie clé.
11. Toute table accessible côté client doit être protégée par RLS et testée.
12. Les données d'un utilisateur et d'une organisation ne doivent jamais être visibles par un autre utilisateur non autorisé.
13. Les migrations SQL sont versionnées. Pas de modification manuelle non documentée de la base.
14. Chaque fonctionnalité doit avoir des états loading, empty, error, success et forbidden si pertinents.
15. Écris du code réutilisable, typé, accessible, testé et documenté. Évite les composants géants et les duplications.
16. N'ajoute pas de dépendance lourde si une solution simple existe. Justifie les choix structurants.
17. N'utilise pas de faux contenu de démonstration dans la production. Les données seed doivent être identifiées comme démo.
18. Toute donnée générée par IA doit être validée par schéma côté serveur et enregistrée avec la version de prompt et les références sources.

MÉTHODE POUR CHAQUE PHASE
A. Résume l'objectif et les contraintes.
B. Inspecte les fichiers concernés.
C. Propose un plan court des changements.
D. Implémente uniquement la phase demandée.
E. Ajoute ou mets à jour les tests.
F. Exécute lint, typecheck, tests et build pertinents.
G. Corrige les erreurs introduites.
H. Mets à jour la documentation.
I. Termine par : fichiers créés/modifiés, fonctionnalités, commandes exécutées, résultats des tests, variables d'environnement nécessaires, limites restantes et étapes manuelles à effectuer.

Si une exigence est impossible sans accès externe, construis une interface propre et un mode mock clairement identifié. Ne bloque pas tout le projet et ne simule pas une intégration réelle.
```

## PROMPT 1 — Cadrage, audit et plan de construction

```text
Applique le cadre maître CheckCar.

Pour cette phase, ne développe pas encore les fonctionnalités métier. Audite le dépôt et prépare les documents de référence.

À produire dans /docs :
1. product-requirements.md : objectifs, utilisateurs, problèmes, périmètre, modules, fonctionnalités et critères d'acceptation.
2. user-flows.md : parcours particulier, professionnel, administrateur et parcours d'import d'annonce/document.
3. architecture.md : composants, flux entre web/mobile/API/base/services externes et décisions techniques.
4. data-model.md : tables, relations, contraintes, index et règles multi-tenant.
5. security-and-privacy.md : menaces, RLS, stockage, droits utilisateur, conservation, logs, secrets et limites des données.
6. roadmap.md : phases et critères de passage.
7. decisions/ : consigner les décisions structurantes avec contexte et alternatives.

Distingue clairement les fonctions disponibles sans fournisseur externe des fonctions qui nécessitent un compte, une API, une licence ou une autorisation.

Prépare une matrice des risques : scraping d'annonces, accès HistoVec/SIV, qualité des données de fiabilité, photos/documents personnels, hallucinations IA, paiement mobile, isolation des organisations.

Ne crée pas de fonctionnalités factices. Si le dépôt contient déjà des éléments, conserve-les et documente leur état.

Critère de fin : tous les documents existent, sont cohérents entre eux et le plan de phases est suffisamment détaillé pour démarrer la fondation technique.
```

## PROMPT 2 — Fondation technique, monorepo et design system

```text
Applique le cadre maître CheckCar et utilise les décisions de /docs.

Construis la fondation technique du monorepo :
- pnpm workspace et Turborepo si utile ;
- apps/web en Next.js App Router + TypeScript strict ;
- apps/mobile avec Expo, React Native, TypeScript et Expo Router ;
- packages/domain, packages/schemas, packages/design-tokens et packages/config ;
- configuration ESLint, Prettier, TypeScript, variables d'environnement et scripts communs ;
- pipeline CI qui installe, lint, typecheck et teste les projets.

Crée un design system dark premium :
- couleurs définies en tokens ;
- typographie, espacements, radius, ombres discrètes ;
- boutons, champs, cartes, badges, tableaux, navigation, modales, toasts, skeletons et états vides ;
- composants web et mobile adaptés séparément mais cohérents visuellement.

Crée les premières pages de navigation sans logique métier :
Web : landing page, connexion, inscription, dashboard squelette, espace professionnel squelette, page 404.
Mobile : onboarding léger, connexion, dashboard squelette et navigation basse.

Ajoute une configuration de thème cohérente avec la marque CheckCar. Le résultat doit être soigné, responsive, accessible et utilisable sur téléphone.

Ajoute `.env.example` avec des noms de variables sans secrets. Explique comment démarrer web et mobile localement.

Ne mets aucune vraie clé API. Ne crée pas de fonctionnalité d'analyse simulant une vraie IA.

Critère de fin : les deux applications démarrent, navigation fonctionnelle, composants de base cohérents, lint/typecheck/build passants.
```

## PROMPT 3 — Authentification, profils et organisations

```text
Applique le cadre maître CheckCar. Implémente l'authentification avec Supabase Auth et les profils.

Fonctions :
- inscription e-mail/mot de passe ;
- connexion et déconnexion ;
- vérification d'e-mail si activée ;
- récupération et réinitialisation de mot de passe ;
- gestion de session web et mobile ;
- profil : nom affiché, avatar facultatif, langue, préférences ;
- choix du type de compte : particulier ou professionnel ;
- création d'une organisation professionnelle ;
- invitations de membres ;
- rôles d'organisation : owner, admin, seller, viewer ;
- changement d'organisation si un compte appartient à plusieurs équipes.

Sécurité :
- créer les migrations ;
- activer RLS ;
- écrire des tests démontrant qu'un utilisateur ne peut pas lire/modifier le profil d'un autre ;
- tester l'isolation de deux organisations ;
- ne jamais se fier à un rôle envoyé par le client ;
- protéger les écrans et routes ;
- ne jamais exposer service-role key.

UX : formulaires validés, messages d'erreur compréhensibles, états de chargement, compte déjà existant, session expirée, réseau indisponible.

Prévois une interface de suppression de compte et de demande d'export, même si le traitement final d'une demande doit être confirmé côté serveur.

Critère de fin : parcours auth web et mobile testés, RLS validée avec plusieurs utilisateurs, documentation des variables et procédures de configuration Supabase.
```

## PROMPT 4 — Dossiers véhicules et ajout d'annonce

```text
Applique le cadre maître CheckCar. Implémente le module central de création et gestion des dossiers véhicules.

Méthodes de création :
1. Saisie manuelle guidée.
2. Collage d'une URL d'annonce conservée comme référence.
3. Import de données que l'utilisateur colle ou fournit.
4. Adaptateur de fournisseur autorisé, uniquement si les accès et conditions sont configurés.

Ne fais aucun scraping universel. Si l'URL appartient à une source non intégrée ou non autorisée, affiche un formulaire avec les champs à recopier et la possibilité d'ajouter des captures/photos.

Champs : marque, modèle, génération, année, finition, motorisation, carburant, puissance, boîte, kilométrage, prix, vendeur, localisation approximative facultative, URL, notes et photos.

Fonctions :
- création, modification, suppression logique si nécessaire ;
- sauvegarde automatique ou brouillon ;
- validation des champs ;
- recherche de véhicules ;
- import de photos via stockage privé ;
- association du dossier à un utilisateur ou à une organisation ;
- provenance par champ ;
- états « à confirmer » pour les données manquantes ;
- favoris et liste de dossiers.

N'infère pas une finition ou une motorisation précise uniquement à partir d'un modèle général. Si incertain, garde le champ inconnu.

UI : wizard en étapes sur mobile et formulaire clair sur desktop. Affiche l'aperçu du dossier et son taux de complétude, sans le présenter comme un score de fiabilité mécanique.

Ajoute tests de création, validation, droits, upload et erreurs. Critère de fin : un utilisateur peut créer, modifier, sauvegarder et rouvrir son dossier sur web et mobile.
```

## PROMPT 5 — Base de connaissances automobile et back-office éditorial

```text
Applique le cadre maître CheckCar. Construis la base de connaissances automobile, son interface de consultation et son outil de gestion éditoriale.

Modèle des fiches : marque, modèle, génération, année/plage, moteur/code moteur, boîte, titre, description, symptômes éventuels, gravité indicative, contexte, questions à poser, vérifications conseillées, sources, date de vérification, statut et relecteur.

Statuts : draft, in_review, published, archived.
Une fiche n'est visible par les utilisateurs que si elle est publiée et possède au minimum une source qualifiée et une date de vérification.

Back-office :
- créer et modifier une fiche ;
- rattacher plusieurs variantes ;
- ajouter les sources et la date de consultation ;
- demander une relecture ;
- publier, archiver et consulter l'historique ;
- rechercher et filtrer ;
- prévenir des fiches anciennes à revalider.

Consultation : recherche par marque, modèle, génération, moteur et boîte ; filtres ; fiches liées ; avertissement si les données ne couvrent pas la variante exacte.

Ne génère pas de fausses pannes pour remplir la base. Crée uniquement quelques entrées de démonstration explicitement marquées DEMO, sans les afficher comme des connaissances validées en production.

Ajoute rôles d'accès, RLS, tests et audit des publications. Critère de fin : un éditeur habilité peut créer une fiche sourcée, la faire relire puis la publier ; un utilisateur ne voit que les fiches publiées.
```

## PROMPT 6 — Moteur d'analyse IA et rapport

```text
Applique le cadre maître CheckCar. Développe le moteur d'analyse en traitement serveur asynchrone ou contrôlé.

ENTRÉES
- caractéristiques du dossier ;
- champs et provenance ;
- documents effectivement fournis et dont l'extraction a réussi ;
- photos éventuellement ;
- fiches de connaissances publiées applicables ;
- sources de prix autorisées si elles sont configurées.

PIPELINE
1. Vérifier les droits et quotas.
2. Rassembler uniquement les données nécessaires.
3. Construire un prompt serveur versionné.
4. Appeler le fournisseur IA via un adaptateur serveur.
5. Valider la réponse JSON par schéma strict.
6. Vérifier que les références de sources existent réellement.
7. Enregistrer statut, version de prompt, fournisseur/modèle, sources et résultat.
8. Exposer le résultat au propriétaire du dossier.

SECTIONS DU RAPPORT
- résumé ;
- adéquation des caractéristiques ;
- informations manquantes ;
- cohérence annonce/documents ;
- points de vigilance issus de fiches publiées ;
- questions à poser au vendeur ;
- checklist recommandée ;
- estimation indicative du prix uniquement si la source est autorisée et l'échantillon suffisant ;
- limites de l'analyse.

RÈGLES
- ne jamais inventer un problème connu ;
- ne jamais prétendre vérifier le SIV, HistoVec, un contrôle technique ou une campagne de rappel sans source réelle ;
- ne pas diagnostiquer mécaniquement une voiture à partir de photos ;
- ne pas convertir une donnée inconnue en résultat rassurant ;
- différencier preuve, saisie utilisateur, document, source et déduction IA ;
- dire explicitement lorsqu'une analyse est incomplète.

Créer une interface d'analyse avec progression, erreur récupérable, résultat détaillé et sources cliquables. Prévoir re-lancement contrôlé et limites de coût. Ne jamais exposer la clé IA au client.

Créer des tests avec cas : données complètes, données insuffisantes, moteur inconnu, document contradictoire, sortie JSON invalide, source inconnue, quota dépassé, échec fournisseur.

Critère de fin : le rapport est structuré, traçable, sûr et n'affiche aucun fait non sourcé comme une certitude.
```

## PROMPT 7 — Documents, checklist de visite et rapport PDF

```text
Applique le cadre maître CheckCar. Implémente les documents et le mode inspection mobile.

DOCUMENTS
- upload de PDF, JPG, PNG dans un espace privé ;
- taille et type limités ;
- nom du document, date, catégorie et commentaire ;
- statut de traitement ;
- téléchargement/suppression ;
- extraction de champs uniquement si le fournisseur est configuré et les résultats confirmés ;
- affichage clair des erreurs de lecture.

Types : HistoVec partagé, contrôle technique, facture, carnet d'entretien, certificat administratif, devis, rapport d'expertise, photo.
Ne pas déclarer un document officiel vérifié par CheckCar simplement parce qu'un fichier a été téléversé. HistoVec doit être fourni volontairement par le vendeur ou l'utilisateur.

CHECKLIST
- modèles par étapes ;
- états : not_checked, checked_ok, issue_found, not_verifiable ;
- note et photo par point ;
- progression sauvegardée ;
- reprise de session ;
- date et auteur de chaque observation ;
- recommandation de demander un avis professionnel quand approprié.

RAPPORT PDF
Créer un rapport imprimable et téléchargeable contenant véhicule, date, informations confirmées, données inconnues, documents fournis, points de vigilance sourcés, observations de visite et avertissements. Le rapport doit distinguer les observations de l'utilisateur et les informations IA.

Mobile : boutons assez grands, utilisable en extérieur, étapes courtes, sauvegarde automatique et messages explicites si hors ligne. Ne pas présenter la checklist comme un contrôle technique réglementaire.

Critère de fin : une visite peut être réalisée de bout en bout sur mobile et le rapport PDF peut être généré, téléchargé et partagé de façon sécurisée.
```

## PROMPT 8 — Favoris, comparateur et partage sécurisé

```text
Applique le cadre maître CheckCar. Construis les favoris, le comparateur et le partage de rapports.

FAVORIS
- ajouter/retirer un dossier ;
- notes privées ;
- filtres et tri ;
- statut de suivi : à regarder, visite prévue, en négociation, acheté, abandonné.

COMPARATEUR
- comparer 2 à 4 véhicules ;
- tableau responsive ;
- caractéristiques et prix ;
- kilométrage et année ;
- documents disponibles/manquants ;
- points de vigilance sourcés ;
- coût/consommation uniquement si données crédibles ;
- champs inconnus visibles ;
- choix de critères prioritaires.

Ne calcule pas un gagnant artificiel si les données sont insuffisantes. Si un classement personnalisé est proposé, montre les critères, pondérations et limites.

PARTAGE
- créer un lien sécurisé, révocable et expirant ;
- sélectionner les sections autorisées ;
- masquer les notes privées, e-mails, téléphone, identité vendeur et métadonnées non nécessaires ;
- permettre de désactiver le lien ;
- journaliser la création/révocation sans exposer le contenu dans les logs.

Critère de fin : utilisateur peut comparer plusieurs dossiers et transmettre un rapport en contrôlant précisément ce que le destinataire voit.
```

## PROMPT 9 — Espace professionnel CheckCar Pro

```text
Applique le cadre maître CheckCar. Implémente l'espace B2B multi-organisation.

Fonctions :
- tableau de bord organisation ;
- parc de véhicules ;
- ajout manuel et import CSV selon un modèle documenté ;
- fiches véhicules et documents ;
- dossiers d'analyse ;
- rapports partageables ;
- équipe, invitations et rôles ;
- filtres, recherche et statuts ;
- statistiques d'activité ;
- paramètres et facturation.

Rôles : owner, admin, seller, viewer. Définir précisément les permissions. Un vendeur peut créer/éditer les dossiers qui lui sont affectés selon les règles ; un lecteur ne peut pas modifier ; seul owner/admin gère les membres et factures.

MULTI-TENANT
- toutes les ressources portent une organisation propriétaire si elles sont professionnelles ;
- RLS vérifie l'appartenance et le rôle ;
- les invitations ont un token aléatoire, une expiration et un usage contrôlé ;
- les membres retirés perdent immédiatement l'accès ;
- aucun ID d'organisation envoyé par le client ne suffit à autoriser l'accès.

UX
Prévoir une navigation pro distincte et une expérience responsive. Afficher des indicateurs utiles mais non trompeurs : véhicules actifs, rapports produits, dossiers incomplets et activité de l'équipe.

Ajouter tests d'isolation entre deux entreprises, de permissions par rôle et de révocation d'un membre.

Critère de fin : deux organisations de test ne peuvent jamais consulter leurs véhicules, documents, rapports ou membres respectifs.
```

## PROMPT 10 — Abonnements et paiements

```text
Applique le cadre maître CheckCar. Implémente la couche de plans, droits et paiements en gardant les fournisseurs remplaçables.

Créer des plans configurables : Free, Premium, Pro et Pro Plus, avec limites configurables : nombre d'analyses, véhicules, membres, exports et stockage.

Créer :
- page tarifs ;
- sélection de plan ;
- checkout web via Stripe côté serveur ;
- page succès/annulation ;
- gestion abonnement et portail client si disponible ;
- webhook Stripe avec vérification de signature ;
- table d'événements idempotents ;
- calcul des entitlements depuis l'état confirmé par le serveur ;
- factures et historique accessibles ;
- gestion de paiement échoué, annulation et fin de période.

Ne donne jamais un droit premium sur la seule base d'une redirection navigateur. Les webhooks vérifiés font foi. Ne stocke pas de données de carte bancaire.

Mobile : ne décide pas arbitrairement que Stripe est le moyen de paiement pour les fonctionnalités numériques vendues dans l'app. Prépare une interface `BillingProvider` et documente la validation nécessaire des règles App Store et Google Play avant activation des achats mobiles.

Les montants et limites doivent être stockés en configuration/DB, pas dispersés dans les composants.

Tests : webhook invalide, événement dupliqué, paiement échoué, annulation, changement de plan, expiration et tentative d'accès premium sans entitlement.

Critère de fin : les droits d'accès sont fiables, audités et pilotés côté serveur.
```

## PROMPT 11 — Back-office, support, notifications et supervision

```text
Applique le cadre maître CheckCar. Implémente le back-office administrateur et les outils d'exploitation.

ADMIN
- recherche d'utilisateurs et organisations ;
- suspension/réactivation avec motif ;
- gestion des rôles par procédure contrôlée ;
- fiches de connaissances, sources, relectures et checklist ;
- configuration des adaptateurs de données ;
- gestion des signalements ;
- suivi des analyses et erreurs techniques ;
- gestion des plans ;
- audit logs des actions sensibles.

SUPPORT
- tickets utilisateur ;
- catégories, statuts, notes internes et réponses ;
- accès aux métadonnées nécessaires au diagnostic, sans ouvrir automatiquement les documents privés.

NOTIFICATIONS
- notifications dans l'app ;
- e-mails transactionnels : bienvenue, invitation, rapport prêt, changement abonnement, sécurité ;
- préférences marketing séparées ;
- désabonnement des communications non essentielles.

OBSERVABILITÉ
- logs structurés sans secrets ni données documentaires sensibles ;
- suivi des erreurs ;
- suivi coût/volume IA ;
- alertes sur les jobs en échec ;
- métriques agrégées ;
- tableau de santé des services.

Protéger l'admin par rôle serveur, éventuellement MFA, et journaliser toute action à fort impact.

Critère de fin : une équipe habilitée peut gérer contenu et support sans contourner les règles de confidentialité.
```

## PROMPT 12 — Audit sécurité, QA complète et préparation de publication

```text
Applique le cadre maître CheckCar. N'ajoute pas de nouvelles fonctionnalités sauf pour corriger un défaut bloquant. Effectue une revue de préparation au lancement.

AUDIT FONCTIONNEL
- parcours complet particulier ;
- parcours visite mobile ;
- parcours professionnel ;
- parcours administrateur ;
- paiements et droits ;
- partage de rapport ;
- gestion des erreurs et états vides.

AUDIT SÉCURITÉ
- RLS table par table ;
- tests cross-user et cross-organization ;
- secrets dans le bundle et historique Git ;
- accès Storage ;
- liens de partage expirés/révoqués ;
- validations et rate limits ;
- upload malformé et tailles limites ;
- prompt injection dans documents et annonces ;
- logs contenant des données personnelles ;
- endpoints admin ;
- vérification signatures webhooks.

AUDIT QUALITÉ
- lint, typecheck, tests unitaires, intégration, e2e ;
- build web ;
- build de test mobile ;
- accessibilité clavier/lecteur d'écran sur écrans essentiels ;
- affichage petits écrans ;
- performances et images ;
- comportement réseau lent/indisponible ;
- sauvegardes et procédure de restauration.

PRÉPARATION PRODUCTION
- environnements staging et production séparés ;
- variables d'environnement inventoriées ;
- migrations reproductibles ;
- domaine, HTTPS, e-mails et DNS documentés ;
- politiques confidentialité/CGU/CGV à faire valider ;
- suppression/export de compte testés ;
- comptes de démonstration non présents en production ;
- fiches auto de production relues et sourcées ;
- conformité des sources d'annonces et images vérifiée ;
- checklists de publication App Store et Google Play documentées.

Produis `/docs/release-readiness.md` avec les résultats PASS/FAIL/BLOCKED, les preuves, les risques restants et les actions manuelles. Ne déclare pas le produit prêt si une faille critique, une fuite inter-tenant ou une intégration fictive subsiste.
```

---

# 12. Critères d'acceptation globaux

Le projet ne peut être considéré comme prêt pour un lancement public que si :

- un particulier peut s'inscrire, ajouter un véhicule, joindre un document, lancer une analyse, préparer une visite et sauvegarder le rapport ;
- un professionnel peut créer une organisation, inviter des membres, gérer un parc et partager des dossiers ;
- l'administrateur peut gérer les fiches sourcées et les utilisateurs avec audit ;
- les données sont isolées entre utilisateurs et organisations ;
- l'IA ne présente pas d'informations inconnues comme des faits ;
- les sources sont affichées et vérifiables ;
- les liens de partage peuvent être révoqués ;
- les erreurs et états vides sont traités ;
- les parcours essentiels sont testés sur web et mobile ;
- les coûts IA, stockage et paiements sont suivis ;
- les mentions légales et règles de confidentialité ont été revues avant commercialisation.

## 12.1 Points à décider avant la production

1. Nom commercial CheckCar : vérifier disponibilité de marque, nom de domaine et noms dans les stores avant engagement.
2. Politique exacte des offres et prix après tests utilisateurs.
3. Sources de données techniques sous licences compatibles.
4. Fournisseurs de données de prix et conditions d'utilisation.
5. Périmètre exact des formats de documents pris en charge.
6. Règles de partage et durée de conservation des dossiers.
7. Conditions de publication et paiement des versions mobiles.
8. Conditions contractuelles pour les comptes professionnels.

---

# 13. Sources officielles et références de cadrage

Les sources ci-dessous servent à cadrer les intégrations et les règles de prudence. Les conditions et documentations doivent être revérifiées avant chaque intégration ou lancement.

- HistoVec — page acheteur : https://histovec.interieur.gouv.fr/histovec/acheteur
- HistoVec — accueil et partage par le propriétaire : https://histovec.interieur.gouv.fr/histovec/
- Service-Public — vendre ou donner son véhicule, certificat de situation administrative et rapport HistoVec : https://www.service-public.fr/particuliers/vosdroits/F34300
- Data.gouv — API extrait d'immatriculation véhicule, accès et périmètre : https://www.data.gouv.fr/dataservices/api-extrait-dimmatriculation-vehicule-agence-nationale-des-titres-securises-bouquet-api-particulier
- Data.gouv — informations relatives aux API de plaques / accès restreints : https://www.data.gouv.fr/support/help/datagouv
- ADEME — Car Labelling et données des véhicules commercialisés : https://www.data.gouv.fr/dataservices/ademe-car-labelling
- CNIL — Guide RGPD du développeur : https://www.cnil.fr/fr/technologies/guide-rgpd-du-developpeur
- CNIL — Sécurité des applications mobiles : https://www.cnil.fr/fr/securite-applications-mobiles-conception-et-developpement
- CNIL — durées de conservation : https://www.cnil.fr/fr/passer-laction/les-durees-de-conservation-des-donnees

**Note :** ce cahier des charges est un document produit et technique de départ, pas un avis juridique, une validation de licence de données, ni une garantie de conformité réglementaire. Les contrats, intégrations, conditions des stores et documents juridiques doivent être validés avant commercialisation.
