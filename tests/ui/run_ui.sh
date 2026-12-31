#!/bin/bash
# Interfeys sinovlari: mahalliy PostgreSQL da sinov bazasi (o'sha migratsiyalar), sinov admin paroli, oddiy veb-server va
# Playwright (Chrome). Supabase so'rovlari brauzer ichida rpc_shim.py orqali mahalliy bazaga uzatiladi.
# Talab: PostgreSQL 16+ (postgres, parol PGPASS), python3 + psycopg2 + playwright, Google Chrome.
set -e
here="$(cd "$(dirname "$0")" && pwd)"; root="$here/../.."
db="${PGDB:-trui}"; export PGDB="$db" PGPASSWORD="${PGPASS:-test}"
psql_() { psql -h "${PGHOST:-127.0.0.1}" -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
psql_ -d postgres -c "drop database if exists $db" -c "create database $db" >/dev/null
psql_ -d "$db" -f "$root/supabase/tests/local_stub.sql" 2>&1 | grep -v 'wal_level\|HINT' || true
for f in "$root"/supabase/migrations/*.sql; do psql_ -d "$db" -f "$f" 2>&1 | grep -v 'NOTICE\|does not exist, skipping' || true; done
# faqat sinov paroli (haqiqiy parol repozitoriyda yo'q)
psql_ -d "$db" -c "select private.admin_set_password('Sinov_Parol_2027')" >/dev/null
port="${PORT:-8765}"
( cd "$root" && exec python3 -m http.server "$port" --bind 127.0.0.1 >/dev/null 2>&1 ) & srv=$!
trap 'kill $srv 2>/dev/null' EXIT
sleep 1
BASE="http://127.0.0.1:$port/" python3 "$here/game_ui.py" "$@"
