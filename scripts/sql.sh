#!/usr/bin/env bash
# Executa SQL no projeto Supabase via Management API (uso administrativo).
# Uso: scripts/sql.sh arquivo.sql   |   echo "select 1" | scripts/sql.sh -
# Requer SUPABASE_ACCESS_TOKEN (token pessoal da Supabase) fora deste ambiente.
set -euo pipefail
REF="${SUPABASE_PROJECT_REF:-xcxfammzaepcbgqjnxpi}"
SRC="${1:--}"
python3 -c 'import json,sys;print(json.dumps({"query":open(sys.argv[1]).read() if sys.argv[1]!="-" else sys.stdin.read()}))' "$SRC" \
 | curl -sS -X POST "https://api.supabase.com/v1/projects/$REF/database/query" -H 'Content-Type: application/json' ${SUPABASE_ACCESS_TOKEN:+-H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN"} --data @-
echo
