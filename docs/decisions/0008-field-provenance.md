# ADR-0008 — Provenance par champ

**Statut :** accepté · **Date :** 2026-12-05

**Contexte.** Toute information importante doit afficher sa provenance (saisie, document, source externe, déduction IA, inconnu).

**Décision.** Valeurs courantes stockées en colonnes de `vehicle_cases` (requêtes et index simples) + table `vehicle_field_sources` (une ligne courante par champ : type, référence, date). Un champ sans ligne de provenance et sans valeur = `unknown`. Une correction utilisateur d'une valeur pré-remplie bascule la provenance en `user_input`. L'historique passe par `audit_logs`.

**Alternatives.** JSONB `{value, source}` par champ (requêtes et contraintes plus difficiles) ; table EAV complète (trop générique).

**Conséquences.** Les services d'écriture mettent à jour valeur + provenance dans la même transaction (fonction SQL dédiée).
