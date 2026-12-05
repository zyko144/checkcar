# ADR-0006 — IA derrière un adaptateur, sortie structurée validée

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Risque d'hallucination, besoin de traçabilité, fournisseur remplaçable, clé jamais côté client.

**Décision.** Interface `LLMProvider.generateStructured(input, zodSchema)`. Implémentations : `mock` (déterministe, marquée `is_mock`) et `openai` (sortie JSON structurée). Prompts versionnés dans `packages/domain/prompts`. Validation Zod stricte côté serveur, vérification que chaque `source_ref` correspond à une source fournie, enregistrement fournisseur/modèle/version/tokens/coût. Contenu utilisateur injecté comme donnée non fiable, délimité.

**Alternatives.** Appel direct sans schéma (refusé) ; SDK multi-fournisseurs tiers (dépendance de plus, à reconsidérer si besoin).

**Conséquences.** Une sortie invalide = analyse en échec, jamais affichée partiellement. Le modèle exact est configurable par variable d'environnement.
