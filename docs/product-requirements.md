# CheckCar — Product Requirements (PRD)

> Source : `docs/source/cahier-des-charges.md` (v1.0). Ce document en est la version opérationnelle.
> Statut : **Phase 1 — à valider**.

## 1. Objectif

Aider l'acheteur d'un véhicule d'occasion (particulier ou pro) à **comprendre une annonce, préparer une visite et décider de façon éclairée**, en gardant toutes les informations au même endroit.

**Règle fondatrice :** CheckCar est un assistant d'achat et d'inspection visuelle/documentaire. Ce n'est **pas** un expert certifié, **pas** un accès aux fichiers administratifs (SIV/HistoVec), **pas** une garantie d'absence de défaut.

Promesses interdites dans l'UI, le marketing et les sorties IA : « garanti sans problème », « diagnostic certain », « historique officiel complet », « prix exact ».

## 2. Utilisateurs

| Persona                                                                              | Besoins clés                                                                                                         |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| **Particulier acheteur**                                                             | Comparer des annonces, comprendre une motorisation, savoir quoi vérifier, collecter des preuves, partager un rapport |
| **Professionnel** (vendeur VO, petite concession, préparateur/inspecteur partenaire) | Documenter son stock, centraliser les pièces, partager un dossier client clair, travailler en équipe                 |
| **Éditeur de contenu** (interne)                                                     | Rédiger, sourcer, faire relire et publier les fiches de fiabilité                                                    |
| **Admin plateforme / support** (interne)                                             | Gérer comptes, plans, signalements, RGPD, supervision — sans accès libre aux documents privés                        |

## 3. Problèmes adressés

1. Annonces incomplètes ou incohérentes (version, puissance, kilométrage).
2. Méconnaissance des points de vigilance par génération/moteur/boîte.
3. Visite non préparée, rien de noté, aucune preuve.
4. Documents dispersés (CT, factures, HistoVec partagé).
5. Comparaison difficile entre plusieurs véhicules aux données inégales.
6. Côté pro : dossiers non standardisés, partage client manuel, pas d'outil d'équipe.

## 4. Périmètre

### Inclus (cible complète, livrée par phases — voir `roadmap.md`)

Comptes & organisations · Dossiers véhicules · Import d'annonce par adaptateurs · Documents · Base de connaissances éditoriale · Analyse IA cadrée · Checklist de visite mobile · Rapports PDF · Favoris & comparateur · Partage sécurisé · Espace Pro · Plans & paiements · Back-office admin/support · Notifications · Observabilité.

### Exclu (explicitement)

- Scraping universel de sites d'annonces.
- Interrogation du SIV / génération de rapports HistoVec.
- Diagnostic mécanique à distance, notation globale « état mécanique ».
- Estimation de prix sans source de marché sous licence et échantillon suffisant.
- Achats in-app mobiles tant que les règles stores n'ont pas été validées.

## 5. Modules et fonctionnalités

| #   | Module                                                        | Particulier      | Pro              | Admin                          |
| --- | ------------------------------------------------------------- | ---------------- | ---------------- | ------------------------------ |
| M1  | Auth, profil, choix type de compte                            | ✔                | ✔                | Gestion comptes                |
| M2  | Organisations, invitations, rôles (owner/admin/seller/viewer) | —                | ✔                | Admin orgs                     |
| M3  | Dossier véhicule + provenance par champ                       | ✔                | ✔                | Modération sur signalement     |
| M4  | Import d'annonce (adaptateurs)                                | ✔                | ✔                | Config adaptateurs             |
| M5  | Documents privés (dont HistoVec partagé)                      | ✔                | ✔                | Contrôles sécurité             |
| M6  | Base de connaissances                                         | Lecture (publié) | Lecture (publié) | Création / revue / publication |
| M7  | Analyse IA structurée                                         | ✔ (quota)        | ✔ (quota)        | Supervision / audit            |
| M8  | Checklist de visite (mobile first, offline tolérant)          | ✔                | ✔                | Modèles                        |
| M9  | Rapport PDF                                                   | Selon offre      | ✔                | Modèles / logs                 |
| M10 | Favoris, statut de suivi, comparateur 2–4                     | ✔                | ✔                | —                              |
| M11 | Partage par lien révocable/expirant                           | ✔                | ✔                | —                              |
| M12 | Parc pro, import CSV, statistiques                            | Optionnel        | ✔                | —                              |
| M13 | Plans, entitlements, paiement Stripe (web)                    | ✔                | ✔                | Gestion plans                  |
| M14 | Back-office, support, signalements, RGPD, audit               | —                | —                | ✔                              |
| M15 | Notifications in-app + e-mails transactionnels                | ✔                | ✔                | Templates                      |

## 6. Exigences transverses

- **Provenance** : chaque donnée affichée porte son origine — `user_input`, `document`, `external_source`, `ai_inference`, `unknown`.
- **Inconnu ≠ positif** : une donnée manquante n'améliore jamais un indicateur.
- **Pas de note unique** : indicateurs séparés — complétude du dossier, cohérence, entretien documenté, points à vérifier, confiance des estimations.
- **États d'interface** obligatoires par écran : vide, chargement, erreur réseau, erreur serveur, succès, accès refusé, partiel, aucun résultat. Les saisies sont conservées sur erreur récupérable.
- **Accessibilité** : contrastes AA, navigation clavier, lecteurs d'écran, couleur jamais seule porteuse de sens.
- **Mentions** : aide à la décision, l'IA peut se tromper, inspection indépendante recommandée en cas de doute.
- **Langue** : FR au lancement, i18n prête (`locale` sur profil).
- **Données démo** : toujours marquées `is_demo = true`, jamais en production.

## 7. Disponibilité selon dépendances externes

| Fonction                                           | Sans fournisseur externe      | Nécessite compte / API / licence                    |
| -------------------------------------------------- | ----------------------------- | --------------------------------------------------- |
| Comptes, profils, organisations                    | —                             | Projet Supabase (gratuit en dev, local via CLI)     |
| Saisie manuelle, URL de référence, données collées | ✔                             | —                                                   |
| Adaptateur `authorized-provider`                   | —                             | Contrat / API d'un site d'annonces                  |
| Upload documents/photos                            | —                             | Supabase Storage                                    |
| Extraction structurée de documents                 | Mode mock                     | Fournisseur IA (OpenAI)                             |
| Analyse IA                                         | Mode mock (marqué)            | Clé OpenAI serveur                                  |
| Base de connaissances                              | ✔ (contenu éditorial interne) | Sources documentaires vérifiées par humain          |
| Données officielles véhicules                      | —                             | ADEME Car Labelling (open data, licence à vérifier) |
| Fourchette de prix                                 | Indisponible par défaut       | Fournisseur de cotes sous licence                   |
| Checklist, comparateur, favoris                    | ✔                             | —                                                   |
| PDF                                                | ✔ (génération serveur)        | —                                                   |
| Paiement web                                       | Mode mock                     | Compte Stripe                                       |
| Paiement mobile                                    | Non activé                    | Validation règles App Store / Google Play           |
| E-mails                                            | Mode console en dev           | Fournisseur e-mail transactionnel                   |
| Suivi d'erreurs                                    | Logs console                  | Sentry ou équivalent                                |
| Données d'immatriculation (API ANTS)               | —                             | Habilitation administrative — **hors périmètre**    |

## 8. Critères d'acceptation par module

**M1 Auth** — inscription/connexion/déconnexion/reset sur web et mobile ; session expirée gérée ; un utilisateur ne lit ni ne modifie le profil d'un autre (test RLS).

**M2 Organisations** — création, invitation par token aléatoire expirant à usage unique, rôles appliqués côté serveur ; membre retiré = perte d'accès immédiate ; deux orgs de test totalement isolées.

**M3 Dossier** — création/modification/réouverture web + mobile ; brouillon auto ; champs inconnus marqués « à confirmer » ; provenance enregistrée pour chaque champ renseigné ; aucune finition/motorisation inférée d'un modèle générique ; taux de complétude affiché sans être présenté comme fiabilité.

**M4 Import** — URL toujours conservée ; extraction uniquement via adaptateur au statut `active` pour le domaine ; sinon formulaire de saisie assistée ; aucune donnée non obtenue présentée comme issue de l'annonce.

**M5 Documents** — PDF/JPG/PNG, taille et MIME limités, stockage privé, URL signées courtes ; suppression/téléchargement par le propriétaire ; aucun document marqué « vérifié par CheckCar » du seul fait de l'upload ; EXIF sensibles retirés.

**M6 Connaissances** — fiche visible seulement si `published` + ≥ 1 source qualifiée + date de vérification ; fiche IA = brouillon jusqu'à validation humaine ; « information insuffisante » si pas de source ; historique et audit des publications.

**M7 Analyse IA** — prompt serveur versionné ; sortie validée par schéma strict ; références de sources vérifiées existantes ; statut, modèle, version prompt enregistrés ; cas limites testés (données insuffisantes, moteur inconnu, doc contradictoire, JSON invalide, source inconnue, quota dépassé, échec fournisseur) ; aucun fait non sourcé affiché comme certain.

**M8 Checklist** — états `not_checked / checked_ok / issue_found / not_verifiable` ; note + photo par point ; sauvegarde auto et reprise après fermeture ; file locale hors ligne + synchro ; recommandation d'inspection pro si anomalies.

**M9 PDF** — distingue observations utilisateur / informations IA / inconnues ; avertissements présents ; téléchargement sécurisé.

**M10 Comparateur** — 2 à 4 dossiers ; inconnus visibles ; aucun gagnant si données insuffisantes ; si classement personnalisé : critères, pondérations et limites affichés.

**M11 Partage** — lien à token aléatoire, révocable, expirant, sections sélectionnées ; notes privées et données perso masquées ; création/révocation journalisées sans contenu.

**M12 Pro** — parc, import CSV documenté, statistiques non trompeuses, permissions par rôle testées.

**M13 Facturation** — droits mis à jour uniquement par webhooks signés ; événements idempotents ; aucune carte stockée ; tarifs et limites en base.

**M14 Admin** — accès par rôle serveur (MFA recommandé) ; toute action à fort impact journalisée ; accès support aux documents uniquement temporaire, motivé et journalisé.

**M15 Notifications** — préférences marketing séparées ; désabonnement des communications non essentielles.

## 9. Indicateurs de succès (à confirmer)

- % de dossiers ayant atteint une complétude « moyenne » ou plus.
- % de dossiers avec checklist démarrée / terminée.
- Rapports partagés par dossier.
- Conversion gratuit → premium ; rétention pro mensuelle.
- Taux d'analyses IA en erreur / coût IA par analyse.

## 10. Points ouverts (décision avant production)

Voir cahier §12.1 : marque/domaine, tarifs, licences données techniques, fournisseur de prix, formats documents, durées de conservation, paiement mobile, contrats pro.
