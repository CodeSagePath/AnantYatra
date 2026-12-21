#!/usr/bin/env bash
# Safe online copy of the SQLite DB (works while the API is running), keeps 14 local copies,
# then copies off the server if an rclone remote is configured.
set -euo pipefail

DB_FILE="${DB_FILE:?set DB_FILE to the absolute path of the .db file}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/anantyatra}"
REMOTE="${RCLONE_REMOTE:-}"          # e.g. r2-anantyatra:anantyatra-backups
KEEP_DAYS="${KEEP_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="$BACKUP_DIR/anantyatra-$STAMP.db"

sqlite3 "$DB_FILE" ".backup '$TARGET'"
sqlite3 "$TARGET" "PRAGMA integrity_check;" | grep -qx "ok"
gzip "$TARGET"

find "$BACKUP_DIR" -name 'anantyatra-*.db.gz' -mtime +"$KEEP_DAYS" -delete

if [ -n "$REMOTE" ]; then
  rclone copy "$TARGET.gz" "$REMOTE/" --s3-no-check-bucket
fi
echo "backup ok: $TARGET.gz ($(du -h "$TARGET.gz" | cut -f1))"

