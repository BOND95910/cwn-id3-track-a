#!/usr/bin/env bash
# capture.sh <prefix train|eval> [outdir] — screenshot the dashboard every 20 s as JPEG q70 1280px (<=150 KB);
# `capture.sh video <prefix> [outdir]` merges frames into <prefix>.mp4 with ffmpeg (1 fps).
# Env: DASH_URL (http://127.0.0.1:8765/) · INTERVAL (20) · MAX_FRAMES (180) · SCP_DEST (optional user@host:dir for copy-after-capture)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
if [ "${1:-}" = video ]; then
  P="${2:-train}"; D="${3:-frames}"
  exec ffmpeg -y -framerate 1 -i "$D/${P}_%04d.jpg" -vf scale=1280:-2 -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p "$D/../$P.mp4"
fi
P="${1:-train}"; D="${2:-frames}"; URL="${DASH_URL:-http://127.0.0.1:8765/}"; IV="${INTERVAL:-20}"; MAX="${MAX_FRAMES:-180}"
mkdir -p "$D"; n=$(ls "$D"/${P}_*.jpg 2>/dev/null | wc -l)
shot() { # $1 = out jpg
  local png; png="$(mktemp --suffix=.png)"
  if python3 -c 'import playwright' 2>/dev/null; then
    python3 - "$URL" "$png" <<'PY'
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width":1280,"height":720})
    pg.goto(sys.argv[1]); pg.wait_for_timeout(1500); pg.screenshot(path=sys.argv[2]); b.close()
PY
  else
    local c; c="$(command -v chromium || command -v chromium-browser || command -v google-chrome)"
    "$c" --headless --no-sandbox --disable-gpu --hide-scrollbars --window-size=1280,720 --virtual-time-budget=3000 --screenshot="$png" "$URL" >/dev/null 2>&1
  fi
  [ -s "$png" ] || { rm -f "$png"; return 1; }
  local q=70
  while :; do
    ffmpeg -y -loglevel error -i "$png" -vf scale=1280:-2 -q:v $(( (100-q)/3+2 )) "$1" 2>/dev/null || python3 -c "
from PIL import Image;Image.open('$png').convert('RGB').save('$1','JPEG',quality=$q)" || { rm -f "$png"; return 1; }
    [ "$(stat -c %s "$1")" -le 153600 ] || [ $q -le 40 ] && break
    q=$((q-10))
  done
  rm -f "$png"
}
while [ "$n" -lt "$MAX" ]; do
  t0=$(date +%s); out="$(printf '%s/%s_%04d.jpg' "$D" "$P" $((n+1)))"
  if shot "$out"; then
    n=$((n+1))
    [ -n "${SCP_DEST:-}" ] && scp -q "$out" "$SCP_DEST/" || true
  else echo "capture failed" >&2; fi
  s=$(( IV - ($(date +%s)-t0) )); [ $s -gt 0 ] && sleep $s
done
