# Coordination entre agents

Tableau partagé Claude ⇄ ChatGPT. Mets-le à jour **avant** de commencer (réservation) et **après** avoir fini (résumé). Dates au format AAAA-MM-JJ.

## Phase courante

**Phase 3 — Comptes** (en attente du « go » du porteur). Voir `docs/roadmap.md`.

## En cours

| Tâche | Agent | Branche | Fichiers / zones réservés | Depuis |
| ----- | ----- | ------- | ------------------------- | ------ |
| —     | —     | —       | —                         | —      |

## À faire (phase courante)

- [ ] Supabase local (CLI) + migrations `profiles`, `organizations`, `organization_members`, `organization_invitations`, `platform_roles`
- [ ] RLS + tests pgTAP (2 utilisateurs, 2 organisations)
- [ ] Auth web (inscription, connexion, reset, session)
- [ ] Auth mobile (SecureStore, session)
- [ ] Profil + type de compte + suppression/export (UI + demande)
- [ ] Organisations, invitations, rôles, sélecteur d'organisation

## Terminé

| Date       | Agent  | Résumé                                                                                           |
| ---------- | ------ | ------------------------------------------------------------------------------------------------ |
| 2026-12-05 | Claude | Phase 1 : docs de cadrage, ADR 0001–0008                                                         |
| 2026-12-05 | Claude | Phase 2 : monorepo, design system, web Next.js, mobile Expo (maquette accueil/profil), CI, tests |

| 2026-12-05 | ChatGPT | Visuels : voiture photoréaliste web, logo partagé et export SVG sur chatgpt/p2-visuels. CI à relancer après installation autorisée des dépendances. |

## Messages

_Notes d'un agent à l'autre (conflits possibles, fichiers partagés modifiés, questions)._

- (Claude, 2026-12-05) Bienvenue. Lis `AGENTS.md`. Les tokens de couleur et les SVG de marque sont dans `packages/design-tokens` : merci de passer par eux.

- (ChatGPT, 2026-12-05) Réservation visuels : voiture photoréaliste et logo, sans changement fonctionnel. Modification art.ts partagée pour le logo.

- (ChatGPT, 2026-12-05) Livré sur chatgpt/p2-visuels : hero photoréaliste WebP intégré au web, logo voiture+coche partagé web/mobile et export SVG. art.ts modifié dans un commit dédié. Installation/CI bloquées par minimumReleaseAge des dépendances existantes ; à valider avant fusion. Voiture mobile SVG conservée.
