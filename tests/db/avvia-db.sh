#!/usr/bin/env bash
# Avvia un Postgres locale usa-e-getta (porta 54329), ci carica Supabase finto + tutte le migrazioni.
# Uso: tests/db/avvia-db.sh   (stampa solo l'ultima riga "pronto")
set -euo pipefail
RADICE="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
DATI=/tmp/secret-santa-testdb
PORTA=54329
COME=()
if [ "$(id -u)" = "0" ]; then COME=(runuser -u postgres --); fi

if "${COME[@]}" "$PGBIN/pg_ctl" -D "$DATI" status >/dev/null 2>&1; then
  "${COME[@]}" "$PGBIN/pg_ctl" -D "$DATI" stop -m immediate >/dev/null
fi
rm -rf "$DATI"; mkdir -p "$DATI"; chown postgres "$DATI" 2>/dev/null || true
"${COME[@]}" "$PGBIN/initdb" -D "$DATI" -U postgres --auth=trust >/dev/null
"${COME[@]}" "$PGBIN/pg_ctl" -D "$DATI" -o "-p $PORTA -k /tmp -c listen_addresses=''" -l "$DATI/log" -w start >/dev/null

PSQL=(psql -h /tmp -p "$PORTA" -U postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -c "create database prova" 
PSQL+=(-d prova)
"${PSQL[@]}" -f "$RADICE/tests/db/supabase-finto.sql"
for f in "$RADICE"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f" >/dev/null; done
echo "pronto"
