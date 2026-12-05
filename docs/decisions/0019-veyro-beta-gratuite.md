# ADR-0019 — Nom commercial Veyro et bêta gratuite

Statut : accepté — 2026-12-05

## Décision

- **Nom affiché : Veyro** (remplace CheckCar dans l'interface, les e-mails, les textes légaux, l'app mobile et les fiches stores). Les noms techniques restent (`@checkcar/*`, dépôt, projet Vercel/Supabase) pour éviter une migration sans valeur utilisateur. Identifiants mobiles : `fr.veyro.app`, schéma `veyro` (aucune version publiée, changement sans coût).
- **Bêta gratuite éditée par un particulier** : l'éditeur n'a pas encore de statut professionnel. Mentions légales limitées à l'hébergeur (LCEN, art. 6, III, 2) et à l'e-mail de contact ; aucune vente. Les CGV annoncent des conditions complètes avant l'ouverture des abonnements.
- **Paiements coupés par défaut** : `NEXT_PUBLIC_PAYMENTS_ENABLED` / `EXPO_PUBLIC_PAYMENTS_ENABLED` ≠ `true` ⇒ boutons d'achat remplacés par « gratuit pendant la bêta », route de paiement refusée (`payments_disabled`), aucun lien de paiement sur mobile.
- **IA** : ordre par défaut Groq → Gemini → OpenAI (Groq ne conserve pas les données d'inférence par défaut ; Gemini reste en repli puisqu'il fonctionne). Un fournisseur sans clé est ignoré.
- **Référencement** : pages publiques `/guides` (fiches publiées uniquement, lues côté serveur avec filtre sur le statut), `sitemap.xml`, `robots.txt` (espace connecté, API et liens de partage exclus), métadonnées Open Graph.
- **Pas de dossier de démonstration à l'inscription** : le Prompt 0 interdit les données de démo en production.

## Avant d'ouvrir les abonnements

Micro-entreprise, médiateur de la consommation, CGV complètes et validées, Vercel Pro, Supabase Pro, facturation Gemini (offre payante requise pour des utilisateurs de l'EEE), puis `NEXT_PUBLIC_PAYMENTS_ENABLED=true`.
