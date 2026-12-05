# Abonnements et paiements

## Principe

- Offres, prix et limites : table `plans` (modifiable en base, sans redéploiement). Les tarifs actuels sont **indicatifs** (cahier §13 : à valider après tests utilisateurs).
- Droits : calculés en base (`effective_plan`, `feature_allowed`) à partir des abonnements. Les abonnements ne sont écrits **que** par `apply_billing_event` (rôle serveur), appelée par le webhook Stripe après vérification de signature. Une redirection « succès » n'accorde rien.
- Idempotence : `billing_events (provider, provider_event_id)` unique ; un événement rejoué est ignoré.
- Limites appliquées en base : véhicules (création de dossier, import CSV inclus), membres (activation), analyses par mois (route d'analyse). Exports, stockage et inspections photo : limites configurées, non encore bloquantes (affichées).
- Impayé : l'abonnement passe « paiement en échec », l'accès reste ouvert jusqu'à la fin de la période déjà payée. Résiliation : accès jusqu'à la fin de période, puis retour en Free.
- Aucune donnée de carte n'est stockée (Stripe Checkout + portail client).

## Activer Stripe (web)

1. Dans Stripe : créer un produit par offre payante (Premium, Pro, Pro Plus) avec un prix récurrent mensuel.
2. Renseigner l'identifiant de prix dans la base : `update public.plans set stripe_price_id = 'price_…' where id = 'premium';` (idem pour `pro`, `pro_plus`). Ajuster `price_cents_month` pour qu'il corresponde.
3. Vercel → Environment Variables (Secret, serveur uniquement) : `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`.
4. Stripe → Developers → Webhooks : point de terminaison `https://<domaine>/api/v1/billing/webhook`, événements : `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `invoice.voided`.
5. Activer le portail client Stripe (Settings → Billing → Customer portal).

Sans `STRIPE_SECRET_KEY`, le paiement est indisponible (`billing_not_configured`), jamais simulé. Le mode test `BILLING_PROVIDER=mock` n'existe que hors production (preview/local) et est signalé « Mode test, aucun paiement réel ».

## Mobile

Les achats intégrés ne sont pas activés. Vendre des fonctionnalités numériques dans une app peut imposer l'achat intégré Apple / Google (frais et règles propres, exceptions selon les pays et le type d'offre). Avant toute activation : vérifier les règles App Store Review Guidelines (section 3.1) et Google Play Payments en vigueur, choisir entre achat intégré (ex. via un service type RevenueCat) ou parcours web autorisé, puis implémenter `MobileBillingProvider` (`apps/mobile/src/billing.ts`). En attendant, l'app affiche l'offre et renvoie vers le site pour la gérer ; les droits sont les mêmes partout car calculés côté serveur.
