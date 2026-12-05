# ADR-0012 — Documents, visites et rapport PDF

- Statut : accepté (phase 7)
- Date : 2026-12-05

## Décision

1. **Documents** : bucket privé `case-documents` (PDF, JPG, PNG, 10 Mo max, limites appliquées par le bucket, la table et le client). Métadonnées dans `vehicle_documents` ; le client ne peut écrire ni le statut de traitement ni l'extraction. Aucun statut « vérifié officiellement » n'existe. Les images sont ré-encodées côté client (EXIF supprimé) ; les PDF sont envoyés tels quels.
2. **Lecture automatique des documents** : reportée. Elle passera par le serveur (fournisseur IA configuré), stockera une proposition dans `extraction` et n'alimentera le dossier (provenance `document`) qu'après confirmation champ par champ. Sans fournisseur : désactivée, jamais simulée.
3. **Visites** : `visits` + `visit_items`, écriture uniquement par RPC (`start_visit`, `set_visit_item`, `set_visit_completed`) qui datent et signent chaque observation. Une seule visite ouverte par dossier (reprise de session). Gabarit versionné dans `packages/domain` (`visit@1`) enrichi des contrôles des fiches publiées (`source_ref`). Photos de visite dans le bucket privé des photos du dossier.
4. **Rapport PDF** : généré à la volée (`GET /api/v1/cases/:id/report`, `pdf-lib`, polices standard) avec les droits de l'appelant (RLS), `Cache-Control: private, no-store`, jamais stocké. Partage sécurisé = feuille de partage du téléphone (fichier téléchargé avec l'en-tête `Authorization`, jamais de jeton dans l'URL). Les liens de partage publics arrivent en phase 8.
