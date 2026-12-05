# Publication sur les stores — CheckCar

Config prête : `apps/mobile/app.json` (identifiants `fr.checkcar.app`, numéros de build, chiffrement standard déclaré, micro bloqué sur Android) et `apps/mobile/eas.json` (profils development / preview / production).

## Étapes (à faire avec ton compte)

1. `npm i -g eas-cli` puis, dans `apps/mobile` : `eas login` et `eas init` (ajoute l'identifiant du projet dans `app.json`).
2. Variables EAS de l'environnement production : `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL` (`eas env:create`). Clés publiques uniquement.
3. Test interne : `eas build --profile preview --platform android` (APK installable) et `--platform ios` (TestFlight après inscription des appareils).
4. Production : `eas build --profile production --platform all` puis `eas submit --platform all`.
5. Vérifier que l'identifiant `fr.checkcar.app` correspond au domaine que tu détiens (ou le changer avant la première publication : il est définitif).

## Fiche (texte commun)

- **Nom** : CheckCar — achat auto d'occasion _(30 caractères max sur l'App Store)_
- **Sous-titre (iOS)** : Dossier, analyse et visite guidée
- **Description courte (Android, 80 car.)** : Organisez l'achat de votre voiture d'occasion : dossier, analyse, visite, rapport.
- **Description** :

  CheckCar vous aide à préparer l'achat d'une voiture d'occasion, sans rien laisser au hasard.

  • Un dossier par véhicule : annonce, prix, kilométrage, photos et documents au même endroit.
  • Import simple : collez le lien ou le texte de l'annonce, ou ajoutez des captures d'écran.
  • Analyse prudente : cohérence des informations, points à vérifier, questions à poser au vendeur. Ce qui est inconnu reste affiché comme inconnu.
  • Visite guidée : une checklist étape par étape, avec photos et notes, utilisable sur place.
  • Plan de négociation : des arguments fondés sur ce que vous avez constaté.
  • Rapport PDF et lien de partage sécurisé, révocable à tout moment.
  • Comparateur pour choisir entre plusieurs véhicules.

  CheckCar est une aide à la décision : il ne certifie pas l'état mécanique d'un véhicule et ne remplace pas l'avis d'un professionnel. Il ne consulte ni le SIV ni HistoVec.

- **Mots-clés (iOS, 100 car.)** : voiture,occasion,achat,auto,controle,technique,visite,checklist,negociation,rapport
- **Catégorie** : Utilitaires (secondaire : Productivité) · **Âge** : 4+ / Tout public (le service exige 18 ans : à indiquer dans les CGU, déjà fait)
- **URL d'assistance** : `https://checkcar-omega.vercel.app/support` · **Confidentialité** : `https://checkcar-omega.vercel.app/legal/confidentialite`
- **Captures** (à faire sur appareil) : accueil, import d'annonce, analyse, visite guidée, rapport. iPhone 6,9" et 6,5", Android téléphone ; iPad si `supportsTablet` reste à `true`.

## Note aux relecteurs (Apple / Google)

> Compte de démonstration : [À COMPLÉTER — créer un compte dédié, sans données réelles]. L'app ne vend rien dans l'application : les abonnements se gèrent uniquement sur le site web. La suppression du compte se demande dans Profil → Supprimer mon compte.

Apple (règle 3.1.1) : sur iOS, l'écran Premium n'affiche plus de lien vers le paiement web ; un abonnement pris sur le site s'applique simplement dans l'app. Android garde le lien.

## App Store — « App Privacy »

| Donnée                                             | Collectée                                    | Liée à l'identité | Suivi | Usage                            |
| -------------------------------------------------- | -------------------------------------------- | ----------------- | ----- | -------------------------------- |
| Adresse e-mail                                     | Oui                                          | Oui               | Non   | Fonctionnement de l'app (compte) |
| Nom affiché                                        | Oui                                          | Oui               | Non   | Fonctionnement de l'app          |
| Photos                                             | Oui (choisies par l'utilisateur)             | Oui               | Non   | Fonctionnement de l'app          |
| Documents (fichiers)                               | Oui                                          | Oui               | Non   | Fonctionnement de l'app          |
| Contenu utilisateur (notes, messages support)      | Oui                                          | Oui               | Non   | Fonctionnement de l'app, support |
| Historique d'achat (abonnement)                    | Oui (web)                                    | Oui               | Non   | Fonctionnement de l'app          |
| Données de diagnostic                              | Non (journaux serveur techniques uniquement) | —                 | —     | —                                |
| Localisation, contacts, identifiants publicitaires | Non                                          | —                 | —     | —                                |

Suivi (ATT) : **aucun**.

## Google Play — « Sécurité des données »

- Données collectées : e-mail, nom, photos, fichiers et documents, messages (support), historique d'achat.
- Partagées avec des tiers : **non** au sens Google (sous-traitants traitant pour notre compte : hébergement, IA, paiement).
- Chiffrement en transit : **oui** (HTTPS). Suppression possible : **oui** (dans l'app + `https://checkcar-omega.vercel.app/settings`).
- Collecte obligatoire : e-mail (compte). Facultative : photos, documents.

## Points de conformité vérifiés

- Suppression de compte accessible dans l'app : **oui** (Profil).
- Lien de confidentialité dans l'app : **oui** (Profil → Confidentialité et CGU).
- Permissions : photos et appareil photo avec texte d'usage ; micro bloqué ; pas de localisation.
- Pas de suivi publicitaire, pas de SDK tiers d'analyse.
