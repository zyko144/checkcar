# ADR-0014 — Espace Pro multi-organisation

- Statut : accepté (phase 9)
- Date : 2026-12-05

## Décision

- Toute ressource professionnelle est rattachée à une organisation via son dossier (`vehicle_cases.organization_id`) ; documents, analyses, visites et partages héritent des droits du dossier (`can_read_case` / `can_write_case`).
- Chaque vérification repose sur l'appartenance **active** de `auth.uid()` (`organization_members.status = 'active'`) : un membre retiré perd l'accès à la requête suivante, y compris aux dossiers qui lui étaient affectés. Un `organization_id` envoyé par le client n'autorise jamais rien seul.
- Permissions (matrice `canOrg` dans `packages/domain`, appliquée en base) :
  - owner : tout ; admin : tout sauf supprimer l'organisation ;
  - seller : consulter le parc, créer, modifier/analyser/partager **les dossiers qui lui sont affectés** ;
  - viewer : lecture seule.
  - Seuls owner/admin gèrent membres, affectations (`assign_case`), paramètres (`update_organization`) et facturation.
- Indicateurs : `org_stats` (une requête, tout membre actif) renvoie uniquement des comptes réels — véhicules actifs, dossiers incomplets (champ minimum manquant), analyses et visites de la période, documents, partages actifs, activité par membre. Pas d'estimation ni de score commercial.
- Import CSV : modèle documenté (`docs/pro-import-csv.md`), validation ligne par ligne côté client puis création via `save_case` (droits revérifiés en base), en brouillon.
- Tests : `supabase/tests/pro_isolation.test.sql` (deux entreprises, rôles, révocation).
