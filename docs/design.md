# CheckCar — Direction artistique

Référence visuelle : maquette mobile fournie par le porteur (accueil, résultats, fiche véhicule, checklist, comparateur, rapports, profil).

## Appliqué en phase 2

- Fond noir bleuté, cartes `#121B28`, bordures `#263244`, bleu électrique `#2F80FF` pour accents, focus et onglet actif.
- Accueil mobile : logo (silhouette + wordmark), cloche, titre XXL avec segment bleu, visuel de voiture phares LED, barre de recherche arrondie, 4 tuiles (Analyser une annonce, Checklist de visite, Comparer des véhicules, Nos conseils), bannière Premium dorée, onglets Accueil / Mes voitures / Favoris / Profil.
- Profil mobile : avatar, bannière abonnement, liste de menus avec chevrons.
- Fondation phase 2 — logo et voiture : **SVG générés** (`packages/design-tokens/src/art.ts`), partagés web/mobile. Aucune marque automobile réelle n'est représentée.
- Icônes : Material Community Icons / Ionicons (mobile), Lucide (web).
- Boutons primaires sur `#1F6FEB` (texte blanc, contraste 4,6:1) : le `#2F80FF` avec texte blanc n'atteint que 3,7:1.

## Écarts assumés avec la maquette (règles du cahier)

| Élément de la maquette                                     | Choix CheckCar                                                                                | Raison                                                                   |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| « Achetez votre voiture en toute confiance »               | « …en connaissance de cause »                                                                 | Éviter une promesse de garantie (cahier §1.3)                            |
| Note « 8.7/10 » et « Excellent état général »              | Indicateurs séparés : complétude, cohérence, entretien documenté, points à vérifier (phase 6) | Pas de note globale d'état mécanique (cahier §2.5, §3.5)                 |
| Badges « Très bon rapport » / « Bon rapport qualité/prix » | Fourchette indicative seulement avec source de prix licenciée                                 | Pas de prix/jugement sans données (cahier §7.2)                          |
| Écran « Résultats (248) » de recherche d'annonces          | Liste des dossiers de l'utilisateur ; pas de moteur de recherche d'annonces                   | Pas de scraping (ADR-0005) ; possible plus tard via fournisseur autorisé |
| Photos de vraies voitures (marques visibles)               | Photos ajoutées par l'utilisateur dans ses dossiers ; illustration générique sinon            | Droits sur les images et marques                                         |

Les écrans fiche véhicule, checklist, comparateur et rapports reprendront la mise en page de la maquette lors de leurs phases (4, 6, 7, 8).

## Visuels accueil — ChatGPT, 2026-12-05

- Web : `CarArt` affiche désormais `/brand/checkcar-hero.webp`, image photoréaliste générée par IA (1536 × 1024, environ 118 Kio), avec `next/image`, chargement prioritaire et masque radial pour fondre les bords dans le fond. Visuel décoratif, aucune donnée véhicule réelle.
- Logo : silhouette automobile et coche en vectoriel, chemins partagés dans `logoArt` pour web/mobile. Export autonome `apps/web/public/brand/checkcar-logo.svg` ; le wordmark reste du texte accessible dans le composant web.
- La voiture SVG générique reste disponible pour le mobile. Le visuel généré ne doit pas servir de photo d'annonce ou de preuve d'état mécanique.
- Validation locale : formatage des fichiers modifiés effectué. Installation réussie via Corepack et pnpm 10.28.0 (version du projet). Formatage, lint, typecheck, tests et build réussis après synchronisation avec main (phase 3).

## Intégration du véhicule et appels de phare

Le composant web utilise `checkcar-car-cutout.webp` : détourage IA à fond réellement transparent, sans le sol ni le fond studio. L'original est conservé. L'image et les optiques SVG utilisent le même repère 1536 × 1024, sans object-fit cover ni masque qui modifierait l'alignement. Les lentilles, traits LED et halos émettent deux appels synchronisés par cycle de 7 secondes ; la préférence `prefers-reduced-motion` désactive entièrement l'animation. L'image et l'effet sont décoratifs et ignorés des lecteurs d'écran. Vérification visuelle sur Chrome à 1280 et 390 px, préférence de mouvement réduit testée, format/lint/types/tests/build réussis.

## Perspective interactive

Choix du porteur : conserver la photo et proposer une perspective limitée, sans prétendre montrer des angles absents de l’image. `car-art.tsx` est un composant client isolé : Pointer Events et capture du pointeur, valeurs transitoires en refs, transformation du groupe image + optiques. Le glissement horizontal laisse disponibles le défilement vertical et le zoom tactile. Contrôle accessible au clavier (flèches, Home/Escape/Entrée pour recentrer), double-tap testé sur Chrome tactile ; transitions supprimées en reduced-motion. Vérification souris/tactile réelle par Playwright/CDP, rendu inspecté à 1280 et 390 px, CI complète réussie.

Ajustement final du porteur : cycle des appels de phare réduit de 7 à 3,5 secondes ; texte sous le véhicule masqué visuellement, instructions accessibles conservées.

## Effets et ergonomie (2026-12-05)

- **Texte d'import** (photos, documents, captures, CSV) : zone centrée, titre blanc traversé par un reflet bleu fluide toutes les 2 s (`.text-shimmer` web, `ShimmerText` mobile).
- **Bouton « dark »** : fond noir, reflet bleu foncé qui le traverse (`variant="dark"`, `.btn-sheen` web, `Sheen` mobile). À réserver aux actions secondaires importantes (rapport PDF, comparer, visite, créer un lien, importer).
- Cartes cliquables : léger relief au survol (`.lift`). Pages : apparition douce, espacements plus généreux.
- Fiche véhicule découpée en sections (Analyse, Informations, Visite, Documents, Partage) avec un menu collant.
- Menus déroulants : composant `Dropdown` aux couleurs de l'app (plus de liste système), clavier et lecteurs d'écran pris en charge ; `Select` l'utilise.
- Toutes les animations sont coupées si « réduire les animations » est activé.

## Identité web Veyro — 2026-12-06

- Symbole sélectionné par le porteur : V avec route centrale, bleu moyen plus clair uniforme, léger volume en verre satiné et reflets discrets, sans facettes. Source générée dans `apps/web/public/brand/veyro-blue-glass.png`, transparence réelle. Le composant `Logo` l'utilise dans tous les en-têtes et menus web, y compris le mode compact.
- Affichage du symbole seul : aucun nom à côté, conformément à la demande. Le libellé accessible « Veyro » est conservé pour les lecteurs d'écran.
- Icônes navigateur, Apple et PWA régénérées depuis le même symbole. Badge bêta affiché à partir de `sm` dans l'en-tête public pour conserver les actions à 390 px.
- Identité mobile native historique conservée ; ce changement concerne le site web.
- Validation : Chrome à 1280 et 390 px, symbole seul et image décodée, en-tête sans débordement ; format, lint, types, tests et build validés (19 tâches CI).

## Bleu de référence et halo — web/mobile

Le porteur a fourni un échantillon de bleu profond (#000988). Le logo final est `apps/web/public/brand/veyro-deep-blue.png`, copié dans `apps/mobile/assets/veyro-logo.png`. Verre très léger, reflets discrets, aucun wordmark visible. Les icônes web, Apple, PWA et Expo reprennent le symbole.

Un arc néon fin entoure le logo : un tour en 8 secondes, opacité 0,45, sans pulsation. Web : SVG décoratif + CSS, `prefers-reduced-motion` stoppe la rotation. Mobile : Animated avec native driver et `isInteraction: false`, préférence AccessibilityInfo et nettoyage au démontage. Le nom accessible reste Veyro.

Validation : 19 tâches CI réussies, Chrome à 1280 et 390 px (image, rotation, réduction des mouvements), export Android Expo réussi avec l'asset embarqué. Pas de validation sur appareil physique ni de publication d'une nouvelle application native ; une nouvelle compilation native est nécessaire pour les icônes de lancement.
