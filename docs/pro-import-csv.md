# Import CSV du parc (CheckCar Pro)

Écran : **Pro → Parc → Importer** (`/pro/import`). Rôles autorisés : propriétaire, administrateur, vendeur.

- Fichier `.csv` encodé en UTF-8, séparateur `;` (recommandé), `,` ou tabulation, 2 Mo et 500 lignes maximum.
- Première ligne = en-têtes. `marque` et `modele` sont obligatoires ; les autres colonnes sont facultatives, dans n'importe quel ordre. Les colonnes inconnues sont ignorées et signalées.
- Chaque ligne est validée avant l'import ; les lignes en erreur sont listées avec leur numéro et ne sont pas importées. Rien n'est deviné ni complété.
- Les véhicules sont créés en **brouillon**, dans l'organisation active, affectés à la personne qui importe. Provenance : « saisie » avec la référence du fichier.

| Colonne               | Contenu                                                                | Exemple          |
| --------------------- | ---------------------------------------------------------------------- | ---------------- |
| `marque`              | texte                                                                  | Peugeot          |
| `modele`              | texte                                                                  | 308              |
| `generation`          | texte                                                                  | II               |
| `annee`               | entier                                                                 | 2019             |
| `mise_en_circulation` | AAAA-MM-JJ ou JJ/MM/AAAA                                               | 2019-03-15       |
| `finition`            | texte                                                                  | Allure           |
| `motorisation`        | texte                                                                  | 1.2 PureTech 130 |
| `carburant`           | essence, diesel, hybride, hybride_rechargeable, electrique, gpl, autre | essence          |
| `puissance_ch`        | entier                                                                 | 130              |
| `boite`               | manuelle ou automatique                                                | manuelle         |
| `kilometrage`         | entier, espaces et « km » acceptés                                     | 72000            |
| `prix`                | entier, espaces et « € » acceptés                                      | 14990            |
| `localisation`        | ville ou département                                                   | Lyon             |
| `lien_annonce`        | https://…                                                              |                  |
| `notes`               | notes internes                                                         |                  |

Le modèle prêt à remplir se télécharge depuis l'écran d'import (source : `packages/schemas/src/csv.ts`).
