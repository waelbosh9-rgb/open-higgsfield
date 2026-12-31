#!/bin/sh
# Container start. A mounted disk belongs to root, so it is handed to the app's
# own user before the app starts without root rights.
set -e
if [ -z "$CLIPS_PASSWORD" ]; then
  echo "CLIPS_PASSWORD is not set: /clips will stay closed." >&2
fi
mkdir -p "$CLIPS_DATA_DIR"
chown node:node "$CLIPS_DATA_DIR"
as_node="setpriv --reuid=node --regid=node --init-groups"
export HOME=/home/node
# Sites change often and an old yt-dlp stops working, so it is renewed on each
# start, in the background and without holding up the app.
$as_node /opt/yt-dlp/bin/pip install -q --no-cache-dir -U "yt-dlp[default]" >/dev/null 2>&1 &
exec $as_node node node_modules/next/dist/bin/next start -H 0.0.0.0 -p "${PORT:-3000}"
