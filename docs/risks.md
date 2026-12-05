# CheckCar — Matrice des risques

Probabilité (P) et impact (I) : 1 faible → 3 élevé. Score = P × I.

| # | Risque | P | I | Score | Mitigation | Responsable / phase |
|---|---|:-:|:-:|:-:|---|---|
| R1 | **Scraping d'annonces** contraire aux CGU des sites (contentieux, blocage) | 2 | 3 | 6 | Aucun scraper ; adaptateurs avec statut/domaines/règles/date de vérif ; `url-reference` + saisie assistée par défaut ; contrats/API pour `authorized-provider` | Produit — P4, revue P12 |
| R2 | **Accès HistoVec / SIV** revendiqué ou implémenté sans habilitation | 1 | 3 | 3 | Uniquement documents partagés volontairement ; formulations UI relues ; règle IA explicite ; API ANTS hors périmètre | Produit/Juridique — P4, P7 |
| R3 | **Qualité des données de fiabilité** (fausses pannes, sources faibles, obsolescence) | 3 | 3 | 9 | Workflow éditorial avec relecteur ≠ auteur, source qualifiée obligatoire, date de vérification, alertes de revalidation, fiches IA en brouillon, « information insuffisante » | Éditorial — P5 |
| R4 | **Photos/documents personnels** (nom, adresse, VIN, plaque) exposés | 2 | 3 | 6 | Stockage privé, URL signées courtes, RLS Storage, EXIF strip, masquage en partage, pas de réutilisation pour entraînement, accès support temporaire | Tech — P4, P7, P8 |
| R5 | **Hallucinations IA** présentées comme faits | 3 | 3 | 9 | Schéma strict, vérif des `source_refs`, points de vigilance limités aux fiches fournies, prix `unavailable` par défaut, badges de provenance, tests de cas limites, mentions | Tech — P6 |
| R6 | **Paiement mobile** non conforme aux règles stores (rejet de l'app) | 2 | 2 | 4 | Pas d'achat in-app au lancement ; `BillingProvider` ; validation des règles App Store / Google Play avant activation | Produit — P10, P12 |
| R7 | **Isolation des organisations** défaillante | 2 | 3 | 6 | RLS + fonctions d'accès centralisées, aucun ID client suffisant, tests A/B/X/Y en CI, revue table par table en P12 | Tech — P3, P9, P12 |
| R8 | Coût IA incontrôlé | 2 | 2 | 4 | Quotas par plan, rate limit, plafond journalier, suivi `cost_eur` | Tech — P6, P11 |
| R9 | Responsabilité juridique (acheteur s'appuyant sur un rapport erroné) | 2 | 3 | 6 | Mentions claires, pas de note globale, CGU validées par juriste, recommandation d'inspection pro | Juridique — P12 |
| R10 | Marque « CheckCar » indisponible (marque, domaine, stores) | 2 | 2 | 4 | Vérification INPI/EUIPO/domaines/stores avant engagement ; nom configurable (`APP_NAME`) | Produit — avant P12 |
| R11 | Données de prix sans licence | 2 | 2 | 4 | `PriceSource` null par défaut ; aucune estimation affichée sans source licenciée et échantillon suffisant | Produit — P6 |
| R12 | Synchronisation offline perdant des observations | 2 | 2 | 4 | File locale persistante, ops idempotentes (`client_op_id`), indicateur d'état de synchro, tests | Tech — P7 |
