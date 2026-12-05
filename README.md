# CheckCar

Assistant d'achat et d'inspection de véhicules d'occasion (France) — web, iOS, Android.

> CheckCar aide à comprendre une annonce, préparer une visite et décider. Ce n'est ni un expert certifié, ni un accès aux fichiers administratifs, ni une garantie d'absence de défaut.

## État

**Phase 1 — Cadrage** terminée (en attente de validation). Aucun code applicatif pour l'instant.

## Documentation

| Doc | Contenu |
|---|---|
| [docs/product-requirements.md](docs/product-requirements.md) | Objectifs, personas, périmètre, modules, critères d'acceptation, dépendances externes |
| [docs/user-flows.md](docs/user-flows.md) | Parcours particulier, visite, comparateur, partage, pro, admin, import |
| [docs/architecture.md](docs/architecture.md) | Composants, flux, adaptateurs, environnements, CI |
| [docs/data-model.md](docs/data-model.md) | Tables, contraintes, index, règles RLS multi-tenant |
| [docs/security-and-privacy.md](docs/security-and-privacy.md) | Menaces, permissions, stockage, RGPD, logs |
| [docs/roadmap.md](docs/roadmap.md) | Phases 1–12 et critères de passage |
| [docs/risks.md](docs/risks.md) | Matrice des risques |
| [docs/decisions/](docs/decisions/) | ADRs |
| [docs/source/cahier-des-charges.md](docs/source/cahier-des-charges.md) | Cahier des charges d'origine |

## Stack cible

pnpm + Turborepo · Next.js (App Router) · Expo / React Native · Supabase (Postgres, Auth, Storage, RLS, Queues) · OpenAI (serveur) · Stripe (web) — chaque fournisseur derrière un adaptateur avec mode mock.
