#!/usr/bin/env bash
# Tests RLS de la base.
#   DATABASE_URL=postgresql://user:pass@host:port/db ./scripts/db-test.sh
# - PostgreSQL nu (CI) : crée une base jetable, charge le shim Supabase, applique les migrations, lance les tests.
# - Supabase local (`supabase start`) : SKIP_MIGRATIONS=1 DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DATABASE_URL:?Définir DATABASE_URL}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 --set=client_min_messages=warning)

url="$DATABASE_URL"
if [ -z "${SKIP_MIGRATIONS:-}" ]; then
  db="checkcar_test_$$"
  "${PSQL[@]}" "$DATABASE_URL" -c "create database $db" >/dev/null
  trap '"${PSQL[@]}" "$DATABASE_URL" -c "drop database if exists $db with (force)" >/dev/null' EXIT
  url="${DATABASE_URL%/*}/$db"
  if [ "$("${PSQL[@]}" "$url" -tAc "select to_regnamespace('auth') is null")" = "t" ]; then
    "${PSQL[@]}" "$url" -f supabase/tests/_shim.sql
  fi
  for f in supabase/migrations/*.sql; do "${PSQL[@]}" "$url" -f "$f"; done
fi

for t in supabase/tests/*.test.sql; do
  echo "→ $t"
  "${PSQL[@]}" "$url" -o /dev/null -f "$t" 2>&1 | sed -E "s/^psql:[^ ]+ NOTICE:  /  /"
done
