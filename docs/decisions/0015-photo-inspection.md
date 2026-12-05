# ADR-0015 — Inspection visuelle des photos par l'IA

- Statut : accepté
- Date : 2026-12-05

## Décision

- L'IA examine **uniquement les photos du dossier** (ajoutées par l'utilisateur : photos de l'annonce enregistrées, captures, photos de visite). CheckCar ne télécharge rien depuis les sites d'annonces (pas de scraping).
- Route `POST /api/v1/cases/:id/inspect-photos` : droits d'écriture sur le dossier, photos lues avec la RLS du stockage, 6 photos max, 8 inspections/heure/utilisateur, mêmes fournisseurs que l'import (Gemini → Groq → OpenAI).
- Sortie filtrée par `cleanPhotoInspection` : indices visibles (type, zone, description, photo, confiance), équipements repérés, et — seulement si l'utilisateur colle la liste d'options annoncées — « annoncé mais non visible » / « visible mais non annoncé ». Tout élément mal formé ou rattaché à une photo inexistante est ignoré.
- Présentation : « Déduction IA — à vérifier », jamais de conclusion « aucun dommage », ni note, ni avis d'achat. Une option non visible « peut simplement ne pas être photographiée ».
- Résultat **non enregistré** (affichage seulement) : pas de faux « rapport CheckCar » persistant, pas de dépendance à la clé secrète Supabase.
