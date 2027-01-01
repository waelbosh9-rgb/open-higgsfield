#!/bin/bash
# Turns a fresh Ubuntu server into the clip studio, with https. Made for the
# Oracle Cloud Always Free server, and given as its cloud-init script:
#
#   #!/bin/bash
#   export CLIPS_PASSWORD='a long password'
#   curl -fsSL <address of this file> | bash
#
# Running it again updates the studio. Videos and logins in /srv/clips stay.
set -euo pipefail
exec > >(tee -a /var/log/clip-studio.log) 2>&1

REPO="${CLIPS_REPO:-https://github.com/waelbosh9-rgb/open-higgsfield.git}"
BRANCH="${CLIPS_BRANCH:-claude/practical-keller-b8vboi}"
ROOT=/srv/clips
mkdir -p "$ROOT/data"

# The password is kept for updates, readable by the administrator only.
if [ -n "${CLIPS_PASSWORD:-}" ]; then
  if [ "${#CLIPS_PASSWORD}" -lt 12 ]; then
    echo "The password needs at least 12 characters." >&2
    exit 1
  fi
  (umask 077 && printf 'CLIPS_PASSWORD=%s\n' "$CLIPS_PASSWORD" > "$ROOT/env")
elif [ ! -s "$ROOT/env" ]; then
  echo "Set CLIPS_PASSWORD first." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y git curl ca-certificates unattended-upgrades
command -v docker >/dev/null || apt-get install -y docker.io
systemctl enable --now docker

# Oracle's Ubuntu refuses web visitors by default. Only these two are let in.
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT
done
if command -v netfilter-persistent >/dev/null; then netfilter-persistent save; fi

# sslip.io gives every address a name for free, which https needs.
IP="${CLIPS_IP:-$(curl -4fsS --retry 5 https://api.ipify.org)}"
NAME="${CLIPS_DOMAIN:-${IP//./-}.sslip.io}"

rm -rf "$ROOT/app"
git clone --depth 1 --branch "$BRANCH" "$REPO" "$ROOT/app"
docker build -t clip-studio "$ROOT/app"
docker network inspect clips >/dev/null 2>&1 || docker network create clips
docker rm -f clip-studio clip-web >/dev/null 2>&1 || true
docker run -d --name clip-studio --network clips --restart unless-stopped \
  --env-file "$ROOT/env" -e "CLIPS_PUBLIC_URL=https://$NAME" -v "$ROOT/data:/data" clip-studio
docker run -d --name clip-web --network clips --restart unless-stopped -p 80:80 -p 443:443 \
  -v "$ROOT/web:/data" caddy:2 caddy reverse-proxy --from "$NAME" --to clip-studio:3000
docker image prune -f >/dev/null

# Sites change often, so the link reader is renewed every night.
cat > /etc/cron.d/clip-studio <<'CRON'
17 4 * * * root docker exec -u node clip-studio /opt/yt-dlp/bin/pip install -q --no-cache-dir -U "yt-dlp[default]" >/dev/null 2>&1
CRON

for _ in $(seq 60); do
  if docker exec clip-studio node -e 'fetch("http://127.0.0.1:3000/api/clips/health").then((r)=>process.exit(r.ok?0:1),()=>process.exit(1))'; then
    echo "READY: https://$NAME/clips"
    exit 0
  fi
  sleep 2
done
echo "The studio did not start. See: docker logs clip-studio" >&2
exit 1
