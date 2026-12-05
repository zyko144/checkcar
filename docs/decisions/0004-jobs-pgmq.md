# ADR-0004 — Traitements longs via file Postgres (pgmq)

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Analyses IA, extraction de documents et génération PDF dépassent la durée raisonnable d'une requête HTTP.

**Décision.** File `pgmq` (Supabase Queues) : l'API enfile, un worker Node (script dédié, lancé par cron/route protégée en dev, process dédié en prod) consomme, avec retries bornés et statut en base. Le client suit l'état par polling (Realtime en option).

**Alternatives.** Inngest/Trigger.dev (service externe en plus) ; BullMQ (Redis en plus).

**Conséquences.** Pas d'infrastructure supplémentaire. Idempotence des jobs requise (clé `run_id`).
