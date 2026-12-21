#!/usr/bin/env bash
# Usage: run-probes.sh <port> <probes.txt>  → exit 0 only if every probe returns 200
set -uo pipefail
PORT="$1"; FILE="$2"; FAILED=0

probe() {
  local from="$2" to="$3"
  curl -s -o /dev/null -w "%{http_code}" -m 30 "http://localhost:$PORT/route" -H 'Content-Type: application/json' \
    -d "{\"locations\":[{\"lat\":${from%,*},\"lon\":${from#*,}},{\"lat\":${to%,*},\"lon\":${to#*,}}],\"costing\":\"auto\"}"
}

while read -r name from to; do
  case "$name" in ''|'#'*) continue ;; esac
  code="$(probe "$name" "$from" "$to")"
  printf '%-22s %s\n' "$name" "$code"
  [ "$code" = "200" ] || FAILED=1
done < "$FILE"
exit $FAILED

