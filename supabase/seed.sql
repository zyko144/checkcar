-- Données de DÉMONSTRATION — environnement local uniquement (`supabase db reset`), jamais en production.
-- Les fiches DEMO montrent la structure d'une fiche ; elles ne décrivent AUCUN défaut réel,
-- restent en brouillon et sont exclues de l'affichage utilisateur (is_demo = true).

insert into public.knowledge_items (id, title, summary, symptoms, questions, checks, severity, status, is_demo)
values
  ('00000000-0000-4000-8000-00000000de01', '[DEMO] Exemple de fiche — structure uniquement',
   'Contenu fictif de démonstration. Ne décrit aucun défaut réel d''aucun véhicule.',
   'Exemple : bruit ou voyant à décrire ici, avec sources.',
   array['Exemple de question à poser au vendeur'], array['Exemple de vérification documentaire'], 'low', 'draft', true),
  ('00000000-0000-4000-8000-00000000de02', '[DEMO] Second exemple — à supprimer avant production',
   'Contenu fictif de démonstration.', '', array[]::text[], array[]::text[], 'medium', 'draft', true)
on conflict (id) do nothing;

insert into public.knowledge_item_scopes (knowledge_item_id, make, model)
values ('00000000-0000-4000-8000-00000000de01', 'Exemple', 'Démo'), ('00000000-0000-4000-8000-00000000de02', 'Exemple', null)
on conflict do nothing;
