# ADR-0017 — Vérification des comptes professionnels

- Statut : accepté
- Date : 2026-12-05

## Décision

- Une organisation passe par `unverified → pending → verified | rejected`. Seule l'équipe CheckCar (rôle plateforme `admin` ou `support`) décide, avec un motif obligatoire en cas de refus ; chaque étape est journalisée.
- Demande recevable si : SIRET valide (clé de Luhn, exception La Poste), raison sociale, adresse complète et au moins un **extrait Kbis**. Les données légales sont figées pendant l'examen et après validation.
- Justificatifs dans un bucket privé (`org-documents`) : lisibles seulement par les owner/admin de l'organisation et l'équipe plateforme. Photo du garage dans un bucket public (`org-media`).
- Fiche publique `/garages/:slug` (sans compte) : uniquement pour les organisations vérifiées et actives, champs publics seulement. Mention : la vérification porte sur l'existence de l'entreprise, pas sur l'état des véhicules.
- Les offres Pro payantes exigent une organisation vérifiée (contrôle serveur au checkout). L'espace Pro reste utilisable avant vérification (bandeau d'incitation), pour ne pas bloquer l'essai.
- Contrôle externe (API Sirene/INSEE) non intégré : l'admin vérifie via le lien vers annuaire-entreprises.data.gouv.fr. Une intégration automatique pourra s'ajouter derrière un adaptateur.
