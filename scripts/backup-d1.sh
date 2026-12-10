#!/usr/bin/env bash
set -euo pipefail

DB_NAME="${1:-bukty-db}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql"

mkdir -p "${BACKUP_DIR}"

echo "Exporting Cloudflare D1 database '${DB_NAME}' to '${OUT_FILE}'..."
npx wrangler d1 export "${DB_NAME}" --remote --output="${OUT_FILE}"
echo "Backup completed: ${OUT_FILE}"
