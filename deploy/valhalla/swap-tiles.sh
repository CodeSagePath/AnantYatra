#!/usr/bin/env bash
# Usage: swap-tiles.sh custom_files-YYYYMMDD
set -euo pipefail
DATA="$HOME/valhalla-data"; BIN="$DATA/bin"; NEW="${1:?usage: swap-tiles.sh custom_files-YYYYMMDD}"
NEW="${NEW%/}"; NEW="${NEW##*/}"
ENV_FILE="${ANANTYATRA_ENV:-$HOME/AnantYatra-master/server/.env}"
IMAGE="$(grep -v '^\s*#' "$BIN/image.txt" | tr -d '[:space:]')"
KEEP=2

if [[ "$IMAGE" == *"<digest>"* ]] || [ -z "$IMAGE" ]; then
  echo "Set your pinned Valhalla image digest in $BIN/image.txt first." >&2
  exit 1
fi

available_mb() { free -m | awk '/^Mem:/{print $7}'; }
free_disk_mb() { df -Pm "$DATA" | awk 'NR==2{print $4}'; }

run_valhalla() {   # name port folder
  docker run -d --name "$1" -p "127.0.0.1:$2:8002" --cpus=1 --memory=3g --memory-swap=3g \
    --restart unless-stopped -e server_threads=1 -e use_tiles_ignore_pbf=True \
    -v "$DATA/$3":/custom_files "$IMAGE" >/dev/null
}

check_candidate() {
  [ "$(available_mb)" -ge 3500 ] || { echo "low RAM: skipping side-by-side check"; return 0; }
  docker rm -f valhalla_candidate >/dev/null 2>&1 || true
  run_valhalla valhalla_candidate 5006 "$NEW"; sleep 25
  local result=0
  "$BIN/run-probes.sh" 5006 "$BIN/probes.txt" || result=$?
  docker rm -f valhalla_candidate >/dev/null
  return $result
}

switch_to() {
  ln -sfn "$1" "$DATA/current"
  docker rm -f valhalla_routing >/dev/null 2>&1 || true
  run_valhalla valhalla_routing 5005 "$1"; sleep 25
}

apply_build_env() {
  local key value
  [ -f "$DATA/$NEW/anantyatra-build.env" ] || { echo "no anantyatra-build.env: .env unchanged"; return 0; }
  while IFS='=' read -r key value; do
    [ -n "$key" ] || continue
    if grep -q "^$key=" "$ENV_FILE"; then sed -i "s|^$key=.*|$key=$value|" "$ENV_FILE"; else echo "$key=$value" >> "$ENV_FILE"; fi
  done < "$DATA/$NEW/anantyatra-build.env"
  pm2 restart anantyatra-api --update-env >/dev/null && echo "API restarted with $(grep ^ROUTING_SNAPSHOT_ID "$ENV_FILE")"
}

prune_old() {
  local current previous
  current="$(readlink "$DATA/current")"; previous="$(cat "$DATA/previous" 2>/dev/null || true)"
  ls -1d "$DATA"/custom_files-* | xargs -n1 basename | sort -r | tail -n +$((KEEP + 1)) | while read -r old; do
    [ "$old" = "$current" ] || [ "$old" = "$previous" ] || { rm -rf "${DATA:?}/$old"; echo "removed $old"; }
  done
}

[ -d "$DATA/$NEW" ] || { echo "no such folder: $DATA/$NEW" >&2; exit 1; }
[ "$(free_disk_mb)" -ge 5000 ] || { echo "less than 5 GB free disk: aborting" >&2; exit 1; }
OLD="$(readlink "$DATA/current" 2>/dev/null || true)"
[ "$OLD" != "$NEW" ] || { echo "$NEW is already current"; exit 0; }

check_candidate || { echo "NEW TILES FAILED the probes. Nothing changed." >&2; exit 1; }
switch_to "$NEW"
if ! "$BIN/run-probes.sh" 5005 "$BIN/probes.txt"; then
  echo "probes failed after switch: rolling back to $OLD" >&2
  [ -n "$OLD" ] && switch_to "$OLD"
  exit 1
fi
[ -z "$OLD" ] || echo "$OLD" > "$DATA/previous"   # only after the new folder passed, so a failed swap keeps the old rollback target
apply_build_env
prune_old
echo "OK: now serving $NEW (previous: ${OLD:-none})"

