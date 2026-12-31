#!/bin/bash
# Server sinovlari: mahalliy PostgreSQL'da Supabase'ga o'xshash muhit yaratib, barcha migratsiyalarni qo'llaydi va server_test.py ni ishga tushiradi.
# Talab: PostgreSQL 16+ (postgres foydalanuvchisi, parol PGPASS), python3 va psycopg2.
set -e
here="$(cd "$(dirname "$0")" && pwd)"
db="${PGDB:-trtest}"
export PGPASSWORD="${PGPASS:-test}"
psql_() { psql -h "${PGHOST:-127.0.0.1}" -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
psql_ -d postgres -c "drop database if exists $db" -c "create database $db" >/dev/null
psql_ -d "$db" -f "$here/local_stub.sql" 2>&1 | grep -v 'wal_level\|HINT' || true
for f in "$here"/../migrations/*.sql; do psql_ -d "$db" -f "$f" 2>&1 | grep -v 'NOTICE\|does not exist, skipping' || true; done
PGDB="$db" python3 "$here/server_test.py"
