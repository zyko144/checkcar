# CheckCar

Assistant d'achat et d'inspection de véhicules d'occasion (France) — web, iOS, Android.

> CheckCar aide à comprendre une annonce, préparer une visite et décider. Ce n'est ni un expert certifié, ni un accès aux fichiers administratifs, ni une garantie d'absence de défaut.

## État

| Phase                                                  | Statut      |
| ------------------------------------------------------ | ----------- |
| 1 — Cadrage                                            | ✅          |
| 2 — Fondation (monorepo, design system, squelettes)    | ✅          |
| 3 — Comptes (auth, profils, organisations, RLS)        | ✅          |
| 4 — Dossiers véhicules (provenance, photos, favoris)   | ✅          |
| 5 — Base de connaissances (fiches sourcées, relecture) | ✅ en revue |

## Structure

```text
apps/web            Next.js 16 (App Router) — site, espace particulier, espace pro, /design (vitrine UI)
apps/mobile         Expo SDK 58 + Expo Router — onboarding, connexion, onglets Accueil / Mes voitures / Favoris / Profil
packages/design-tokens  couleurs, typo, espacements + illustrations SVG partagées (logo, voiture)
packages/domain     enums métier, libellés FR, matrice de permissions
packages/schemas    schémas Zod partagés (connexion, inscription, dossier…)
packages/api-client accès aux données Supabase partagé web/mobile (dossiers, photos, favoris)
packages/config     tsconfig et ESLint partagés
docs/               PRD, parcours, architecture, modèle de données, sécurité, roadmap, risques, ADRs
```

## Prérequis

- Node.js ≥ 22, pnpm 10 (`corepack enable`)
- Mobile : application **Expo Go** sur téléphone, ou simulateur iOS / émulateur Android

## Démarrer

```bash
pnpm install
cp .env.example apps/web/.env.local     # puis renseigner Supabase : docs/setup-supabase.md

pnpm dev:web        # http://localhost:3000
pnpm dev:mobile     # puis scanner le QR code avec Expo Go (ou touche i / a)
```

Pages web utiles : `/`, `/login`, `/signup`, `/dashboard`, `/pro`, `/design` (vitrine des composants).

## Qualité

```bash
pnpm lint          # ESLint
pnpm typecheck     # TypeScript strict
pnpm test          # Vitest (tokens + contrastes AA, domaine, schémas, UI, mobile)
pnpm build         # build web
pnpm format:check  # Prettier
pnpm db:test       # tests RLS (DATABASE_URL requis, voir docs/setup-supabase.md)
pnpm --filter @checkcar/web e2e   # Playwright (desktop + mobile) — PW_CHANNEL=chrome pour utiliser Chrome installé
```

La CI GitHub Actions (`.github/workflows/ci.yml`) exécute format, lint, typecheck, tests et build.

## Choix de versions

TypeScript 6.0 (version alignée sur Expo SDK 58), React 19.3.0 identique web/mobile, ESLint 9 (les plugins Next ne supportent pas encore ESLint 10), `node-linker=hoisted` pour Metro en monorepo.

## Documentation

| Doc                                                          | Contenu                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------- |
| [docs/product-requirements.md](docs/product-requirements.md) | Objectifs, périmètre, modules, critères d'acceptation   |
| [docs/user-flows.md](docs/user-flows.md)                     | Parcours                                                |
| [docs/architecture.md](docs/architecture.md)                 | Composants, flux, adaptateurs, environnements           |
| [docs/data-model.md](docs/data-model.md)                     | Tables, RLS multi-tenant                                |
| [docs/security-and-privacy.md](docs/security-and-privacy.md) | Menaces, permissions, RGPD                              |
| [docs/roadmap.md](docs/roadmap.md)                           | Phases et critères de passage                           |
| [docs/risks.md](docs/risks.md)                               | Matrice des risques                                     |
| [docs/setup-supabase.md](docs/setup-supabase.md)             | Configurer Supabase, lancer les tests RLS               |
| [docs/design.md](docs/design.md)                             | Direction artistique et écarts assumés avec la maquette |
| [docs/decisions/](docs/decisions/)                           | ADRs                                                    |
