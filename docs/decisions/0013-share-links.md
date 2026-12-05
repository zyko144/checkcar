# ADR-0013 — Liens de partage et comparateur

- Statut : accepté (phase 8)
- Date : 2026-12-05

## Partage

- Jeton aléatoire de 256 bits (deux `gen_random_uuid`, base64url) rendu **une seule fois** ; seule son empreinte SHA-256 est stockée (`share_links.token_hash`, colonne illisible par les clients).
- Création/révocation par RPC réservées à qui peut modifier le dossier ; durée 1 à 30 jours ; sections choisies parmi `vehicle`, `analysis`, `documents`, `visit`.
- **Exception unique à « anon n'a aucun droit »** : `share_link_payload(token)` est exécutable sans session. Elle renvoie uniquement les sections autorisées et exclut toujours les notes privées, l'URL de l'annonce, les noms de fichiers, les fichiers eux-mêmes, les identifiants internes et les auteurs. Lien révoqué, expiré ou inconnu ⇒ `null` (même réponse pour tous les cas).
- Journal : `audit_logs` (`share_link.created` / `share_link.revoked`) avec sections et échéance, **jamais le jeton ni le contenu**. Compteur de consultations sur le lien.
- Page publique `/s/:token` (noindex, `no-referrer`) et PDF `/api/v1/share/:token/report` avec les mêmes sections ; les sections non partagées apparaissent « non partagée », jamais « inconnu ».

## Comparateur

- 2 à 4 dossiers ; « meilleur » par ligne seulement parmi les valeurs connues (égalité générale ⇒ personne).
- Classement pondéré facultatif (poids 0–3, normalisation min–max) **refusé si une donnée choisie est inconnue** ; poids et limites toujours affichés. Points de vigilance, historique et visite exclus du score.
- Coût/consommation non affichés faute de source fiable.

## Favoris

- Note privée par utilisateur sur `saved_cases.note` (RLS `user_id = auth.uid()`), jamais incluse dans un partage. Filtres par statut de suivi et tri (prix, km, année, récence).
