#!/usr/bin/env sh
set -eu

# Tạo bản sao lưu PostgreSQL được mã hóa AES-256 (không lưu file SQL thô)
BACKUP_DIR="./backups"
mkdir -p "$BACKUP_DIR"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
OUT_FILE="${BACKUP_DIR}/actvn_evoting_${TIMESTAMP}.sql.enc"

if [ -z "${BACKUP_ENCRYPTION_KEY:-}" ]; then
  echo "ERROR: BACKUP_ENCRYPTION_KEY chưa được thiết lập." >&2
  exit 1
fi

pg_dump "$DATABASE_URL" --format=plain --no-owner \
  | openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -out "$OUT_FILE"

echo "Đã tạo bản sao lưu mã hóa: $OUT_FILE"
