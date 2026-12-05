# CheckCar — Architecture

## 1. Vue d'ensemble

```text
[ apps/web  Next.js ]                 [ apps/mobile  Expo ]
   UI web + API /api/v1  <──HTTPS──────  UI native
        │  (route handlers = couche serveur)
        ▼
 ┌──────────────────── Couche serveur ────────────────────┐
 │ Routes : auth JWT Supabase, validation Zod, rate limit │
 │ Services : cases, analysis, knowledge, inspection,     │
 │            reports, orgs, billing, sharing, admin      │
 │ Repositories : accès SQL (client Supabase serveur)     │
 │ Adapters : LLM, Billing, Email, ListingSource, Storage │
 │ Jobs : file pgmq (Supabase Queues) + worker            │
 └────────────────────────────────────────────────────────┘
        │                    │                    │
  [ PostgreSQL ]      [ Storage privé ]     [ Externes ]
  RLS + audit +       buckets documents,     OpenAI, Stripe,
  migrations          photos, reports        e-mail, Sentry
```

## 2. Composants

| Composant                | Rôle                                                                                                         | Techno                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `apps/web`               | Site public, espace connecté particulier/pro, back-office (`/admin`, protégé), **API v1**                    | Next.js App Router, TS strict, React Hook Form + Zod                |
| `apps/mobile`            | App iOS/Android ; consomme l'API v1 ; checklist offline                                                      | Expo, Expo Router, SecureStore (session), SQLite/MMKV (file locale) |
| `packages/domain`        | Types métier, enums (provenance, statuts, rôles), règles pures (complétude, cohérences simples, permissions) | TS pur, testable                                                    |
| `packages/schemas`       | Schémas Zod partagés (entrées API, sortie IA)                                                                | Zod                                                                 |
| `packages/api-client`    | Client typé de l'API v1 pour web et mobile                                                                   | fetch + types depuis schemas                                        |
| `packages/design-tokens` | Couleurs, typo, espacements, radius                                                                          | TS → CSS vars (web) / objets (RN)                                   |
| `packages/config`        | tsconfig, eslint, prettier partagés                                                                          | —                                                                   |
| `supabase/`              | Migrations SQL, seed démo, tests RLS (pgTAP)                                                                 | Supabase CLI                                                        |

## 3. Décisions clés (détail dans `decisions/`)

- **ADR-0001** Monorepo pnpm + Turborepo.
- **ADR-0002** Supabase (Postgres, Auth, Storage, Queues) comme backend.
- **ADR-0003** L'API métier vit dans les route handlers Next.js (`/api/v1`), consommée par web et mobile. Pas de serveur séparé au départ.
- **ADR-0004** Traitements longs via file Postgres (pgmq) + worker.
- **ADR-0005** Import d'annonces par adaptateurs, aucun scraping.
- **ADR-0006** IA derrière `LLMProvider`, sortie JSON validée, mode mock.
- **ADR-0007** Facturation derrière `BillingProvider`, entitlements en base.
- **ADR-0008** Provenance par champ via table dédiée.

## 4. Flux de données

### 4.1 Lecture / écriture standard

Client → `Authorization: Bearer <jwt Supabase>` → route handler → validation Zod → service → repository utilisant un **client Supabase porteur du JWT de l'utilisateur** (RLS appliquée). Le client `service_role` n'est utilisé que dans des services explicitement privilégiés (webhooks, jobs, admin) et jamais importable côté client (lint rule + `server-only`).

### 4.2 Analyse IA

```text
POST /cases/:id/analyze
  → droits + entitlements + rate limit
  → insert analysis_runs(status=queued) + pgmq.send('analysis', {run_id})
  → 202 {analysis_id}
worker
  → charge dossier, provenance, documents extraits, fiches publiées applicables
  → construit prompt versionné (packages/domain/prompts/analysis@vN)
  → LLMProvider.generateStructured(schema)
  → validation Zod stricte → vérif que chaque source_ref ∈ sources fournies
  → insert analysis_findings, status=succeeded | failed(reason)
client → GET /analyses/:id (polling ; Realtime optionnel)
```

### 4.3 Upload document

`POST /cases/:id/documents` (déclaration : type, taille, MIME) → URL d'upload signée Storage → upload direct client → `POST /documents/:id/complete` → job `document-process` (EXIF strip, extraction si configurée).

### 4.4 Paiement web

`POST /billing/checkout` → `BillingProvider.createCheckout` → redirection → webhook signé `/webhooks/stripe` → `billing_events` (idempotent) → recalcul `entitlements`. La redirection navigateur ne donne aucun droit.

### 4.5 Visite hors ligne (mobile)

Chaque modification de point → file locale (op, item, horodatage client, uuid) → synchro `PATCH` idempotente par uuid ; conflit = dernier horodatage gagne par point, les photos sont uploadées séparément puis rattachées.

## 5. Adaptateurs (interfaces)

```ts
interface LLMProvider     { generateStructured<T>(input, schema): Promise<{data:T; model:string; usage}> }
interface BillingProvider { createCheckout(...); createPortal(...); parseWebhook(req): BillingEvent }
interface EmailProvider   { send(template, to, vars) }
interface ListingSource   { id; status; domains; canHandle(url); fetch(url): Promise<PartialCase> }
interface PriceSource     { estimate(vehicle): Promise<PriceAssessment | null> } // null par défaut
```

Chaque adaptateur a une implémentation **mock** sélectionnée par variable d'environnement, clairement signalée dans l'UI (« Mode démo — résultat simulé »).

## 6. Environnements

| Env        | Base                  | Fournisseurs                               | Données            |
| ---------- | --------------------- | ------------------------------------------ | ------------------ |
| local      | Supabase CLI (Docker) | mocks par défaut                           | seed démo          |
| staging    | projet Supabase dédié | clés test (Stripe test, OpenAI avec quota) | seed démo          |
| production | projet Supabase dédié | clés live                                  | aucune donnée démo |

## 7. Qualité et CI

GitHub Actions : install → lint → typecheck → tests unitaires → tests RLS (Supabase CLI + pgTAP) → build web → e2e Playwright (sur staging/preview). Mobile : typecheck + tests Jest ; builds EAS manuels.

## 8. Choix laissés à la phase concernée

- Génération PDF (phase 7) : `@react-pdf/renderer` côté serveur pressenti (léger, pas de navigateur headless).
- Stockage offline mobile (phase 7) : `expo-sqlite` pressenti.
- Fournisseur e-mail (phase 11) : derrière `EmailProvider`, mode console en dev.
- Rate limiting : table Postgres compteur glissant au départ ; Redis/Upstash si nécessaire.
