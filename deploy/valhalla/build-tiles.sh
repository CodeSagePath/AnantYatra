#!/usr/bin/env bash
# Usage: deploy/valhalla/build-tiles.sh   → prints the package folder and the snapshot id
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
IMAGE="$(grep -v '^\s*#' "$HERE/image.txt" | tr -d '[:space:]')"
STAMP="$(date +%Y%m%d)"
WORK="$HOME/valhalla-build/$STAMP"

if [[ "$IMAGE" == *"<digest>"* ]] || [ -z "$IMAGE" ]; then
  echo "Set your pinned Valhalla image digest in $HERE/image.txt first." >&2
  exit 1
fi

read_regions() { grep -vE '^\s*(#|$)' "$HERE/regions.txt" | awk '{print tolower($1), $2}'; }

file_md5() {
  if command -v md5 >/dev/null 2>&1; then
    md5 -q "$1"
  else
    md5sum "$1" | awk '{print $1}'
  fi
}

download_all() {
  mkdir -p "$WORK/pbf"
  read_regions | while read -r code url; do
    curl -fL --retry 3 -o "$WORK/pbf/$code.osm.pbf" "$url"
    [ "$(file_md5 "$WORK/pbf/$code.osm.pbf")" = "$(curl -fsL "$url.md5" | awk '{print $1}')" ] \
      || { echo "checksum mismatch: $code" >&2; exit 1; }
    echo "downloaded $code"
  done
}

build_tiles() {
  mkdir -p "$WORK/custom_files"
  osmium merge "$WORK"/pbf/*.osm.pbf -o "$WORK/custom_files/merged.osm.pbf" --overwrite
  docker run --rm --platform linux/arm64 \
    -e serve_tiles=False -e force_rebuild=True -e use_tiles_ignore_pbf=False \
    -e build_admins=True -e build_time_zones=True -e build_elevation=False -e server_threads=6 \
    -v "$WORK/custom_files":/custom_files "$IMAGE"
  python3 "$HERE/patch-limits.py" "$WORK/custom_files"
}

write_build_env() {
  local codes; codes="$(read_regions | awk '{print $1}' | paste -sd, -)"
  printf 'ROUTING_SNAPSHOT_ID="geofabrik-%s-%s"\nROUTING_COVERAGE="%s"\nOSM_DATA_SOURCE_URIS="%s"\n' \
    "$(echo "$codes" | tr ',' '-')" "$STAMP" "$codes" "$(read_regions | awk '{print $2}' | paste -sd' ' -)" \
    > "$WORK/package/anantyatra-build.env"
}

package_tiles() {
  rsync -a --delete --exclude '*.osm.pbf' --exclude 'valhalla_tiles/' "$WORK/custom_files/" "$WORK/package/"
  write_build_env
}

rehearse() {
  docker rm -f valhalla_rehearsal >/dev/null 2>&1 || true
  docker run -d --rm --platform linux/arm64 --name valhalla_rehearsal -p 127.0.0.1:5006:8002 \
    --cpus=1 --memory=3g -e server_threads=1 -e use_tiles_ignore_pbf=True \
    -v "$WORK/package":/custom_files "$IMAGE" >/dev/null
  sleep 25
  local result=0
  "$HERE/run-probes.sh" 5006 "$HERE/probes.txt" || result=$?
  docker stop valhalla_rehearsal >/dev/null
  return $result
}

download_all
build_tiles
package_tiles
rehearse
du -sh "$WORK/package"
echo "PACKAGE=$WORK/package"
cat "$WORK/package/anantyatra-build.env"

