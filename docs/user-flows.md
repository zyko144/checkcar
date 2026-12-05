# CheckCar — Parcours utilisateurs

Notation : `[écran]`, **action**, → résultat. Chaque écran prévoit les états vide / chargement / erreur / refusé (cf. PRD §6).

## 1. Particulier — du lien au rapport

1. `[Landing]` **Analyser une voiture** (invité possible) ou **Créer un compte**.
   - Invité : dossier stocké localement (web : `localStorage`, mobile : stockage local) ; sauvegarde serveur proposée à la création du compte → migration du brouillon.
2. `[Analyser – étape 1]` **Coller une URL** ou **Saisie manuelle** ou **Importer photos/documents**.
3. URL collée → `POST /api/v1/listing-imports/resolve` :
   - domaine couvert par un adaptateur `authorized-provider` actif → champs pré-remplis, provenance `external_source` ;
   - sinon → adaptateur `url-reference` : URL enregistrée, message « Cette source n'est pas intégrée : recopiez les informations ci-dessous », formulaire assisté (+ captures possibles).
4. `[Analyser – étape 2 : confirmer]` marque, modèle, année, version/moteur (option « je ne sais pas » → « version à confirmer »), boîte, km, prix, type de vendeur. Chaque champ affiche son badge de provenance.
5. `[Analyser – étape 3 : compléter]` ajout CT, factures, HistoVec partagé par le vendeur, photos. Indicateur de complétude mis à jour.
6. **Générer l'analyse** → vérif quota → job asynchrone → `[Analyse en cours]` (progression, annulable) → `[Résultat]`.
7. `[Résultat]` sections séparées : résumé · faits fournis · éléments recoupés · incohérences · points de vigilance (fiches publiées, sources cliquables) · informations manquantes · questions au vendeur · limites. Bandeau de mentions.
8. Actions : **Sauvegarder / Favori**, **Préparer ma visite**, **Comparer**, **Télécharger le rapport**, **Partager**.

**Erreurs clés** : quota atteint → écran d'offre ; échec fournisseur IA → message + relance contrôlée ; JSON invalide → analyse marquée en erreur, jamais affichée partiellement comme valide.

## 2. Particulier — visite sur place (mobile)

1. `[Dossier]` **Préparer ma visite** → choix du modèle de checklist (générique + points issus des fiches applicables).
2. `[Visite]` étapes courtes (identité/docs, carrosserie, vitrages/éclairage, pneus, habitacle, démarrage à froid, compartiment moteur visuel, essai routier, documents, questions vendeur).
3. Par point : **OK / Anomalie / Non vérifiable**, note, photo. Sauvegarde locale immédiate, synchro dès que réseau.
4. Hors ligne → bandeau « Hors ligne — vos données sont enregistrées sur l'appareil ».
5. Fin → `[Synthèse visite]` : anomalies, points non vérifiés, recommandation d'inspection pro si anomalie ou doute important.
6. **Générer le PDF** (observations utilisateur distinguées des infos IA).

## 3. Particulier — comparer et décider

1. `[Mes véhicules]` filtre/tri, statut de suivi (à regarder, visite prévue, en négociation, acheté, abandonné).
2. Sélection 2–4 → `[Comparateur]` tableau responsive ; cellules inconnues explicites ; critères prioritaires sélectionnables.
3. Classement personnalisé optionnel : affichage des critères, pondérations et limites ; désactivé si données insuffisantes.

## 4. Partage d'un rapport

1. **Partager** → choix des sections, durée d'expiration.
2. Création d'un lien à token aléatoire ; notes privées, coordonnées, identité vendeur, plaque masquées par défaut.
3. Destinataire non connecté → `[Rapport partagé]` lecture seule, mentions visibles.
4. Propriétaire → **Révoquer** à tout moment ; lien expiré/révoqué → page « lien indisponible ».

## 5. Professionnel

1. Inscription → choix **Professionnel** → **Créer une organisation** (owner).
2. `[Équipe]` **Inviter** (e-mail + rôle) → e-mail avec token expirant → acceptation → membre actif.
3. `[Parc]` **Ajouter un véhicule** (formulaire) ou **Importer CSV** (modèle téléchargeable, aperçu, erreurs par ligne, confirmation).
4. Dossier véhicule pro = même module que particulier, `organization_id` renseigné, affectation à un vendeur.
5. **Partager au client** (cf. §4) ; demandes et notes internes non partagées.
6. `[Statistiques]` véhicules actifs, rapports produits, dossiers incomplets, activité équipe.
7. `[Facturation]` owner/admin uniquement.
8. Changement d'organisation via sélecteur si membre de plusieurs.

**Permissions** : voir `security-and-privacy.md` §3.

## 6. Éditeur / administrateur

### Éditorial (fiches de fiabilité)

1. `[Back-office > Connaissances]` **Nouvelle fiche** → portée (marque/modèle/génération/moteur/boîte/années), contenu, sources (URL, éditeur, date de publication, date de consultation).
2. **Demander une relecture** → statut `in_review`.
3. Relecteur (≠ auteur) → **Publier** (bloqué si aucune source qualifiée ou pas de date de vérification) ou **Renvoyer en brouillon**.
4. Alertes de revalidation pour les fiches dont la vérification dépasse le seuil configuré.
5. Brouillons générés par IA : badge « Généré par IA — non vérifié », jamais publiables sans relecture humaine.

### Administration

- Recherche utilisateurs/orgs, suspension/réactivation avec motif (audit).
- Changement de rôle plateforme par procédure contrôlée (jamais via payload client).
- Configuration des adaptateurs d'annonces (statut, domaines, règles, date de vérif, test).
- Plans et entitlements.
- Signalements, demandes RGPD (export/suppression).
- Supervision analyses IA (statuts, coûts, erreurs) — sans contenu documentaire.
- Accès support à un dossier : demande motivée, durée limitée, journalisée.

## 7. Import d'annonce / document — détail

```text
URL collée
  └─ normalisation + extraction du domaine
       ├─ adaptateur authorized-provider actif pour ce domaine ?
       │     ├─ oui → appel serveur → champs pré-remplis (source=external_source, source_ref=adapter+date)
       │     │        → l'utilisateur confirme / corrige (la correction passe source=user_input)
       │     └─ non → url-reference : URL enregistrée, formulaire assisté
       └─ échec / timeout → url-reference + message clair

Document uploadé
  └─ validation taille/MIME → stockage privé → suppression EXIF (images)
       → statut uploaded → [si extraction configurée] job d'extraction → statut extracted | failed
       → champs proposés (source=document) → confirmation utilisateur obligatoire avant usage
       → avertissement si illisible / incomplet
```

Données collées par l'utilisateur (texte d'annonce, captures) → adaptateur `user-supplied-data` : extraction IA optionnelle, résultats toujours soumis à confirmation, provenance `user_input` (texte collé) ou `document` (captures).
