# ADR-0020 — Comparateur HistoVec sans accès à HistoVec

Statut : accepté — 2026-12-05

## Contexte

HistoVec (ministère de l'Intérieur) est la seule source officielle et gratuite d'historique accessible à un acheteur, via le lien que le vendeur partage. Le Prompt 0 interdit de prétendre accéder à HistoVec ou au SIV, et le SIV n'est réutilisable que sous licence ministérielle, sans API directe.

## Décision

- Veyro **ne consulte pas** HistoVec et n'ouvre pas le lien côté serveur. L'utilisateur ouvre le rapport, puis **saisit** les informations ou importe des **captures** lues par l'IA (`/api/v1/cases/:id/histovec-extract`, images non conservées, champs à confirmer un par un).
- Données enregistrées dans `case_histovec` (une ligne par dossier, RLS identique au dossier, provenance `user_input` ou `document_ai`).
- Comparaison déterministe dans `domain/histovec` : date de première immatriculation, kilométrage (baisse entre relevés, annonce sous le dernier relevé), contrôle technique (résultat, plus de 6 mois pour une voiture de plus de 4 ans), gage, opposition, vol, sinistres, titulaires, énergie. Une information absente reste « inconnue » ; un rapport sans anomalie n'est jamais présenté comme une garantie.

## Suite

Rapports d'historique enrichis (multi-sources) uniquement via un fournisseur sous contrat (API B2B), après création d'une structure professionnelle.
