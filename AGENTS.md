# AGENTS.md — règles communes à tous les agents IA (Claude, ChatGPT/Codex, autres)

Ce projet est développé par **plusieurs agents IA en parallèle**. Ce fichier est la source de vérité pour tous. Lis-le en entier avant toute modification.

## 1. Avant de commencer

1. `git pull` (ou récupère la dernière version) — ne travaille jamais sur une copie périmée.
2. Lis `docs/COORDINATION.md` : tâches en cours, qui fait quoi, derniers changements.
3. Lis les docs de la phase concernée dans `docs/` et le cahier `docs/source/cahier-des-charges.md` (§11 : prompts de phase, Prompt 0 = règles absolues).
4. **Réserve ta tâche** dans `docs/COORDINATION.md` (section « En cours ») et pousse ce changement **avant** de coder.

## 2. Pendant

- Une branche par tâche : `<agent>/<phase>-<sujet>` (ex. `claude/p3-auth`, `chatgpt/p3-profile-ui`). Pas de commit direct sur `main`.
- Ne modifie pas des fichiers réservés par l'autre agent dans `COORDINATION.md`. Si c'est indispensable, note-le dans la section « Messages ».
- Petits commits, format Conventional Commits : `feat(web): …`, `fix(mobile): …`, `docs: …`, `chore: …`. Signe en fin de message : `Agent: Claude` ou `Agent: ChatGPT`.
- Les migrations SQL (`supabase/migrations/`) sont **append-only** et horodatées : ne jamais modifier une migration déjà fusionnée ; crée-en une nouvelle.
- Fichiers partagés sensibles (risque de conflit) : `package.json`, `pnpm-lock.yaml`, `packages/domain`, `packages/schemas`, `packages/design-tokens`. Modifie-les dans des commits séparés et préviens dans « Messages ».
- Ne régénère pas `pnpm-lock.yaml` à la main : `pnpm install` uniquement.

## 3. Avant de fusionner (obligatoire)

```bash
pnpm install
pnpm format && pnpm run ci   # lint + typecheck + test + build — tout doit être vert
```

Puis mets à jour `docs/COORDINATION.md` (déplace ta tâche dans « Terminé », résume en 1–3 lignes) et la doc concernée.

## 4. Règles produit non négociables (extrait du Prompt 0)

- Aucune donnée inventée : fiabilité, rappels, prix, historique, faits administratifs.
- Pas de scraping de sites d'annonces ; pas d'accès prétendu à HistoVec/SIV.
- L'IA ne certifie jamais l'état mécanique ; pas de note globale « 8.7/10 ».
- Provenance affichée pour chaque donnée importante (saisie / document / source externe / déduction IA / inconnu). Inconnu ≠ positif.
- Aucun secret dans le code client ni dans Git ; `.env.example` sans valeurs.
- RLS sur toute table exposée, testée avec 2 utilisateurs et 2 organisations.
- Intégration externe non configurée ⇒ adaptateur + mode **mock** clairement signalé, jamais une fausse intégration.
- États loading / empty / error / success / forbidden sur chaque écran.
- Données de démo marquées `is_demo`, jamais en production.

## 5. Conventions techniques

- Monorepo pnpm + Turborepo. Node ≥ 22. TypeScript strict partout.
- Web : `apps/web` Next.js App Router, Tailwind v4, composants dans `components/ui`. Couleurs **uniquement** via les tokens (`bg-surface`, `text-muted`, `bg-action`…), jamais de hex en dur.
- Mobile : `apps/mobile` Expo Router, composants dans `src/ui.tsx`, couleurs via `@checkcar/design-tokens`.
- Code partagé (types, enums, règles, schémas Zod) : dans `packages/*`, jamais dupliqué entre web et mobile.
- Textes UI en français. Code et noms techniques en anglais.
- Direction artistique : `docs/design.md` (maquette de référence + écarts assumés).

## 6. Structure

Voir `README.md` § Structure et `docs/architecture.md`. Décisions structurantes : `docs/decisions/` (ajoute un ADR numéroté pour toute nouvelle décision structurante).
