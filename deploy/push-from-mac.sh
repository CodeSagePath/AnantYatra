#!/usr/bin/env bash
# Copies the project to VPS1 (no git needed) and runs the matching update script there.
# Usage: deploy/push-from-mac.sh backend|frontend|both
set -euo pipefail

TARGET="${1:?usage: push-from-mac.sh backend|frontend|both}"
VPS="${ANANTYATRA_VPS:-vps1}"                         # an entry in ~/.ssh/config
REMOTE_DIR="${ANANTYATRA_DIR:-/home/codesagepath/AnantYatra-master}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

sync_tree() {
  rsync -az --delete \
    --exclude node_modules --exclude dist --exclude '.env*' --exclude 'logs/' \
    --exclude '*.db' --exclude '*.db-journal' --exclude custom_files --exclude '.git' \
    --exclude 'server/db/' --exclude 'ai/models/' --exclude '.venv/' \
    "$ROOT/" "$VPS:$REMOTE_DIR/"
}

sync_tree
case "$TARGET" in
  backend)  ssh "$VPS" "cd $REMOTE_DIR && SKIP_PULL=1 ./backend-update.sh" ;;
  frontend) ssh "$VPS" "cd $REMOTE_DIR && SKIP_PULL=1 ./frontend-update.sh" ;;
  both)     ssh "$VPS" "cd $REMOTE_DIR && SKIP_PULL=1 ./backend-update.sh && SKIP_PULL=1 ./frontend-update.sh" ;;
  *) echo "unknown target: $TARGET" >&2; exit 1 ;;
esac

