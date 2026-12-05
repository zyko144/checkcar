# ADR-0001 — Monorepo pnpm + Turborepo

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Web (Next.js) et mobile (Expo) partagent types, schémas de validation, règles métier et tokens de design.

**Décision.** Monorepo pnpm workspaces + Turborepo (cache et orchestration des tâches `lint`/`typecheck`/`test`/`build`).

**Alternatives.** Nx (plus puissant, plus lourd) ; repos séparés (duplication des types) ; workspaces sans Turbo (pas de cache, CI plus lente).

**Conséquences.** Expo nécessite une config Metro compatible monorepo (node-linker et résolution des packages à régler en phase 2). Packages internes consommés en source TS (pas de build intermédiaire) quand c'est possible.
