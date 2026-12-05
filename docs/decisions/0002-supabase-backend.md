# ADR-0002 — Supabase comme backend de données

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Besoin de PostgreSQL, auth web+mobile, stockage privé, isolation multi-tenant forte, migrations versionnées, développement local.

**Décision.** Supabase : Postgres (source de vérité), Auth, Storage, Queues (pgmq), RLS sur toutes les tables exposées. Migrations via Supabase CLI ; tests RLS en pgTAP. Région UE pour la production.

**Alternatives.** Postgres managé + auth maison (plus de code sécurité à maintenir) ; Firebase (pas de SQL relationnel ni RLS SQL).

**Conséquences.** Dépendance à l'écosystème Supabase limitée par : accès SQL standard, repositories isolés, auth via JWT standard. Docker requis pour le dev local.
