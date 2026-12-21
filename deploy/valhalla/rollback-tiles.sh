#!/usr/bin/env bash
set -euo pipefail
DATA="$HOME/valhalla-data"
PREVIOUS="$(cat "$DATA/previous" 2>/dev/null || true)"
[ -n "$PREVIOUS" ] && [ -d "$DATA/$PREVIOUS" ] || { echo "no previous version recorded" >&2; exit 1; }
CURRENT="$(readlink "$DATA/current")"
"$DATA/bin/swap-tiles.sh" "$PREVIOUS" && echo "$CURRENT" > "$DATA/previous"

