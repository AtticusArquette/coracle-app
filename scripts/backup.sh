#!/usr/bin/env bash
# Encrypted backup of Coracle: a Postgres dump plus .env, encrypted to a gpg PUBLIC key,
# so the machine making the backup can't read it back.
#
# Usage (from the repo root): ./scripts/backup.sh
# Needs: BACKUP_KEY (the gpg key fingerprint) in .env or the environment, and that public
# key in this machine's keyring. Output: $BACKUP_DEST/coracle-<UTC time>.tar.gz.gpg
set -euo pipefail
umask 077  # every file this script makes is readable by its owner only

cd "$(dirname "$0")/.."
# Read BACKUP_KEY / BACKUP_DEST from .env if they aren't already set.
if [[ -f .env ]]; then
  BACKUP_KEY="${BACKUP_KEY:-$(grep -E '^BACKUP_KEY=' .env | cut -d= -f2- || true)}"
fi
: "${BACKUP_KEY:?set BACKUP_KEY (gpg fingerprint) in .env}"
BACKUP_DEST="${BACKUP_DEST:-./backups}"
mkdir -p "$BACKUP_DEST"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT  # the unencrypted files never outlive the script

echo "==> dumping Postgres"
# -T: no terminal, so the dump streams cleanly. --clean: restore replaces what's there.
docker compose exec -T db pg_dump -U coracle -d coracle --clean --if-exists > "$work/coracle.sql"
cp .env "$work/env"

echo "==> encrypting to $BACKUP_KEY"
out="$BACKUP_DEST/coracle-$stamp.tar.gz.gpg"
tar -C "$work" -czf - coracle.sql env \
  | gpg --batch --yes --encrypt --recipient "$BACKUP_KEY" --output "$out"

echo "==> wrote $out ($(du -h "$out" | cut -f1))"
echo "Restore test: gpg -d $out | tar -tzf -   (needs the PRIVATE key)"
