# ADR-0007 — Facturation derrière un adaptateur, droits en base

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Tarifs à tester, Stripe pour le web, règles stores incertaines pour le mobile.

**Décision.** Tables `plans`, `plan_features`, `subscriptions`, `billing_events` (idempotence par `provider_event_id`), `entitlements` (écrites uniquement par le serveur). Interface `BillingProvider` : `stripe` (web) et `mock`. Les droits sont recalculés uniquement à partir des webhooks signés. Le code vérifie les droits via `hasEntitlement(owner, featureKey)`, jamais via un nom de plan.

**Alternatives.** Tarifs en dur (refusé par le cahier) ; RevenueCat dès le départ (à étudier pour le mobile).

**Conséquences.** Changer un prix ou une limite ne nécessite pas de redéploiement. Achats mobiles désactivés jusqu'à validation des règles stores.
