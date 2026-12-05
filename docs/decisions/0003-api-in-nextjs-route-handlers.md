# ADR-0003 — API métier dans les route handlers Next.js

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Web et mobile doivent partager la même logique serveur (droits, quotas, IA, facturation). Le cahier impose que les opérations sensibles passent côté serveur.

**Décision.** API REST versionnée `/api/v1/*` dans `apps/web` (route handlers), organisée en routes → services → repositories → adapters. Le mobile l'appelle avec le JWT Supabase. Les lectures simples peuvent passer par le client Supabase (RLS), mais toute écriture métier passe par l'API.

**Alternatives.** Serveur Express/Fastify séparé (un déploiement de plus) ; tout en Edge Functions Supabase (Deno, outillage partagé moins simple).

**Conséquences.** Les services sont écrits dans un dossier `server/` importable seulement côté serveur (`server-only`), extractibles vers un service dédié si la charge l'exige. Les jobs longs ne tournent pas dans la requête HTTP (cf. ADR-0004).
