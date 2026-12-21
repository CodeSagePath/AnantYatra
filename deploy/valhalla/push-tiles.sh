#!/usr/bin/env bash
# Usage: deploy/valhalla/push-tiles.sh ~/valhalla-build/<STAMP>/package
set -euo pipefail
PACKAGE="${1:?usage: push-tiles.sh <package-folder>}"
VPS="${ANANTYATRA_VPS:-vps1}"
STAMP="$(basename "$(dirname "$PACKAGE")")"
HERE="$(cd "$(dirname "$0")" && pwd)"

rsync -a --partial --progress "$PACKAGE/" "$VPS:valhalla-data/custom_files-$STAMP/"
rsync -a "$HERE/probes.txt" "$HERE/image.txt" "$HERE/run-probes.sh" "$HERE/swap-tiles.sh" "$HERE/rollback-tiles.sh" "$VPS:valhalla-data/bin/"
ssh "$VPS" "valhalla-data/bin/swap-tiles.sh custom_files-$STAMP"

