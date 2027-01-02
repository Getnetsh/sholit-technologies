#!/usr/bin/env bash
set -euo pipefail

# Deploy the Sholit site to the shared Hostinger VPS used by other Sholit products.
# Usage: scripts/deploy-hostinger.sh [user@host]
#   Owner:        scripts/deploy-hostinger.sh                       (root@2.25.240.19)
#   Contributor:  scripts/deploy-hostinger.sh deploy@2.25.240.19    (key-only user in the docker group)
# Override SHOLIT_SITE_URL when using a different domain.
DEPLOY_HOST="${1:-${DEPLOY_HOST:-root@2.25.240.19}}"
SHOLIT_SITE_URL="${SHOLIT_SITE_URL:-https://sholit.com}"
REMOTE_ROOT="${REMOTE_ROOT:-/opt/sholit}"
WEB_BIND_PORT="${WEB_BIND_PORT:-3033}"
API_BIND_PORT="${API_BIND_PORT:-3034}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [[ ! "$SHOLIT_SITE_URL" =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?$ ]]; then
  echo "SHOLIT_SITE_URL must be an HTTPS origin, such as https://sholit.com" >&2
  exit 2
fi
if [[ ! "$WEB_BIND_PORT" =~ ^[0-9]{2,5}$ || ! "$API_BIND_PORT" =~ ^[0-9]{2,5}$ ]]; then
  echo "WEB_BIND_PORT and API_BIND_PORT must be valid port numbers." >&2
  exit 2
fi

echo "Preparing $DEPLOY_HOST:$REMOTE_ROOT"
ssh "$DEPLOY_HOST" "mkdir -p '$REMOTE_ROOT/src'"
rsync -az --delete --no-owner --no-group \
  --exclude .git --exclude .DS_Store --exclude node_modules --exclude .next \
  --exclude .venv --exclude __pycache__ --exclude .pytest_cache \
  --exclude 'apps/api/sholit.db' --exclude 'apps/api/*.db' \
  "$ROOT/" "$DEPLOY_HOST:$REMOTE_ROOT/src/"

ssh "$DEPLOY_HOST" "REMOTE_ROOT='$REMOTE_ROOT' SHOLIT_SITE_URL='$SHOLIT_SITE_URL' WEB_BIND_PORT='$WEB_BIND_PORT' API_BIND_PORT='$API_BIND_PORT' bash -s" <<'REMOTE'
set -euo pipefail
cd "$REMOTE_ROOT/src"
IS_ROOT=false; [[ "$(id -u)" = 0 ]] && IS_ROOT=true
if [[ ! -f "$REMOTE_ROOT/.env" ]]; then
  if ! $IS_ROOT; then echo "$REMOTE_ROOT/.env is missing; the server owner must deploy once as root." >&2; exit 1; fi
  install -m 600 /dev/null "$REMOTE_ROOT/.env"
fi
upsert() {
  local key="$1" value="$2"
  # Only root may change .env; the deploy user can read it but only proceeds when it is already correct.
  grep -qx "${key}=${value}" "$REMOTE_ROOT/.env" && return 0
  if ! $IS_ROOT; then
    echo "$REMOTE_ROOT/.env needs ${key}=${value}; ask the server owner to deploy as root." >&2
    exit 1
  fi
  if grep -q "^${key}=" "$REMOTE_ROOT/.env"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "$REMOTE_ROOT/.env"
  else
    printf '%s=%s\n' "$key" "$value" >> "$REMOTE_ROOT/.env"
  fi
}
upsert SHOLIT_SITE_URL "$SHOLIT_SITE_URL"
upsert WEB_BIND_PORT "$WEB_BIND_PORT"
upsert API_BIND_PORT "$API_BIND_PORT"
upsert SHOLIT_APPLICATION_NOTIFICATION_TO "info@sholit.com"
upsert SHOLIT_NOTIFICATION_TO "info@sholit.com"
# Only require ClamAV malware scanning when a private CLAMAV_HOST scanner is configured.
if grep -Eq '^CLAMAV_HOST=.+' "$REMOTE_ROOT/.env"; then
  upsert RESUME_SCAN_REQUIRED true
else
  upsert RESUME_SCAN_REQUIRED false
fi
# Back up the live database with SQLite's online backup API before replacing the containers.
mkdir -p "$REMOTE_ROOT/backups"
if docker ps --format '{{.Names}}' | grep -qx sholit-api-1; then
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  docker exec sholit-api-1 python -c "import sqlite3; s=sqlite3.connect('/data/sholit.db'); d=sqlite3.connect('/data/pre-deploy-backup.db'); s.backup(d); d.close(); s.close()"
  docker cp sholit-api-1:/data/pre-deploy-backup.db "$REMOTE_ROOT/backups/sholit-$stamp.db"
  docker exec sholit-api-1 rm -f /data/pre-deploy-backup.db
  chmod 600 "$REMOTE_ROOT/backups/sholit-$stamp.db"
  echo "Database backed up to $REMOTE_ROOT/backups/sholit-$stamp.db"
  ls -1t "$REMOTE_ROOT"/backups/sholit-*.db 2>/dev/null | tail -n +31 | xargs -r rm -f
fi
# Read server-only settings (email credentials etc.) from the .env kept outside the synced source.
docker compose --env-file "$REMOTE_ROOT/.env" --parallel 1 -p sholit up -d --build --remove-orphans
for attempt in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:"$API_BIND_PORT"/ready >/dev/null \
    && curl -fsS http://127.0.0.1:"$WEB_BIND_PORT"/ >/dev/null; then
    echo "Sholit containers are healthy."
    # After a root deploy, hand the app back to the deploy user so both can deploy in turn.
    if $IS_ROOT && id deploy >/dev/null 2>&1; then
      chown deploy:deploy "$REMOTE_ROOT"
      chmod 750 "$REMOTE_ROOT"
      chown -R deploy:deploy "$REMOTE_ROOT/src" "$REMOTE_ROOT/backups"
      chmod 700 "$REMOTE_ROOT/backups"
      chown root:deploy "$REMOTE_ROOT/.env"
      chmod 640 "$REMOTE_ROOT/.env"
    fi
    exit 0
  fi
  sleep 2
done
docker compose -p sholit ps
docker compose -p sholit logs --tail 60
exit 1
REMOTE

echo "Adding the HTTPS route to the shared Caddy server"
scp -q "$ROOT/deploy/hostinger-caddy-block.caddy" "$DEPLOY_HOST:/tmp/sholit-site.caddy"
ssh "$DEPLOY_HOST" "REMOTE_ROOT='$REMOTE_ROOT' bash -s" <<'REMOTE'
set -euo pipefail
CADDYFILE=/opt/dagu/infrastructure/docker/Caddyfile
CADDY_CONTAINER=dagu-caddy-1
# Ask the Caddy container first: the non-root deploy user cannot read $CADDYFILE directly.
if docker exec "$CADDY_CONTAINER" grep -Eq '(^|[, ])sholit\.com([, {]|$)' /etc/caddy/Caddyfile 2>/dev/null; then
  echo "A sholit.com Caddy site is already configured; leaving the shared proxy unchanged."
  rm -f /tmp/sholit-site.caddy
  exit 0
fi
if [[ ! -w "$CADDYFILE" ]]; then
  echo "sholit.com is not in the shared Caddy config yet, and only root can add it. Ask the server owner to deploy as root." >&2
  exit 1
fi
stamp=$(date -u +%Y%m%dT%H%M%SZ)
cp -p "$CADDYFILE" "$CADDYFILE.bak-sholit-$stamp"
cat "$CADDYFILE" /tmp/sholit-site.caddy > /tmp/Caddyfile.sholit-candidate
docker cp /tmp/Caddyfile.sholit-candidate "$CADDY_CONTAINER:/tmp/Caddyfile.sholit-candidate"
if ! docker exec "$CADDY_CONTAINER" caddy validate --config /tmp/Caddyfile.sholit-candidate --adapter caddyfile; then
  echo "Caddy validation failed; the live configuration was not changed." >&2
  exit 1
fi
cat /tmp/Caddyfile.sholit-candidate > "$CADDYFILE"
if ! docker exec "$CADDY_CONTAINER" caddy reload --config /tmp/Caddyfile.sholit-candidate --adapter caddyfile; then
  cp "$CADDYFILE.bak-sholit-$stamp" "$CADDYFILE"
  docker cp "$CADDYFILE" "$CADDY_CONTAINER:/tmp/Caddyfile.sholit-candidate"
  docker exec "$CADDY_CONTAINER" caddy reload --config /tmp/Caddyfile.sholit-candidate --adapter caddyfile || true
  echo "Caddy reload failed; restored the previous configuration." >&2
  exit 1
fi
rm -f /tmp/sholit-site.caddy /tmp/Caddyfile.sholit-candidate
docker exec "$CADDY_CONTAINER" rm -f /tmp/Caddyfile.sholit-candidate
echo "Caddy route installed (backup: $CADDYFILE.bak-sholit-$stamp)."
REMOTE

echo "Checking the public HTTPS site"
for attempt in $(seq 1 12); do
  if curl --fail --silent --output /dev/null --write-out 'HTTPS %{http_code}\n' "$SHOLIT_SITE_URL/"; then
    exit 0
  fi
  sleep 5
done
echo "The site is healthy on the VPS, but its public HTTPS check did not pass." >&2
exit 1
