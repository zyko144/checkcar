# ADR-0011 — Analyse : calcul synchrone côté serveur, rapports écrits uniquement par le serveur

- Statut : accepté (phase 6)
- Date : 2026-12-05

## Contexte

L'analyse d'un dossier doit être fiable, traçable et non falsifiable par le client. Le cahier prévoit des jobs (pgmq, ADR-0004) ; l'analyse actuelle dure quelques secondes (règles + appel IA facultatif ≤ 15 s).

## Décision

1. **Moteur déterministe** dans `packages/domain/analysis.ts` : identification, complétude, cohérence (année/mise en circulation, km/an, version, carburant/boîte), points de vigilance **uniquement** issus de fiches publiées avec source qualifiée, questions, checklist, prix toujours « indisponible », limites. Inconnu ≠ positif.
2. **IA facultative et bornée** : elle ne peut produire qu'un résumé et au plus 3 points « à vérifier », chacun relié à un champ renseigné du dossier ; tout le reste est ignoré. Ces éléments sont marqués « Déduction IA ». Échec IA ⇒ rapport par règles + limite affichée.
3. **Synchrone** dans `POST /api/v1/cases/:id/analyze` (Next.js, `maxDuration` 30 s). Passage à pgmq quand une étape dépassera ~20 s (documents, OCR).
4. **Écriture réservée au serveur** : `analysis_runs` est en lecture seule pour les utilisateurs (RLS = lecture du dossier) ; `start_analysis` / `complete_analysis` ne sont exécutables que par `service_role`. Le serveur vérifie les droits d'écriture de l'appelant, une seule analyse en cours par dossier (abandon après 2 min), quota quotidien (`ANALYSIS_DAILY_LIMIT`, défaut 10).
5. Sans `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`), la route répond `503 analysis_not_configured` : jamais de faux rapport.

## Conséquences

- Clé secrète Supabase nécessaire en production (Secret Vercel, serveur uniquement).
- Chaque rapport conserve version du moteur, fournisseur/modèle/prompt éventuels et empreinte des entrées.
