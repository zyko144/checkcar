# ADR-0010 — Import d'annonce assisté par l'utilisateur (pas de scraping)

**Statut :** accepté · **Date :** 2026-12-05 · **Agent :** Claude

**Contexte.** Le porteur souhaite qu'un lien Leboncoin / La Centrale remplisse automatiquement le dossier (infos et photos). La jurisprudence française protège ces bases d'annonces contre l'extraction non autorisée (droit sui generis du producteur de bases de données : Cass. 1re civ. 5 oct. 2022 _LBC c/ Entreparticuliers_ ; _La Centrale c/ ADS4ALL_). Les photos appartiennent en outre aux vendeurs. Le cahier (§2.3) interdit le scraping.

**Décision.** L'utilisateur fournit lui-même les données, en un minimum de gestes :

1. **Un seul champ** accepte un lien, le texte de l'annonce, ou le texte partagé par une app (`smartPaste`). Le lien est conservé comme référence (`url-reference`), sans requête vers le site.
2. **Partage** : PWA installable avec `share_target` (Android : « Partager → CheckCar » ouvre `/analyze?title&text&url`). Mobile natif : le lien présent dans le presse-papiers est repris à l'ouverture de l'écran ; paramètres `?url=&text=` acceptés (deep link). Une extension de partage native iOS/Android nécessitera un _development build_ EAS (phase 12).
3. **Captures d'écran** : 1 à 4 captures, ré-encodées côté client (EXIF supprimé), envoyées à `POST /api/v1/listing-extract`, lues par un modèle de vision **côté serveur** (`server/vision.ts`, prompt versionné `listing-extract@1`, sortie JSON stricte puis `cleanExtraction` : un champ invalide est ignoré). Sans `OPENAI_API_KEY`, la route répond `503 ai_not_configured` : la fonctionnalité est désactivée, jamais simulée.
4. Les valeurs lues sur une capture ont la provenance `document` (`capture-annonce`) ; l'utilisateur les vérifie avant création. Les captures sont jointes au dossier comme photos privées (`kind = document`).
5. Partenariats officiels (licence de données) : possibles via un adaptateur `authorized-provider`, à activer seulement après accord.

**Alternatives.** Scraping serveur ou via un service tiers (refusé : risque juridique, blocages, contraire au cahier). OCR local (tesseract) : écarté pour l'instant (dépendance lourde, double implémentation web/mobile).

**Conséquences.** Les images ne sont ni stockées ni journalisées par la route de lecture ; seule la sortie validée est renvoyée. Limite de débit en mémoire (20 lectures/heure/utilisateur et par instance) en attendant les quotas persistants (phase 6). Coût IA par lecture à suivre (phase 11).

**Mise à jour (2026-12-05).** Adaptateur multi-fournisseurs compatible « chat completions » : Gemini (gratuit, recommandé), Groq (gratuit, repli), OpenAI (payant). Ordre d'essai configurable (`AI_PROVIDER`), repli automatique en cas d'échec ou de quota. Les niveaux gratuits peuvent réutiliser les données pour l'entraînement : réservés au développement ; passage au payant avant ouverture publique.
