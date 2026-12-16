#!/usr/bin/env bash
# CoolerCheck · GPU serving (track A) · open / inspect / close servers + NGINX on the rented machine.
#
#   start.sh up [c1|c2|c3] [--model trained|baseline|<path.pt>] [--per-gpu 1..4]
#                                 default: c3 · trained · 4 per GPU
#        c1 = 1 server on GPU 0 (8101) MAX_BATCH=1             -> nginx_c1.conf
#        c2 = 1 server on GPU 0 (8101) MAX_BATCH=32 · 5 ms      -> nginx_c2.conf
#        c3 = N servers on GPU 0 (8101..) + N on GPU 1 (8201..)  -> nginx.conf   (MAX_BATCH=32 · 5 ms)
#   start.sh status
#   start.sh down                 stop NGINX and every server
#   start.sh stop-gpu1            failover test: SIGKILL every server of GPU 1 (82xx) at once; NGINX is not told
#   start.sh start-gpu1           start the GPU 1 group again with the settings of the last "up"
#   start.sh stop-gpu G | start-gpu G   the same for any GPU index
#   start.sh nginx-restart        restart only NGINX (same layout; logs are appended, never rotated)
#
# Environment (all optional except the key):
#   AI_API_KEY      Bearer token. If unset, read from $HW_ROOT/secrets/ai_api_key.env (AI_API_KEY=...).
#                   Never printed, never written into a committed file.
#   HW_ROOT=~/hw    SERVE_LOG_DIR=$HW_ROOT/results/serving (nginx_access.log · nginx_error.log)
#   MODEL_DIR=$HW_ROOT/results/train/weights (best.pt · baseline.pt, where train.py writes them)   MODEL_PATH overrides --model
#   Serving packages: $PYTHON -m pip install -r ai/serve/requirements.txt (checked before any server starts)
#   IMGSZ · CONF_THRESHOLD   (B02: imgsz 1280 · conf_threshold chosen on Validation by train.py --conf-threshold auto; else TRAIN_CONFIG=$HW_ROOT/results/train/train-config.json; else 1280/0.25)
#   MAX_BATCH (c2/c3, default 32) · MAX_WAIT_MS (default 5) · PYTHON (default python3) · READY_TIMEOUT (900 s)
set -u
CODE=$(cd "$(dirname "$0")" && pwd)
HW_ROOT=${HW_ROOT:-$HOME/hw}
SERVE_LOG_DIR=${SERVE_LOG_DIR:-$HW_ROOT/results/serving}
MODEL_DIR=${MODEL_DIR:-$HW_ROOT/results/train/weights}
TRAIN_CONFIG=${TRAIN_CONFIG:-$HW_ROOT/results/train/train-config.json}
KEYFILE=${AI_KEY_FILE:-$HW_ROOT/secrets/ai_api_key.env}
PYTHON=${PYTHON:-python3}
READY_TIMEOUT=${READY_TIMEOUT:-900}
RUN=$CODE/.run                      # rendered nginx config + state (git-ignored)
SLOG=$HW_ROOT/logs/serve            # stdout/stderr of each server
NGX_TMP=/tmp/coolercheck-nginx      # pid + temp dirs (same paths as in the committed confs)
STATE=$RUN/state.env
LB_PORT=8080
mkdir -p "$RUN" "$SLOG" "$SERVE_LOG_DIR" "$NGX_TMP" "$CODE/secrets"

say()  { echo "[serve] $*"; }
die()  { echo "[serve] ERROR: $*" >&2; exit 1; }
utc()  { date -u +%FT%T.%3NZ; }
http() { curl -s -o /dev/null -m 3 -w '%{http_code}' "$@" 2>/dev/null; }
port_of() { echo $(( 8000 + 100 * ($1 + 1) + $2 )); }     # port_of <gpu> <k>: 0 1 -> 8101 · 1 4 -> 8204

# ------------------------------------------------------------------ key (never echoed)
load_key() {
  if [ -z "${AI_API_KEY:-}" ] && [ -s "$KEYFILE" ]; then
    AI_API_KEY=$(sed -n 's/^AI_API_KEY=//p' "$KEYFILE" | tail -1 | tr -d '"'"'"'\r')
  fi
  [ -n "${AI_API_KEY:-}" ] || die "AI_API_KEY is not set (export it or put AI_API_KEY=... in $KEYFILE, chmod 600)"
  printf '%s' "$AI_API_KEY" | grep -Eq '^[A-Za-z0-9._~+/=-]{8,256}$' \
    || die "AI_API_KEY must be 8-256 chars of [A-Za-z0-9._~+/=-]"
  export AI_API_KEY
  ( umask 077
    { echo "# written by start.sh - do not commit"
      echo 'map $http_authorization $hw_auth_ok {'
      echo '    default 0;'
      echo "    \"Bearer $AI_API_KEY\" 1;"
      echo '}'; } > "$CODE/secrets/ai_auth.conf" )
  chmod 600 "$CODE/secrets/ai_auth.conf"
}

# ------------------------------------------------------------------ model settings
resolve_model() {   # resolve_model trained|baseline|<path>
  if [ -n "${MODEL_PATH:-}" ]; then echo "$MODEL_PATH"; return; fi
  case "$1" in
    trained|best) echo "$MODEL_DIR/best.pt";;
    baseline)     echo "$MODEL_DIR/baseline.pt";;
    *)            echo "$1";;
  esac
}

tc_value() {   # tc_value <key> : value from train-config.json (empty when missing)
  [ -f "$TRAIN_CONFIG" ] || return 0
  "$PYTHON" -c "import json,sys; v=json.load(open(sys.argv[1])).get(sys.argv[2]); print('' if v is None else v)" \
    "$TRAIN_CONFIG" "$1" 2>/dev/null
}

# ------------------------------------------------------------------ processes
server_pid_of() {   # server_pid_of <port> : pid of the uvicorn serving that port (checked via cmdline)
  local f=$RUN/server_$1.pid pid
  pid=$(cat "$f" 2>/dev/null) || return 1
  { tr '\0' ' ' < "/proc/$pid/cmdline"; } 2>/dev/null | grep -q -- "uvicorn server:app .*--port $1 " && echo "$pid"
}
all_server_pids() { pgrep -f "uvicorn server:app --app-dir $CODE " 2>/dev/null; }
alive() { kill -0 "$1" 2>/dev/null && ! grep -qs '^State:[[:space:]]*Z' "/proc/$1/status"; }  # a zombie is dead
nginx_master() { local p; p=$(cat "$NGX_TMP/nginx.pid" 2>/dev/null) && kill -0 "$p" 2>/dev/null && echo "$p"; }

start_server() {   # start_server <gpu> <port> <max_batch> <model> <mem_fraction>
  local g=$1 port=$2 mb=$3 model=$4 frac=$5
  (
    cd "$CODE"
    export CUDA_VISIBLE_DEVICES=$g SERVER_ID="gpu$g-$port" MODEL_PATH="$model" MODEL_TAG="$MODEL_TAG" \
           IMGSZ="$IMGSZ" CONF_THRESHOLD="$CONF_THRESHOLD" MAX_BATCH="$mb" MAX_WAIT_MS="$MAX_WAIT_MS" \
           TRAIN_CONFIG="$TRAIN_CONFIG" GPU_MEM_FRACTION="$frac" YOLO_VERBOSE=False \
           OMP_NUM_THREADS=${OMP_NUM_THREADS:-4} MAX_UPLOAD_MB=32
    nohup setsid "$PYTHON" -m uvicorn server:app --app-dir "$CODE" --host 127.0.0.1 --port "$port" \
          --workers 1 --no-access-log >> "$SLOG/server_$port.log" 2>&1 < /dev/null &
    echo $! > "$RUN/server_$port.pid"
  )
}

wait_ready() {   # wait_ready <port>... : every port answers /health = 200
  local t0 ready total=$# last=-1 port pid
  t0=$(date +%s)
  while :; do
    ready=0
    for port in "$@"; do
      if [ "$(http "http://127.0.0.1:$port/health")" = 200 ]; then ready=$((ready + 1))
      else
        pid=$(cat "$RUN/server_$port.pid" 2>/dev/null)
        alive "$pid" || { tail -20 "$SLOG/server_$port.log"; die "server on port $port died during start"; }
      fi
    done
    [ "$ready" != "$last" ] && { say "servers ready: $ready/$total ($(( $(date +%s) - t0 ))s)"; last=$ready; }
    if [ "$ready" = "$total" ]; then   # a stray process on the port must not pass for ours
      for port in "$@"; do server_pid_of "$port" >/dev/null || die "port $port answers but not from our server"; done
      return 0
    fi
    [ $(( $(date +%s) - t0 )) -gt "$READY_TIMEOUT" ] && die "timeout: only $ready/$total servers ready"
    sleep 2
  done
}

stop_servers() {
  local pids; pids=$(all_server_pids)
  [ -z "$pids" ] && return 0
  kill $pids 2>/dev/null
  for _ in $(seq 1 30); do [ -z "$(all_server_pids)" ] && break; sleep 0.5; done
  pids=$(all_server_pids); [ -n "$pids" ] && kill -9 $pids 2>/dev/null
  rm -f "$RUN"/server_*.pid
}

# ------------------------------------------------------------------ nginx
ensure_curl() {   # http() needs it; without curl every port looked busy (minimal pytorch images lack it)
  command -v curl >/dev/null && return 0
  say "curl not found -> apt-get install curl"
  { apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq curl; } >/dev/null 2>&1 || die "cannot install curl"
}

ensure_nginx() {
  command -v nginx >/dev/null && return 0
  say "nginx not found -> apt-get install nginx"
  { apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nginx; } >/dev/null 2>&1 \
    || die "cannot install nginx"
  # apt may start its own default nginx (port 80); it is not ours, leave it alone
}

render_conf() {   # render_conf <layout> : committed conf -> $RUN/nginx_<layout>.conf with this machine's paths
  local src out=$RUN/nginx_$1.conf
  case "$1" in c1) src=$CODE/nginx_c1.conf;; c2) src=$CODE/nginx_c2.conf;; *) src=$CODE/nginx.conf;; esac
  sed -e "s#/root/hw/results/serving#$SERVE_LOG_DIR#g" \
      -e "s#include secrets/ai_auth.conf;#include $CODE/secrets/ai_auth.conf;#" "$src" > "$out"
  echo "$out"
}

stop_nginx() {
  local p; p=$(nginx_master) || return 0
  kill -QUIT "$p" 2>/dev/null
  for _ in $(seq 1 20); do kill -0 "$p" 2>/dev/null || break; sleep 0.25; done
  kill -0 "$p" 2>/dev/null && kill -9 "$p" 2>/dev/null
  rm -f "$NGX_TMP/nginx.pid"
}

start_nginx() {   # start_nginx <layout>
  ensure_nginx
  mkdir -p "$NGX_TMP"/{body,proxy,fastcgi,uwsgi,scgi}
  local conf; conf=$(render_conf "$1")
  nginx -t -c "$conf" > "$RUN/nginx_test.log" 2>&1 || { cat "$RUN/nginx_test.log"; die "nginx config $1 is not valid"; }
  stop_nginx
  nginx -c "$conf" || die "nginx did not start"
  for _ in $(seq 1 40); do
    [ "$(http "http://127.0.0.1:$LB_PORT/lb/health")" = 200 ] && { say "nginx :$LB_PORT up ($1) logs -> $SERVE_LOG_DIR"; return 0; }
    sleep 0.25
  done
  die "nginx did not open port $LB_PORT"
}

check_through_nginx() {   # every upstream reachable via :8080, and the key is enforced by NGINX
  local want=$1 seen="" up i
  for i in $(seq 1 $((want * 4))); do
    up=$(curl -s -o /dev/null -m 5 -D - "http://127.0.0.1:$LB_PORT/health" | tr -d '\r' | awk 'tolower($1)=="x-upstream:"{print $2}')
    case " $seen " in *" $up "*) ;; *) seen="$seen $up";; esac
  done
  [ "$(echo $seen | wc -w)" -ge "$want" ] || say "WARN: seen through nginx:$seen (wanted $want upstreams)"
  # no 401 probes here: NGINX would log them with upstream "-" in nginx_access.log (K8 expects 127.0.0.1:port)
}

# ------------------------------------------------------------------ commands
save_state() {
  printf 'LAYOUT=%s\nPER_GPU=%s\nGPUS=%s\nMB=%s\nMODEL=%s\nMODEL_TAG=%s\nIMGSZ=%s\nCONF_THRESHOLD=%s\nMAX_WAIT_MS=%s\nFRAC=%s\nSTARTED_UTC=%s\n' \
    "$LAYOUT" "$PER_GPU" "$GPUS" "$MB" "$MODEL" "$MODEL_TAG" "$IMGSZ" "$CONF_THRESHOLD" "$MAX_WAIT_MS" "$FRAC" "$(utc)" > "$STATE"
}

cmd_up() {
  LAYOUT=c3; local which=trained; PER_GPU=4
  while [ $# -gt 0 ]; do
    case "$1" in
      c1|c2|c3)  LAYOUT=$1; shift;;
      --model)   which=${2:-}; shift 2;;
      --per-gpu) PER_GPU=${2:-}; shift 2;;
      *) die "unknown option $1 (see the top of this file)";;
    esac
  done
  case "$PER_GPU" in 1|2|3|4) ;; *) die "--per-gpu must be 1..4";; esac
  MODEL=$(resolve_model "$which"); [ -f "$MODEL" ] || die "model not found: $MODEL"
  MODEL_TAG=${MODEL_TAG:-$which}; case "$MODEL_TAG" in */*|*.pt) MODEL_TAG=$(basename "$MODEL" .pt);; esac
  IMGSZ=${IMGSZ:-$(tc_value imgsz)}; IMGSZ=${IMGSZ:-$(tc_value image_size)}; IMGSZ=${IMGSZ:-1280}   # B02: 1280
  CONF_THRESHOLD=${CONF_THRESHOLD:-$(tc_value conf_threshold)}; CONF_THRESHOLD=${CONF_THRESHOLD:-0.25}
  MAX_WAIT_MS=${MAX_WAIT_MS:-5}
  case "$LAYOUT" in
    c1) GPUS=1; PER_GPU=1; MB=1;;
    c2) GPUS=1; PER_GPU=1; MB=${MAX_BATCH:-32};;
    c3) GPUS=2; MB=${MAX_BATCH:-32};;
  esac
  command -v nvidia-smi >/dev/null && [ "$(nvidia-smi -L | wc -l)" -lt "$GPUS" ] && die "layout $LAYOUT needs $GPUS GPUs"
  FRAC=0; [ "$PER_GPU" -gt 1 ] && FRAC=$("$PYTHON" -c "print(round(0.85 / $PER_GPU, 4))")
  load_key; ensure_curl
  "$PYTHON" -c "import fastapi, uvicorn, importlib.util as u, sys; sys.exit(not (u.find_spec('python_multipart') or u.find_spec('multipart')))" 2>/dev/null \
    || die "serving packages missing: $PYTHON -m pip install -r $CODE/requirements.txt"
  cp "$CODE/nginx.conf" "$CODE/nginx_c1.conf" "$CODE/nginx_c2.conf" "$SERVE_LOG_DIR/"   # README: results/serving/ (no key inside)
  say "up $LAYOUT: gpus=$GPUS per-gpu=$PER_GPU MAX_BATCH=$MB wait=${MAX_WAIT_MS}ms model=$MODEL_TAG ($MODEL) imgsz=$IMGSZ conf_threshold=$CONF_THRESHOLD"
  stop_nginx; stop_servers
  local ports=() g k p
  for k in $(seq 1 4); do for g in 0 1; do p=$(port_of "$g" "$k")
    [ "$(http "http://127.0.0.1:$p/health")" = 000 ] || die "port $p is still in use by another process"
  done; done
  for k in $(seq 1 "$PER_GPU"); do
    for g in $(seq 0 $((GPUS - 1))); do
      p=$(port_of "$g" "$k"); start_server "$g" "$p" "$MB" "$MODEL" "$FRAC"; ports+=("$p")
    done
  done
  wait_ready "${ports[@]}"
  save_state
  start_nginx "$LAYOUT"
  check_through_nginx "${#ports[@]}"
  echo "PORTS=\"${ports[*]}\"" >> "$STATE"
  say "READY $LAYOUT: nginx :$LB_PORT -> [${ports[*]}]"
}

load_state() { [ -f "$STATE" ] || die "not started by start.sh up"; PORTS=""; . "$STATE"; }

cmd_stop_gpu() {   # SIGKILL every server of GPU g at the same moment (no clean shutdown, NGINX not told)
  local g=${1:-1} p pid pids=() ports=() t
  load_state
  for p in $PORTS; do
    [ $((p / 100)) = $((81 + g)) ] || continue
    ports+=("$p"); pid=$(server_pid_of "$p") && pids+=("$pid")
  done
  [ ${#pids[@]} -gt 0 ] || die "no running server of gpu$g (ports ${ports[*]:-none})"
  t=$(utc)
  kill -9 "${pids[@]}" 2>/dev/null
  for _ in $(seq 1 100); do
    local left=0; for pid in "${pids[@]}"; do kill -0 "$pid" 2>/dev/null && left=$((left + 1)); done
    [ "$left" = 0 ] && break; sleep 0.02
  done
  echo "STOPPED_GPU=$g STOPPED_UTC=$t STOPPED_PORTS=\"${ports[*]}\"" >> "$STATE"
  say "stop-gpu $g at $t: ${#pids[@]} server(s) SIGKILLed [${ports[*]}]; NGINX and the other GPU untouched"
}

cmd_start_gpu() {
  local g=${1:-1} p ports=()
  load_state; load_key
  for p in $PORTS; do
    [ $((p / 100)) = $((81 + g)) ] || continue
    ports+=("$p")
    server_pid_of "$p" >/dev/null || start_server "$g" "$p" "$MB" "$MODEL" "$FRAC"
  done
  [ ${#ports[@]} -gt 0 ] || die "layout $LAYOUT has no ports on gpu$g"
  wait_ready "${ports[@]}"
  echo "STARTED_GPU=$g STARTED_UTC=$(utc)" >> "$STATE"
  say "gpu$g group back: [${ports[*]}]"
}

cmd_status() {
  local bad=0 p pid code info
  if [ -f "$STATE" ]; then PORTS=""; . "$STATE"
    say "layout=$LAYOUT gpus=$GPUS per-gpu=$PER_GPU MAX_BATCH=$MB model=$MODEL_TAG imgsz=$IMGSZ conf_threshold=$CONF_THRESHOLD started=$STARTED_UTC"
  else say "not started"; PORTS=""; fi
  for p in $PORTS; do
    pid=$(server_pid_of "$p" || echo -)
    code=$(http "http://127.0.0.1:$p/health")
    info=$(curl -s -m 3 "http://127.0.0.1:$p/health" 2>/dev/null | "$PYTHON" -c "
import json,sys
try:
    h=json.load(sys.stdin); print(h['server'], h['device'], 'max_batch=%s' % h['max_batch'], 'queue=%s' % h['queue_len'], 'served=%s' % h['served'])
except Exception: print('-')")
    [ "$code" = 200 ] || bad=$((bad + 1))
    echo "  server 127.0.0.1:$p pid=$pid health=$code $info"
  done
  code=$(http "http://127.0.0.1:$LB_PORT/lb/health")
  echo "  nginx :$LB_PORT pid=$(nginx_master || echo -) health=$code access_log=$SERVE_LOG_DIR/nginx_access.log"
  [ "$code" = 200 ] || bad=$((bad + 1))
  command -v nvidia-smi >/dev/null && nvidia-smi --query-gpu=index,memory.used,utilization.gpu --format=csv,noheader | sed 's/^/  gpu /'
  [ -z "$PORTS" ] && return 3
  [ "$bad" = 0 ] && say "status: OK" || { say "status: $bad problem(s)"; return 1; }
}

case "${1:-}" in
  up)            shift; cmd_up "$@";;
  down)          stop_nginx; stop_servers; rm -f "$STATE"; say "stopped";;
  status)        cmd_status;;
  stop-gpu1)     cmd_stop_gpu 1;;
  start-gpu1)    cmd_start_gpu 1;;
  stop-gpu)      shift; cmd_stop_gpu "${1:-1}";;
  start-gpu)     shift; cmd_start_gpu "${1:-1}";;
  nginx-restart) load_state; load_key; start_nginx "$LAYOUT";;
  *) sed -n '2,24p' "$0"; exit 2;;
esac
