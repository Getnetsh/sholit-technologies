#!/usr/bin/env bash
# Move every app on the Hostinger VPS from the old Gmail SMTP sender to info@sholit.com (Hostinger mail).
#
# Run it yourself so the mailbox password never leaves the server (nothing is shown while you type):
#   ssh -t root@2.25.240.19 /opt/mail/use-info-sholit.sh
# Options:
#   --check       only test the login and send a test message to the mailbox itself; change nothing
#   --no-restart  update the env files but leave running containers alone
#
# What it does:
#   1. logs in to smtp.hostinger.com as info@sholit.com and sends a test message (stops here on failure)
#   2. backs up each env file to /opt/mail/backups/<time>/ and rewrites only the mail lines
#      (host, user, password, sender); ports and TLS mode stay as they were (587 STARTTLS / 465 SSL)
#   3. recreates only the containers that still send through Gmail, pinned to the image they run now,
#      so no newer, undeployed build goes live by accident. A container whose image is gone is skipped
#      and picks up the change on its app's next deploy.
set -euo pipefail

ADDR=info@sholit.com
HOST=smtp.hostinger.com
OLD_HOST=smtp.gmail.com
MODE=all
case "${1:-}" in --check) MODE=check ;; --no-restart) MODE=files ;; "") ;; *) echo "Unknown option $1"; exit 2 ;; esac

# file | quoting (quote = KEY='value' for docker compose and shell; raw = KEY=value for docker run --env-file) | KEY=VALUE ...
# @PASS@ is replaced by the password.
FILES=(
  "/opt/sholit/.env|quote|SMTP_HOST=$HOST|SMTP_USERNAME=$ADDR|SMTP_PASSWORD=@PASS@|SHOLIT_EMAIL_FROM=Sholit Technologies <$ADDR>"
  "/opt/dagu/.env.production|quote|SMTP_HOST=$HOST|SMTP_USER=$ADDR|SMTP_PASS=@PASS@"
  "/opt/transport-connect/.env.production|quote|EMAIL_HOST=$HOST|EMAIL_USER=$ADDR|EMAIL_PASSWORD=@PASS@"
  "/opt/zsuite/.env|raw|SMTP_HOST=$HOST|SMTP_USER=$ADDR|SMTP_PASS=@PASS@"
  "/opt/yeneta/email.env|quote|SMTP_HOST=$HOST|SMTP_USER=$ADDR|SMTP_PASS=@PASS@|SMTP_FROM=$ADDR"
  "/opt/zerider/shared/env/user.env|quote|SMTP_HOST=$HOST|SMTP_USER=$ADDR|SMTP_PASS=@PASS@|SMTP_FROM=$ADDR"
  "/opt/zerider/shared/env/notification.env|quote|SMTP_HOST=$HOST|SMTP_USER=$ADDR|SMTP_PASS=@PASS@|SMTP_FROM=$ADDR"
)

if [ -t 0 ]; then
  read -r -s -p "Password for the $ADDR mailbox: " PASS; echo
else
  IFS= read -r PASS || true   # e.g.  pbpaste | ssh root@2.25.240.19 /opt/mail/use-info-sholit.sh
fi
# A copy often brings a space or line break at either end; drop those (they are never part of the password).
PASS="$(printf %s "$PASS" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
[ -n "$PASS" ] || { echo "No password given; nothing changed."; exit 1; }
# Some apps strip spaces from the password, and a single quote cannot sit inside KEY='value'.
if [[ "$PASS" =~ [[:space:]] || "$PASS" == *"'"* ]]; then
  echo "The password contains a space or a single quote, which some of the apps cannot read. Change it in hPanel and retry; nothing changed."
  exit 1
fi
export MAIL_PASS="$PASS"; unset PASS

echo "1/3 Logging in to $HOST as $ADDR and sending a test message to $ADDR ..."
python3 - "$HOST" "$ADDR" <<'PY'
import os, smtplib, ssl, sys
from email.message import EmailMessage
from email.utils import formatdate, make_msgid
host, addr = sys.argv[1], sys.argv[2]
msg = EmailMessage()
msg["From"] = f"Sholit Technologies <{addr}>"; msg["To"] = addr
msg["Subject"] = "Server mail test"; msg["Date"] = formatdate(); msg["Message-ID"] = make_msgid(domain="sholit.com")
msg.set_content("The VPS apps can send through this mailbox.")
try:
    with smtplib.SMTP_SSL(host, 465, timeout=20, context=ssl.create_default_context()) as s:
        s.login(addr, os.environ["MAIL_PASS"]); s.send_message(msg)
except smtplib.SMTPAuthenticationError:
    sys.exit("   Hostinger refused the login. Check the mailbox password in hPanel > Emails; nothing changed.")
except (smtplib.SMTPException, OSError) as e:
    sys.exit(f"   Could not send ({type(e).__name__}); nothing changed.")
print("   OK: login works and the test message was accepted.")
PY
[ "$MODE" = check ] && exit 0

# Containers to recreate: those whose environment still points at Gmail. Collected before the files change.
mapfile -t TARGETS < <(for c in $(docker ps --format '{{.Names}}'); do
  docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$c" | grep -F "$OLD_HOST" >/dev/null && echo "$c"; done)

STAMP=$(date -u +%Y%m%dT%H%M%SZ); BK=/opt/mail/backups/$STAMP
mkdir -p "$BK"; chmod 700 /opt/mail/backups "$BK"
echo "2/3 Updating env files (backups in $BK) ..."
for entry in "${FILES[@]}"; do
  IFS='|' read -r -a parts <<< "$entry"; f=${parts[0]}; q=${parts[1]}
  [ -f "$f" ] || { echo "   skip $f (not found)"; continue; }
  mkdir -p "$BK$(dirname "$f")"; cp -p "$f" "$BK$f"
  python3 - "$f" "$q" "${parts[@]:2}" <<'PY'
import os, re, sys
path, quoting, pairs = sys.argv[1], sys.argv[2], sys.argv[3:]
lines = open(path).read().splitlines()
for pair in pairs:
    key, value = pair.split("=", 1)
    value = value.replace("@PASS@", os.environ["MAIL_PASS"])
    line = f"{key}='{value}'" if quoting == "quote" else f"{key}={value}"
    hits = [i for i, l in enumerate(lines) if re.match(rf"\s*(export\s+)?{re.escape(key)}=", l)]
    if hits:
        lines[hits[0]] = line
        for i in reversed(hits[1:]): del lines[i]
    else:
        lines.append(line)
with open(path, "r+") as fh:   # same file, so owner and permissions stay
    fh.seek(0); fh.write("\n".join(lines) + "\n"); fh.truncate()
PY
  echo "   updated $f"
done
unset MAIL_PASS

if [ "$MODE" = files ]; then echo "Done (--no-restart): containers pick up the change when they are next recreated."; exit 0; fi

echo "3/3 Recreating containers that still send through Gmail ..."
declare -A SERVICES=()
for c in "${TARGETS[@]}"; do
  label() { docker inspect -f "{{index .Config.Labels \"$1\"}}" "$c"; }
  img=$(docker inspect -f '{{.Image}}' "$c")
  if ! docker image inspect "$img" >/dev/null 2>&1; then
    echo "   skip $c: its image is no longer on the server; the new settings apply at that app's next deploy"; continue
  fi
  proj=$(label com.docker.compose.project)
  if [ -z "$proj" ]; then
    if [ "$c" = zsuite ]; then /opt/zsuite/run.sh 2>&1 | sed 's/^/   /' || echo "   zsuite did not restart cleanly; see above"; else echo "   skip $c: not a compose container, restart it with its own script"; fi
    continue
  fi
  SERVICES[$proj]+="$(label com.docker.compose.service)=$img "
done

for proj in "${!SERVICES[@]}"; do
  ref=$(docker ps -q --filter "label=com.docker.compose.project=$proj" | head -1)
  label() { docker inspect -f "{{index .Config.Labels \"$1\"}}" "$ref"; }
  dir=$(label com.docker.compose.project.working_dir); files=$(label com.docker.compose.project.config_files)
  envf=$(label com.docker.compose.project.environment_file)
  pin=$(mktemp --suffix=.yml); echo "services:" > "$pin"; svcs=()
  for pair in ${SERVICES[$proj]}; do
    echo "  ${pair%%=*}: {image: \"${pair#*=}\", pull_policy: never}" >> "$pin"; svcs+=("${pair%%=*}")
  done
  args=(-p "$proj"); IFS=',' read -r -a cf <<< "$files"; for f in "${cf[@]}"; do args+=(-f "$f"); done
  args+=(-f "$pin"); IFS=',' read -r -a ef <<< "$envf"; for f in "${ef[@]}"; do args+=(--env-file "$f"); done
  echo "   $proj: ${svcs[*]}"
  (
    cd "$dir"
    [ "$proj" = dagu ] && [ -f /opt/dagu/.turn-secret ] && export TURN_SHARED_SECRET="$(cat /opt/dagu/.turn-secret)"
    docker compose "${args[@]}" up -d --no-build --no-deps "${svcs[@]}" 2>&1 | grep -vE "orphan containers" | sed 's/^/      /'
  ) || echo "      $proj did not recreate cleanly; see above (its env file is already updated)"
  rm -f "$pin"
done

sleep 20
echo
echo "Containers now:"
for c in "${TARGETS[@]}"; do
  s=$(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c" 2>/dev/null || echo missing)
  h=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$c" 2>/dev/null | grep -F "$HOST" >/dev/null && echo "uses $ADDR" || echo "still old settings")
  printf '   %-45s %-22s %s\n' "$c" "$s" "$h"
done
echo
echo "To undo: copy the files from $BK back into place and run this script's step 3 again (or each app's deploy)."
