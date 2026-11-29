#!/usr/bin/env bash
set -euo pipefail

# Deploy the Sholit site to the shared Hostinger VPS used by other Sholit products.
# Override DEPLOY_HOST and SHOLIT_SITE_URL when using a different server or domain.
DEPLOY_HOST="${DEPLOY_HOST:-root@2.25.240.19}"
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
ssh "$DEPLOY_HOST" "mkdir -p '$REMOTE_ROOT/src' && chmod 750 '$REMOTE_ROOT'"
rsync -az --delete \
  --exclude .git --exclude .DS_Store --exclude node_modules --exclude .next \
  --exclude .venv --exclude __pycache__ --exclude .pytest_cache \
  --exclude 'apps/api/sholit.db' --exclude 'apps/api/*.db' \
  "$ROOT/" "$DEPLOY_HOST:$REMOTE_ROOT/src/"

ssh "$DEPLOY_HOST" "REMOTE_ROOT='$REMOTE_ROOT' SHOLIT_SITE_URL='$SHOLIT_SITE_URL' WEB_BIND_PORT='$WEB_BIND_PORT' API_BIND_PORT='$API_BIND_PORT' bash -s" <<'REMOTE'
set -euo pipefail
cd "$REMOTE_ROOT/src"
if [[ ! -f "$REMOTE_ROOT/.env" ]]; then
  install -m 600 /dev/null "$REMOTE_ROOT/.env"
else
  chmod 600 "$REMOTE_ROOT/.env"
fi
upsert() {
  local key="$1" value="$2"
  if grep -q "^${key}=" "$REMOTE_ROOT/.env"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "$REMOTE_ROOT/.env"
  else
    printf '%s=%s\n' "$key" "$value" >> "$REMOTE_ROOT/.env"
  fi
}
upsert SHOLIT_SITE_URL "$SHOLIT_SITE_URL"
upsert WEB_BIND_PORT "$WEB_BIND_PORT"
upsert API_BIND_PORT "$API_BIND_PORT"
# Keep resume uploads fail-closed until a private malware scanner is configured.
upsert RESUME_SCAN_REQUIRED true
# Read server-only settings (email credentials etc.) from the .env kept outside the synced source.
docker compose --env-file "$REMOTE_ROOT/.env" --parallel 1 -p sholit up -d --build --remove-orphans
for attempt in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:"$API_BIND_PORT"/ready >/dev/null \
    && curl -fsS http://127.0.0.1:"$WEB_BIND_PORT"/ >/dev/null; then
    echo "Sholit containers are healthy."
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
if grep -Eq '(^|[, ])sholit\.com([, {]|$)' "$CADDYFILE"; then
  echo "A sholit.com Caddy site is already configured; leaving the shared proxy unchanged."
  exit 0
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
