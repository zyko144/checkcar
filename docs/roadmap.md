# CheckCar — Roadmap et critères de passage

Règle : **une phase à la fois**. À chaque fin de phase : migrations, tests, docs, démo, limites, puis validation explicite avant la suivante.

| Phase                           | Contenu                                                                                                                                          | Dépendances externes                | Critère de passage                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------- |
| **1 — Cadrage**                 | Docs `/docs`, ADRs, matrice des risques                                                                                                          | —                                   | Docs cohérents, arbitrages consignés, validés par le porteur                                |
| **2 — Fondation** ✅               | Monorepo pnpm/Turbo, web Next.js, mobile Expo, packages partagés, design system dark premium, pages squelettes, CI, `.env.example`               | —                                   | web + mobile démarrent ; lint/typecheck/build OK en CI                                      |
| **3 — Comptes**                 | Supabase Auth, profils, type de compte, organisations, invitations, rôles, suppression/export (UI + demande)                                     | Supabase (local CLI suffit)         | Auth web+mobile testée ; tests RLS A/B/X/Y verts                                            |
| **4 — Dossiers**                | CRUD dossier, wizard, provenance par champ, adaptateurs `manual-entry`/`url-reference`/`user-supplied-data`, photos privées, favoris, complétude | Supabase Storage                    | Créer/modifier/sauvegarder/rouvrir sur web et mobile ; tests droits + upload                |
| **5 — Connaissances**           | Fiches, scopes, sources, workflow draft→review→published, back-office éditorial, recherche, revalidation, seed DEMO                              | —                                   | Fiche sourcée créée, relue, publiée ; utilisateur ne voit que le publié                     |
| **6 — Analyse IA**              | `LLMProvider` (mock + OpenAI), file pgmq + worker, prompt versionné, schéma strict, vérif sources, UI progression/résultat, quotas               | OpenAI (sinon mock)                 | 8 cas limites testés ; aucun fait non sourcé affiché comme certain                          |
| **7 — Documents, visites, PDF** | Upload docs, extraction optionnelle, checklist mobile offline, synchro, PDF                                                                      | (OpenAI pour extraction)            | Visite complète sur mobile ; PDF généré et partagé de façon sécurisée                       |
| **8 — Comparateur & partage**   | Statuts de suivi, comparateur 2–4, critères, liens de partage                                                                                    | —                                   | Comparaison cohérente ; destinataire ne voit que les sections choisies                      |
| **9 — Espace Pro**              | Parc, import CSV, affectation, stats, nav pro                                                                                                    | —                                   | Isolation stricte entre 2 orgs ; permissions par rôle et révocation testées                 |
| **10 — Facturation**            | Plans/features en DB, entitlements, Stripe checkout/portal/webhooks, `BillingProvider` mobile documenté                                          | Stripe (sinon mock)                 | Droits pilotés uniquement par événements vérifiés ; 7 cas testés                            |
| **11 — Admin & exploitation**   | Back-office, support, grants, signalements, RGPD, notifications, e-mails, observabilité, suivi coûts IA                                          | E-mail, Sentry (sinon mock/console) | Contenu et support gérables sans contourner la confidentialité ; actions sensibles auditées |
| **12 — QA & lancement**         | Audit sécurité/fonctionnel/qualité, `release-readiness.md`                                                                                       | Comptes stores, domaine             | Aucun FAIL critique, aucune fuite inter-tenant, aucune intégration fictive en prod          |

## Détail phase 2 (prochaine)

1. `pnpm-workspace.yaml`, `turbo.json`, scripts racine (`dev`, `lint`, `typecheck`, `test`, `build`).
2. `packages/config` (tsconfig base strict, ESLint flat config, Prettier).
3. `packages/design-tokens` → export TS + CSS variables.
4. `packages/domain` (enums provenance/statuts/rôles), `packages/schemas` (Zod de base).
5. `apps/web` : Next.js App Router, layout dark, composants UI (Button, Input, Select, Card, Badge, Table, Modal, Toast, Skeleton, EmptyState), pages landing / login / signup / dashboard squelette / pro squelette / 404.
6. `apps/mobile` : Expo Router, thème, onboarding, login, dashboard squelette, tabs.
7. `.env.example`, README démarrage, CI GitHub Actions.

## Risques planning

- Les phases 3 et 9 concentrent le risque sécurité (RLS) : prévoir du temps de tests.
- La phase 6 dépend de contenus publiés en phase 5 : sans fiches réelles, les points de vigilance seront vides (comportement attendu, pas un bug).
- Sources de prix et adaptateurs autorisés dépendent de négociations externes — hors chemin critique.
