# Configurer Supabase

Deux options : **projet hébergé** (le plus simple, gratuit) ou **Supabase local** (Docker requis).

## Option A — Projet hébergé (recommandé pour démarrer)

1. Créer un projet sur [supabase.com](https://supabase.com) — région **UE (Paris ou Francfort)** pour le RGPD.
2. **SQL Editor** → coller et exécuter, dans l'ordre, chaque fichier de `supabase/migrations/`.
   (Ou avec le CLI : `npx supabase link --project-ref <ref>` puis `npx supabase db push`.)
3. **Authentication → URL Configuration** :
   - Site URL : `http://localhost:3000` (puis le domaine de prod)
   - Redirect URLs : `http://localhost:3000/auth/callback`, `checkcar://auth/callback`
4. **Authentication → Providers → Email** : laisser « Confirm email » activé. Longueur minimale du mot de passe : 10.
5. **Project Settings → API** : copier l'URL et la clé `anon` (publique).
6. Créer `apps/web/.env.local` :
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<clé anon>
   ```
   et `apps/mobile/.env` :
   ```bash
   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<clé anon>
   EXPO_PUBLIC_API_URL=http://<IP-de-ton-PC>:3000   # pour que le téléphone joigne le site
   ```
7. `pnpm dev:web` → créer un compte sur `/signup`, confirmer l'e-mail, se connecter.

> ⚠️ La clé `service_role` n'est **jamais** mise dans ces fichiers ni dans Git. Elle n'est pas nécessaire en phase 3.

> E-mails : le SMTP intégré de Supabase est limité à quelques envois par heure — suffisant pour tester. Un fournisseur SMTP sera branché en phase 11.

## Option B — Supabase local

```bash
npx supabase start            # applique supabase/migrations automatiquement
# URL : http://127.0.0.1:54321 — clé anon affichée par la commande
# E-mails de test : http://127.0.0.1:54324
```

## Tests de sécurité (RLS)

```bash
# Avec Supabase local (migrations déjà appliquées) :
SKIP_MIGRATIONS=1 DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres pnpm db:test

# Avec n'importe quel PostgreSQL 15+ (crée une base jetable + shim Supabase) :
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres pnpm db:test
```

Le test `supabase/tests/accounts_rls.test.sql` vérifie l'isolation avec 5 utilisateurs et 2 organisations (40 assertions) et s'exécute dans une transaction annulée. Il tourne aussi en CI (job `db-rls`).

## Donner un rôle plateforme (éditeur, admin…)

Jamais depuis l'application. Dans le SQL Editor (droits propriétaire) :

```sql
insert into public.platform_roles (user_id, role) values ('<uuid>', 'admin');
```

## Lecture automatique des captures d'annonce (facultatif)

Sans clé, le bouton « Ajouter des captures » joint les images au dossier mais n'en lit pas le contenu (message clair à l'utilisateur).

Fournisseurs gratuits recommandés (ADR-0010), essayés dans cet ordre, avec repli automatique si un quota est atteint :

| Fournisseur                 | Clé gratuite                         | Variable         | Modèle par défaut                 |
| --------------------------- | ------------------------------------ | ---------------- | --------------------------------- |
| Google Gemini (recommandé)  | https://aistudio.google.com/apikey   | `GEMINI_API_KEY` | `gemini-flash-latest`             |
| Groq (repli)                | https://console.groq.com/keys        | `GROQ_API_KEY`   | `qwen/qwen3.6-27b` (3 images max) |
| OpenAI (payant, facultatif) | https://platform.openai.com/api-keys | `OPENAI_API_KEY` | `gpt-4.1-mini`                    |

Ajouter la ou les clés dans Vercel → projet `checkcar` → Settings → Environment Variables, **en type Secret**, puis redéployer. Jamais dans Git ni dans l'app mobile (le mobile appelle la même route via `EXPO_PUBLIC_API_URL`).

> ⚠️ Offres gratuites : les requêtes peuvent être utilisées par le fournisseur pour améliorer ses modèles (c'est le cas du niveau gratuit Gemini). Parfait pour développer et tester ; **avant d'ouvrir l'app au public**, passer au niveau payant (coût de l'ordre de la fraction de centime par lecture) et le mentionner dans la politique de confidentialité / registre des sous-traitants.
