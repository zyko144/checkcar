# ADR-0005 — Import d'annonces par adaptateurs, sans scraping

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Les sites d'annonces protègent leurs contenus par leurs CGU et des mesures techniques. Le cahier interdit le scraping universel.

**Décision.** Interface `ListingSource` et table `listing_adapters` : `manual-entry` (toujours), `url-reference` (URL conservée, pas d'extraction), `user-supplied-data` (texte/captures fournis par l'utilisateur), `authorized-provider` (API/flux contractuel, désactivé tant qu'aucun accord n'existe). Chaque adaptateur a un statut, des domaines, des règles de collecte, une date de vérification et un test.

**Alternatives.** Scraper générique (refusé : risque juridique et fragilité).

**Conséquences.** Au lancement, l'import d'URL se limite à la référence + saisie assistée. Toute valeur pré-remplie porte la provenance `external_source` avec l'adaptateur et la date.
