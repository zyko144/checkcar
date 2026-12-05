# ADR-0016 — Mise en œuvre de la facturation

- Statut : accepté (phase 10)
- Date : 2026-12-05

## Décision

- Stripe appelé par `fetch` (pas de SDK) : Checkout (abonnement), portail client, webhook vérifié par HMAC-SHA256 de l'en-tête `Stripe-Signature` (tolérance 5 min, comparaison à temps constant).
- Normalisation des événements Stripe en événements CheckCar (`subscription` / `invoice`) côté serveur, puis `apply_billing_event` en base : idempotent, journalisé (`audit_logs`), seul chemin d'écriture des abonnements et factures.
- Titulaire de l'abonnement transmis via les métadonnées de l'abonnement Stripe (`user_id` ou `organization_id`, `plan_id`), posées par notre serveur au moment du checkout ; l'organisation exige un owner/admin.
- Organisation sans abonnement : palier `org_free` non public (5 membres, 25 véhicules) pour ne pas casser l'espace Pro existant.
- Mode `mock` réservé hors production, explicitement demandé, et visible dans l'interface.
- Mobile : interface `MobileBillingProvider`, uniquement « web » tant que les règles des stores ne sont pas validées (docs/billing.md).
