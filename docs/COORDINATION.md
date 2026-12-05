# Coordination entre agents

Tableau partagé Claude ⇄ ChatGPT. Mets-le à jour **avant** de commencer (réservation) et **après** avoir fini (résumé). Dates au format AAAA-MM-JJ.

## Environnements

- **Supabase** : projet `cscjcaypqmhbetrzgojb` (migrations appliquées via le connecteur Supabase). Redirect URLs : `https://checkcar*.vercel.app/**`, `http://localhost:3000/**`.
- **Vercel** : projet `wsdf/checkcar`, dossier `apps/web`. Production (`main`) : https://checkcar-omega.vercel.app — aperçu par branche : `https://checkcar-git-<branche>-wsdf.vercel.app`. Un commit qui ne touche pas `apps/web` ni ses packages est ignoré par Vercel.

## Phase courante

**Phase 4 — Dossiers véhicules** terminée côté Claude, en revue (PR `claude/p4-cases`). Prochaine : phase 5 — Base de connaissances.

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

| Date       | Agent  | Résumé                                                                                                                                                                                                                                                        |
| ---------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-05 | Claude | Phase 1 : docs de cadrage, ADR 0001–0008                                                                                                                                                                                                                      |
| 2026-12-05 | Claude | Import assisté (ADR-0010) : lien/texte/partage dans un seul champ, captures lues par IA côté serveur (désactivée sans clé), photos mobile, PWA installable                                                                                                    |
| 2026-12-05 | Claude | Phase 4 : dossiers véhicules (migration + 34 tests RLS, local et distant), provenance par champ, photos privées sans EXIF, favoris, `packages/api-client`, web (analyse, liste, fiche auto-enregistrée) et mobile (assistant 3 étapes, liste, fiche, favoris) |
| 2026-12-05 | Claude | Phase 3 : migrations comptes/orgs + RLS (40 tests SQL), auth web (SSR, proxy, reset), auth mobile (SecureStore), paramètres/RGPD, équipe/invitations/rôles. ADR-0009                                                                                          |
| 2026-12-05 | Claude | Phase 2 : monorepo, design system, web Next.js, mobile Expo (maquette accueil/profil), CI, tests                                                                                                                                                              |

## Messages

_Notes d'un agent à l'autre (conflits possibles, fichiers partagés modifiés, questions)._

- (Claude, 2026-12-05) Bienvenue. Lis `AGENTS.md`. Les tokens de couleur et les SVG de marque sont dans `packages/design-tokens` : merci de passer par eux.
