#!/usr/bin/env bash
# Avvia un Postgres locale usa-e-getta (porta 54329), ci carica Supabase finto + tutte le migrazioni.
# Funziona su Linux e su Mac (Homebrew). Uso: tests/db/avvia-db.sh   (stampa "pronto" alla fine)
#   tests/db/avvia-db.sh --bin      → stampa la cartella dei programmi di Postgres (usata dai test per trovare psql)
#   tests/db/avvia-db.sh --esiste   → esce con 0 se su questo computer c'è Postgres, altrimenti con 1
set -euo pipefail
RADICE="$(cd "$(dirname "$0")/../.." && pwd)"

# dove sta Postgres: PGBIN (se impostato), Linux (apt), Mac (Homebrew), oppure nel PATH
trova_postgres() {
  if [ -n "${PGBIN:-}" ] && [ -x "$PGBIN/initdb" ]; then echo "$PGBIN"; return 0; fi
  local d
  for d in $(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1) \
           "$(brew --prefix postgresql@16 2>/dev/null)/bin" /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin \
           "$(dirname "$(command -v initdb 2>/dev/null || echo /nonexistent/x)")"; do
    if [ -x "$d/initdb" ]; then echo "$d"; return 0; fi
  done
  return 1
}
if [ "${1:-}" = "--esiste" ]; then trova_postgres >/dev/null; exit $?; fi
if [ "${1:-}" = "--bin" ]; then trova_postgres; exit $?; fi   # stampa la cartella dei programmi di Postgres
PGBIN="$(trova_postgres)" || { echo "Postgres non trovato (Linux: apt install postgresql · Mac: brew install postgresql@16)" >&2; exit 1; }
export PATH="$PGBIN:$PATH"
DATI="${TMPDIR:-/tmp}/secret-santa-testdb"
SOCKET=/tmp   # cartella corta: i socket hanno un limite di lunghezza del percorso
PORTA=54329
# Postgres non parte come root: se siamo root (container) lo lancia l'utente "postgres".
# (niente elenchi vuoti: con "set -u" il bash 3.2 dei Mac li considera "non definiti")
come_postgres() { if [ "$(id -u)" = "0" ]; then runuser -u postgres -- "$@"; else "$@"; fi; }

if come_postgres "$PGBIN/pg_ctl" -D "$DATI" status >/dev/null 2>&1; then
  come_postgres "$PGBIN/pg_ctl" -D "$DATI" stop -m immediate >/dev/null
fi
# Supabase usa UTF-8: senza, le lettere accentate si leggono a byte e funzioni come la censura dei nomi sbagliano.
# Si prova la prima lingua UTF-8 che esiste su questo computer (Linux: C.UTF-8, Mac: en_US.UTF-8).
iniziato=""
for lingua in C.UTF-8 en_US.UTF-8; do
  rm -rf "$DATI"; mkdir -p "$DATI"; chown postgres "$DATI" 2>/dev/null || true
  if come_postgres "$PGBIN/initdb" -D "$DATI" -U postgres --auth=trust -E UTF8 --locale="$lingua" >/dev/null 2>&1; then iniziato="$lingua"; break; fi
done
[ -n "$iniziato" ] || { echo "Non riesco a creare il database di prova in UTF-8 (nessuna lingua UTF-8 disponibile)" >&2; exit 1; }
come_postgres "$PGBIN/pg_ctl" -D "$DATI" -o "-p $PORTA -k $SOCKET -c listen_addresses=''" -l "$DATI/log" -w start >/dev/null

PSQL=(psql -h "$SOCKET" -p "$PORTA" -U postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -c "create database prova" 
PSQL+=(-d prova)
"${PSQL[@]}" -f "$RADICE/tests/db/supabase-finto.sql"
for f in "$RADICE"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f" >/dev/null; done
# I tetti del sito (1000 posti, 1200 accessi) valgono anche qui: i test creano centinaia di gruppi e finirebbero "al completo".
# Nel database di prova si alzano; i test dei tetti li abbassano da soli per un momento (conImpostazione in tests/db/aiuti.ts).
"${PSQL[@]}" -c "update private.impostazioni set valore = 1000000 where chiave in ('posti_sito', 'accessi_sito')"
echo "pronto"
