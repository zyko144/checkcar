# CheckCar — Modèle de données

Conventions : `id uuid default gen_random_uuid()`, `created_at / updated_at timestamptz default now()` (UTC), trigger `updated_at`, FK `on delete` explicites, RLS **activée sur toutes les tables du schéma `public`**. Enums Postgres pour les statuts. Colonne `is_demo boolean default false` sur les tables recevant du seed.

## 1. Comptes et organisations

| Table                      | Champs principaux                                                                                                                     | Notes                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `profiles`                 | `id` (= auth.users.id), `display_name`, `avatar_url`, `locale`, `account_type` enum(`individual`,`professional`), `preferences jsonb` | créée par trigger à l'inscription                        |
| `platform_roles`           | `user_id`, `role` enum(`editor`,`reviewer`,`support`,`admin`), `granted_by`, `granted_at`                                             | **écriture service_role uniquement** ; jamais via client |
| `organizations`            | `name`, `plan_id`, `created_by`, `status`                                                                                             |                                                          |
| `organization_members`     | `organization_id`, `user_id`, `role` enum(`owner`,`admin`,`seller`,`viewer`), `status` enum(`active`,`removed`)                       | PK (org,user) ; ≥ 1 owner actif (trigger)                |
| `organization_invitations` | `organization_id`, `email`, `role`, `token_hash`, `expires_at`, `accepted_at`, `invited_by`                                           | token stocké hashé, usage unique                         |

## 2. Véhicules et dossiers

| Table                   | Champs principaux                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Notes                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `vehicles`              | `make`, `model`, `generation`, `year_from`, `year_to`, `trim`, `engine`, `engine_code`, `fuel`, `power_hp`, `displacement_cc`, `gearbox`, `drivetrain`                                                                                                                                                                                                                                                                                                               | référentiel normalisé (optionnel pour un dossier)                        |
| `vehicle_cases`         | `owner_id` null, `organization_id` null, `assigned_to` null, `vehicle_id` null, champs déclarés (`make`,`model`,`generation`,`year`,`first_registration_date`,`trim`,`engine`,`fuel`,`power_hp`,`gearbox`,`mileage_km`,`price_eur`,`seller_type`,`approx_location`), `source_url`, `listing_adapter`, `status` enum(`draft`,`active`,`archived`), `tracking_status` enum(`watching`,`visit_planned`,`negotiating`,`bought`,`dropped`), `private_notes`, `deleted_at` | **CHECK : exactement un de `owner_id` / `organization_id`**              |
| `vehicle_field_sources` | `case_id`, `field_name`, `source_type` enum(`user_input`,`document`,`external_source`,`ai_inference`), `source_ref` (doc id, adapter id…), `value_snapshot jsonb`, `verified_at`                                                                                                                                                                                                                                                                                     | unique (case, field) = provenance courante ; historique via `audit_logs` |
| `case_photos`           | `case_id`, `storage_path`, `kind` enum(`exterior`,`interior`,`engine`,`defect`,`other`), `uploaded_by`                                                                                                                                                                                                                                                                                                                                                               |                                                                          |
| `vehicle_documents`     | `case_id`, `storage_path`, `document_type` enum(`histovec_shared`,`technical_inspection`,`invoice`,`service_book`,`admin_certificate`,`quote`,`expert_report`,`photo`), `file_name`, `mime`, `size_bytes`, `document_date`, `comment`, `status` enum(`uploaded`,`processing`,`extracted`,`failed`), `extraction jsonb`, `extraction_confirmed_at`, `warning`, `uploaded_by`                                                                                          | jamais de statut « vérifié officiel »                                    |
| `listing_adapters`      | `key`, `kind` enum(`manual-entry`,`authorized-provider`,`user-supplied-data`,`url-reference`), `status` enum(`active`,`disabled`), `domains text[]`, `collection_rules`, `verified_at`, `last_test_at`, `last_test_ok`                                                                                                                                                                                                                                               | config admin                                                             |

## 3. Connaissances

| Table                      | Champs principaux                                                                                                                                                                                                                                                                                                                              |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `knowledge_items`          | `title`, `summary`, `content`, `symptoms`, `context`, `frequency_note`, `consequences`, `questions_to_ask text[]`, `checks text[]`, `preventive_maintenance`, `severity` enum(`low`,`medium`,`high`), `status` enum(`draft`,`in_review`,`published`,`archived`), `ai_generated bool`, `author_id`, `reviewer_id`, `reviewed_at`, `verified_at` |
| `knowledge_item_scopes`    | `knowledge_item_id`, `make`, `model`, `generation`, `engine_code`, `engine`, `gearbox`, `year_from`, `year_to` (champs null = joker)                                                                                                                                                                                                           |
| `knowledge_sources`        | `knowledge_item_id`, `url`, `publisher`, `title`, `published_at`, `checked_at`, `qualified bool`                                                                                                                                                                                                                                               |
| `knowledge_item_revisions` | `knowledge_item_id`, `snapshot jsonb`, `changed_by`, `status_from`, `status_to`                                                                                                                                                                                                                                                                |

**Contrainte publication** (trigger) : `status='published'` exige `reviewer_id ≠ author_id`, `verified_at not null`, ≥ 1 `knowledge_sources.qualified = true`.

## 4. Analyses

| Table               | Champs principaux                                                                                                                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `analysis_runs`     | `case_id`, `requested_by`, `status` enum(`queued`,`running`,`succeeded`,`failed`,`cancelled`), `model_provider`, `model`, `prompt_version`, `input_hash`, `result jsonb` (sortie validée), `error_code`, `tokens_in`, `tokens_out`, `cost_eur`, `is_mock bool`, `started_at`, `finished_at` |
| `analysis_findings` | `analysis_id`, `category` enum(`consistency`,`document`,`watch_point`,`missing`,`question`,`checklist`,`limitation`), `severity`, `status`, `title`, `description`, `confidence`, `provenance`, `source_ids uuid[]`, `evidence_refs jsonb`                                                  |

## 5. Visites

| Table                       | Champs principaux                                                                                                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inspection_templates`      | `title`, `vehicle_scope jsonb`, `version`, `published`, `is_demo`                                                                                                                                    |
| `inspection_template_items` | `template_id`, `section`, `position`, `label`, `help`, `requires_photo`                                                                                                                              |
| `inspection_sessions`       | `case_id`, `user_id`, `template_id`, `template_version`, `status` enum(`in_progress`,`completed`,`abandoned`), `started_at`, `completed_at`                                                          |
| `inspection_items`          | `session_id`, `template_item_id`, `result` enum(`not_checked`,`checked_ok`,`issue_found`,`not_verifiable`), `note`, `photo_path`, `observed_by`, `observed_at`, `client_op_id` (idempotence synchro) |

## 6. Favoris, comparaisons, partage, rapports

| Table              | Champs principaux                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------- |
| `saved_cases`      | PK (`user_id`,`case_id`), `note`                                                                      |
| `comparisons`      | `user_id`, `organization_id` null, `title`, `criteria jsonb` (critères + pondérations)                |
| `comparison_items` | `comparison_id`, `case_id`, `position` (CHECK 2–4 via trigger)                                        |
| `reports`          | `case_id`, `analysis_id`, `inspection_session_id`, `storage_path`, `generated_by`, `template_version` |
| `share_links`      | `case_id`, `token_hash`, `sections text[]`, `expires_at`, `revoked_at`, `created_by`, `view_count`    |

## 7. Facturation

| Table            | Champs principaux                                                                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plans`          | `key` (`free`,`premium`,`pro`,`pro_plus`,`report_unit`), `name`, `audience`, `price_cents`, `currency`, `interval`, `provider_price_ref`, `active` |
| `plan_features`  | `plan_id`, `feature_key`, `limit_value` (null = illimité)                                                                                          |
| `subscriptions`  | `owner_user_id` null, `owner_org_id` null (CHECK un seul), `plan_id`, `provider`, `provider_ref`, `status`, `period_end`, `cancel_at_period_end`   |
| `billing_events` | `provider`, `provider_event_id` **unique**, `type`, `payload jsonb`, `processed_at`                                                                |
| `entitlements`   | `owner_user_id`/`owner_org_id`, `feature_key`, `limit_value`, `valid_until`, `source` — **écriture service_role uniquement**                       |
| `usage_counters` | `owner`, `feature_key`, `period_start`, `count`                                                                                                    |

## 8. Exploitation

| Table                                  | Champs principaux                                                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `notifications`                        | `user_id`, `type`, `payload`, `read_at`                                                                                     |
| `audit_logs`                           | `actor_id`, `organization_id`, `action`, `target_type`, `target_id`, `metadata jsonb` (sans contenu sensible) — append-only |
| `support_tickets` / `support_messages` | `user_id`, `category`, `status`, `message`, `internal bool`                                                                 |
| `support_access_grants`                | `support_user_id`, `case_id`, `reason`, `expires_at`, `granted_by`                                                          |
| `reports_abuse`                        | `reporter_id`, `target_type`, `target_id`, `reason`, `status`                                                               |
| `data_requests`                        | `user_id`, `type` enum(`export`,`deletion`), `status`, `completed_at`                                                       |
| `rate_limits`                          | `key`, `window_start`, `count`                                                                                              |

## 9. Index principaux

`vehicle_cases(owner_id)`, `vehicle_cases(organization_id, status)`, `vehicle_cases(assigned_to)`, `organization_members(user_id)`, `vehicle_documents(case_id)`, `analysis_runs(case_id, created_at desc)`, `knowledge_item_scopes(make, model, generation)`, `knowledge_items(status)`, `share_links(token_hash)`, `billing_events(provider_event_id)`, `audit_logs(organization_id, created_at desc)`, recherche plein texte `vehicle_cases` (make, model, trim) via `tsvector` généré.

## 10. Règles multi-tenant (RLS)

Fonctions SQL `security definer` stables :

- `is_org_member(org uuid, roles role[] default null)`
- `can_read_case(case_id)` : `owner_id = auth.uid()` OU membre actif de `organization_id` OU grant support actif.
- `can_write_case(case_id)` : propriétaire, ou owner/admin de l'org, ou seller **affecté** au dossier.
- `has_platform_role(role)`.

| Ressource                                                        | Lecture                                                                                                             | Écriture                                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Dossier perso                                                    | propriétaire                                                                                                        | propriétaire                                                       |
| Dossier org                                                      | membres actifs                                                                                                      | owner/admin ; seller si `assigned_to = auth.uid()` ; viewer jamais |
| Documents/photos/analyses/visites                                | hérite de `can_read_case`                                                                                           | hérite de `can_write_case`                                         |
| Membres org                                                      | membres actifs                                                                                                      | owner/admin (owner seul peut gérer les owners)                     |
| Facturation org                                                  | owner/admin                                                                                                         | serveur uniquement                                                 |
| Fiches connaissances                                             | `published` pour tous ; tout statut pour editor/reviewer/admin                                                      | editor (brouillon), reviewer (publication)                         |
| `platform_roles`, `entitlements`, `billing_events`, `audit_logs` | admin (lecture)                                                                                                     | service_role uniquement                                            |
| Partage externe                                                  | via route serveur qui valide le token et renvoie uniquement les sections autorisées (pas d'accès direct aux tables) | —                                                                  |

Les policies Storage reprennent `can_read_case` / `can_write_case` sur le préfixe `cases/{case_id}/…`.

**Tests obligatoires** : deux utilisateurs (A, B) + deux organisations (X, Y) + un viewer et un seller dans X ; matrices lecture/écriture vérifiées pour chaque table exposée.
