#!/usr/bin/env python3
"""CoolerCheck · track A · hidden-set measurement, load generator, failover, summary (block B11).

Runs ON the rented machine. Every request goes to NGINX at http://127.0.0.1:8080 (layout c1/c2/c3
from ai/serve/start.sh). Hidden-set images are never sent anywhere else: the target host must be a
loopback address (127.0.0.1 / localhost / ::1), so the images cannot leave the machine.
Needs only the Python standard library. The API key is read from env AI_API_KEY or
~/hw/secrets/ai_api_key.env (line AI_API_KEY=...). It is never printed or written to a file.

Subcommands
  order      print ORDER (sha256(f"{NONCE}:{id}") ascending over manifest.csv ids)
  eval       C2 · one request per item in ORDER, 4 at a time, no retry ->
             ~/hw/results/quality/{baseline_predictions|predictions}.jsonl
  capacity   C3 · ladder 1,2,4,8,16,32,48,64,96,128,192,256 · closed loop, think time 0 ·
             level = warm-up 10 s + measured 60 s · stops after 2 failing levels in a row ->
             appends ~/hw/results/serving/loadgen_raw.jsonl, rewrites summary.json
  failover   C4 · N_f = max(1, floor(capacity(c3) * 0.5)) users for 90 s · at second 30 runs
             `ai/serve/start.sh stop-gpu1` · after second 90 runs `start-gpu1` ->
             failover_timeline.json + rows config="failover" in loadgen_raw.jsonl + summary.json
  summary    recompute summary.json from loadgen_raw.jsonl (+ failover_timeline.json) only
  sample     write a fake hidden_eval/ (small PNGs + manifest.csv) for runs without a GPU
  fake-nginx a loopback stand-in for NGINX + 8 upstreams (X-Request-Id, X-Upstream, hw access log,
             passive failover, 502 for in-flight requests of a stopped group) for runs without a GPU

Typical run on the rented machine (phase file + start.sh as in README / ai/serve/start.sh)
  echo eval > ~/hw/PHASE
  bash ai/serve/start.sh up c3 --model baseline && python3 ai/loadgen/loadgen.py eval --model baseline
  bash ai/serve/start.sh up c3 --model trained  && python3 ai/loadgen/loadgen.py eval --model trained
  echo load > ~/hw/PHASE
  bash ai/serve/start.sh up c1 && python3 ai/loadgen/loadgen.py capacity --config c1
  bash ai/serve/start.sh up c2 && python3 ai/loadgen/loadgen.py capacity --config c2
  bash ai/serve/start.sh up c3 && python3 ai/loadgen/loadgen.py capacity --config c3
  echo failover > ~/hw/PHASE
  python3 ai/loadgen/loadgen.py failover

Run without a GPU (example data)
  python3 ai/loadgen/loadgen.py sample --out /tmp/cc/hidden_eval --count 40
  python3 ai/loadgen/loadgen.py fake-nginx --port 18080 --log-dir /tmp/cc/results/serving \
          --down-file /tmp/cc/down &
  export HW_ROOT=/tmp/cc AI_API_KEY=dev-key-123
  python3 ai/loadgen/loadgen.py eval --model trained --port 18080
  python3 ai/loadgen/loadgen.py capacity --config c3 --port 18080 --ladder 1,2,4 --warmup 2 --measure 5
  python3 ai/loadgen/loadgen.py failover --port 18080 --duration 12 --stop-at 4 \
          --stop-cmd "touch /tmp/cc/down" --restart-cmd "rm -f /tmp/cc/down"
  (--warmup/--measure/--duration/--stop-at other than 10/60/90/30 are for these dry runs only)

Definitions (README "การวัด Serving", the same ones hw_checker uses)
  counted request of a level : t_start in [level_start + 10 s, level_start + 70 s)
  error                      : HTTP status != 200 · timeout (60 s) · cannot connect
  error rate                 : counted errors / counted requests * 100
  p95                        : nearest rank over counted successes, xs[ceil(0.95 * len) - 1]
  throughput                 : counted successes / 60
  pass                       : p95 <= 1000 ms and error rate < 1 %   (compared as integers)
  capacity                   : largest N that passed, using the FIRST run of each level; 0 if none
  failover buckets           : t_start - t0 in [0,30) · [30,40) · [40,90); a request that started
                               before second 30 and had not ended when the upstreams were stopped
                               is counted in [30,40)
  All times are UTC ISO 8601 with milliseconds; latency_ms is computed from those rounded strings,
  so a recomputation from loadgen_raw.jsonl gives exactly the same numbers.
"""
import argparse
import asyncio
import csv
import gzip
import hashlib
import ipaddress
import json
import math
import multiprocessing as mp
import os
import random
import re
import resource
import shlex
import shutil
import socket
import struct
import subprocess
import sys
import time
import uuid
import zlib
from collections import defaultdict
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(HERE))                       # .../app
START_SH = os.path.join(APP, "ai", "serve", "start.sh")
SERVE_STATE = os.path.join(APP, "ai", "serve", ".run", "state.env")

NONCE_DEFAULT = "omhr9xwcstrx"
TAG_DEFAULT = "hw-3a-omhr9x"
LADDER = [1, 2, 4, 8, 16, 32, 48, 64, 96, 128, 192, 256]
SLO_P95_MS = 1000
SLO_ERR_PCT = 1
WARMUP_S = 10
MEASURE_S = 60
TIMEOUT_S = 60.0
FAILOVER_S = 90
FAILOVER_STOP_AT = 30
FAILOVER_BUCKETS = ((0, 30), (30, 40), (40, 90))
GPU1_PORTS = (8201, 8202, 8203, 8204)
EVAL_CONCURRENCY = 4
CLASSES = ("cola", "fanta", "sprite")
CLS_MAP = {"coca-cola": "cola", "cocacola": "cola", "coca_cola": "cola", "cola": "cola", "coke": "cola",
           "fanta": "fanta", "sprite": "sprite"}
BOUNDARY = "----coolercheckB11x7Qm2"
IMG_EXT = (".jpg", ".jpeg", ".png", ".JPG", ".JPEG", ".PNG")


def say(*a):
    print(*a, flush=True)


def die(msg):
    print(f"loadgen: {msg}", file=sys.stderr, flush=True)
    sys.exit(2)


# =====================================================================================
# time · ids · paths
# =====================================================================================
def now_ms():
    return int(time.time() * 1000)


def iso_ms(ms):
    if ms is None:
        return None
    return datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + f"{ms % 1000:03d}Z"


def parse_iso_ms(s):
    if s is None:
        return None
    s = s.strip()
    m = re.match(r"^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:?\d{2})?$", s)
    if not m:
        raise ValueError(f"bad UTC time: {s!r}")
    base = datetime.strptime(f"{m.group(1)}T{m.group(2)}", "%Y-%m-%dT%H:%M:%S")
    tz = m.group(4)
    off = 0
    if tz and tz != "Z":
        sign = -1 if tz[0] == "-" else 1
        hh, mm = int(tz[1:3]), int(tz[-2:])
        off = sign * (hh * 3600 + mm * 60)
    sec = int(base.replace(tzinfo=timezone.utc).timestamp()) - off
    frac = (m.group(3) or "0").ljust(3, "0")[:3]
    return sec * 1000 + int(frac)


def hw_root():
    return os.path.expanduser(os.environ.get("HW_ROOT", "~/hw"))


def compute_order(ids, nonce):
    return sorted(ids, key=lambda i: hashlib.sha256(f"{nonce}:{i}".encode()).hexdigest())


def read_manifest(path):
    ids, sha = [], {}
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            i = (row.get("id") or "").strip()
            if not i:
                continue
            if i in sha:
                die(f"duplicate id {i} in {path}")
            ids.append(i)
            sha[i] = (row.get("sha256") or "").strip().lower()
    if not ids:
        die(f"no ids in {path}")
    return ids, sha


def find_manifest(hidden_dir, manifest):
    for p in ([manifest] if manifest else []) + [os.path.join(hidden_dir, "manifest.csv"),
                                                  os.path.join(os.path.dirname(hidden_dir.rstrip("/")), "manifest.csv")]:
        if p and os.path.isfile(p):
            return p
    die(f"manifest.csv not found (looked in {hidden_dir} and its parent; use --manifest)")


def find_image(hidden_dir, i):
    for ext in IMG_EXT:
        p = os.path.join(hidden_dir, i + ext)
        if os.path.isfile(p):
            return p
    p = os.path.join(hidden_dir, i)
    if os.path.isfile(p):
        return p
    return None


def load_items(args, load_bytes=True):
    """[(id, path, bytes, content_type)] in ORDER. Checks sha256 against manifest.csv."""
    hidden = os.path.expanduser(args.hidden_dir or os.path.join(hw_root(), "hidden_eval"))
    man = find_manifest(hidden, args.manifest)
    ids, sha = read_manifest(man)
    order = compute_order(ids, args.nonce)
    items, bad = [], []
    for i in order:
        p = find_image(hidden, i)
        if p is None:
            bad.append(f"{i}: file missing")
            continue
        data = b""
        if load_bytes:
            with open(p, "rb") as fh:
                data = fh.read()
            if sha[i] and hashlib.sha256(data).hexdigest() != sha[i]:
                bad.append(f"{i}: sha256 differs from manifest")
                continue
        ctype = "image/png" if p.lower().endswith(".png") else "image/jpeg"
        items.append((i, p, data, ctype))
    if bad:
        die(f"{len(bad)} item(s) of {man} unusable: " + "; ".join(bad[:5]))
    return items, man


def check_target(host):
    """Hidden images may only go to NGINX on this machine."""
    if host == "localhost":
        return
    try:
        if ipaddress.ip_address(host).is_loopback:
            return
    except ValueError:
        pass
    die(f"--host {host} refused: the hidden set may only be sent to NGINX on this machine (127.0.0.1)")


def read_key(path):
    key = os.environ.get("AI_API_KEY") or os.environ.get("API_KEY") or ""
    if not key:
        p = os.path.expanduser(path)
        if os.path.isfile(p):
            with open(p, encoding="utf-8") as fh:
                for line in fh:
                    line = line.strip()
                    if line.startswith("export "):
                        line = line[7:]
                    if line.startswith("AI_API_KEY="):
                        key = line.split("=", 1)[1].strip().strip("'\"")
    if not key:
        die(f"AI_API_KEY not set (export it or put AI_API_KEY=... in {path})")
    return key


def raise_nofile():
    try:
        soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
        want = hard if hard != resource.RLIM_INFINITY else 65536
        if soft < want:
            resource.setrlimit(resource.RLIMIT_NOFILE, (want, hard))
    except (ValueError, OSError):
        pass


# =====================================================================================
# HTTP/1.1 client (keep-alive, one connection per simulated user)
# =====================================================================================
def build_request(host, port, key, item_id, data, ctype, filename):
    body = (f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="{filename}"\r\n'
            f"Content-Type: {ctype}\r\n\r\n").encode() + data + f"\r\n--{BOUNDARY}--\r\n".encode()
    head = (f"POST /v1/detect HTTP/1.1\r\nHost: {host}:{port}\r\nAuthorization: Bearer {key}\r\n"
            f"User-Agent: coolercheck-loadgen\r\nAccept: application/json\r\n"
            f"Content-Type: multipart/form-data; boundary={BOUNDARY}\r\nContent-Length: {len(body)}\r\n\r\n").encode()
    return head + body


class Closed(Exception):
    pass


class Conn:
    def __init__(self, host, port):
        self.host, self.port = host, port
        self.reader = self.writer = None
        self.used = 0

    async def open(self):
        self.reader, self.writer = await asyncio.open_connection(self.host, self.port, limit=1 << 20)
        sock = self.writer.get_extra_info("socket")
        if sock is not None:
            sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        self.used = 0

    def close(self):
        if self.writer is not None:
            try:
                self.writer.transport.abort()
            except Exception:
                pass
        self.reader = self.writer = None

    async def exchange(self, req, want_body, marks):
        """Send req, read one response. marks['first'] = ms of the first response byte."""
        if self.writer is None:
            await self.open()
        self.used += 1
        self.writer.write(req)
        await self.writer.drain()
        first = await self.reader.read(1)
        if not first:
            raise Closed("connection closed before any response byte")
        marks["first"] = now_ms()
        head = first + await self.reader.readuntil(b"\r\n\r\n")
        lines = head.decode("latin-1").split("\r\n")
        parts = lines[0].split(" ", 2)
        if len(parts) < 2 or not parts[0].startswith("HTTP/"):
            raise Closed(f"bad status line {lines[0][:60]!r}")
        status = int(parts[1])
        headers = {}
        for ln in lines[1:]:
            if ":" in ln:
                k, v = ln.split(":", 1)
                headers[k.strip().lower()] = v.strip()
        body = b""
        if "chunked" in headers.get("transfer-encoding", "").lower():
            chunks = []
            while True:
                size = int((await self.reader.readuntil(b"\r\n")).split(b";")[0].strip(), 16)
                if size == 0:
                    while (await self.reader.readuntil(b"\r\n")) != b"\r\n":
                        pass
                    break
                chunks.append(await self.reader.readexactly(size))
                await self.reader.readexactly(2)
            body = b"".join(chunks)
        elif "content-length" in headers:
            body = await self.reader.readexactly(int(headers["content-length"]))
        elif status not in (204, 304):
            body = await self.reader.read()
            headers["connection"] = "close"
        if headers.get("connection", "").lower() == "close":
            self.close()
        return status, headers, (body if want_body else b"")


async def do_request(conn, req, timeout, want_body=False):
    """One request with the README error rules. Returns a dict with ms timestamps."""
    t_start = now_ms()
    marks = {"first": None}
    status, headers, body, error = 0, {}, b"", None
    for attempt in (1, 2):
        reused = conn.writer is not None and conn.used > 0
        try:
            remaining = timeout - (now_ms() - t_start) / 1000
            status, headers, body = await asyncio.wait_for(conn.exchange(req, want_body, marks), remaining)
            error = None if status == 200 else f"http {status}"
            break
        except asyncio.TimeoutError:
            conn.close()
            status, error = 0, f"timeout {timeout:g}s"
            break
        except (Closed, ConnectionError, asyncio.IncompleteReadError, asyncio.LimitOverrunError, OSError) as exc:
            conn.close()
            if attempt == 1 and reused and marks["first"] is None and isinstance(
                    exc, (Closed, ConnectionResetError, BrokenPipeError, asyncio.IncompleteReadError)):
                # the server dropped an idle keep-alive connection before reading the request
                # (NGINX never saw it, nothing is logged) -> open a new one and send at once
                t_start = now_ms()
                continue
            status = 0 if marks["first"] is None else status
            error = f"{'connect' if marks['first'] is None else 'read'}: {type(exc).__name__}: {str(exc)[:120]}"
            break
    return {"t_start": t_start, "t_first": marks["first"], "t_end": now_ms(), "status": status,
            "request_id": headers.get("x-request-id") or None, "x_upstream": headers.get("x-upstream") or None,
            "error": error, "body": body}


# =====================================================================================
# load: simulated users in worker processes
# =====================================================================================
_ITEMS = []          # [(id, request bytes)] in ORDER, built before fork (shared copy-on-write)


async def user_loop(u, host, port, t_begin_ms, t_stop_ms, timeout, recs):
    await asyncio.sleep(max(0.0, (t_begin_ms - now_ms()) / 1000))
    conn, j, L = Conn(host, port), 0, len(_ITEMS)
    while now_ms() < t_stop_ms:
        item_id, req = _ITEMS[(u + j) % L]
        r = await do_request(conn, req, timeout)
        recs.append((u, item_id, r["t_start"], r["t_first"], r["t_end"], r["status"],
                     r["request_id"], r["x_upstream"], r["error"]))
        j += 1
    conn.close()


def worker_main(pipe, users, host, port, t_begin_ms, t_stop_ms, timeout):
    raise_nofile()
    try:
        import uvloop  # optional
        uvloop.install()
    except Exception:
        pass
    recs = []

    async def main():
        await asyncio.gather(*(user_loop(u, host, port, t_begin_ms, t_stop_ms, timeout, recs) for u in users))

    try:
        asyncio.run(main())
        pipe.send(("ok", recs))
    except BaseException as exc:  # report, never hang the parent
        pipe.send(("err", f"{type(exc).__name__}: {exc}", recs))
    pipe.close()


def run_level(n, host, port, timeout, seconds, procs, event=None):
    """Run n closed-loop users for `seconds` (no new request after that; started ones finish).
    event = (at_seconds, callable) is called in the parent at level_start + at_seconds.
    Returns (level_start_ms, records)."""
    procs = max(1, min(procs or min(8, math.ceil(n / 32)), n, os.cpu_count() or 1))
    groups = [list(range(k, n, procs)) for k in range(procs)]
    t_begin = now_ms() + 1000 + 50 * procs                  # all workers are up before users start
    t_stop = t_begin + int(seconds * 1000)
    ctx = mp.get_context("fork")
    pipes, workers = [], []
    for g in groups:
        a, b = ctx.Pipe(duplex=False)
        w = ctx.Process(target=worker_main, args=(b, g, host, port, t_begin, t_stop, timeout), daemon=True)
        w.start()
        b.close()
        pipes.append(a)
        workers.append(w)
    event_out = None
    if event is not None:
        at, fn = event
        time.sleep(max(0.0, (t_begin + int(at * 1000) - now_ms()) / 1000))
        event_out = fn()
    recs, errs = [], []
    for a, w in zip(pipes, workers):
        try:
            msg = a.recv()
        except EOFError:
            msg = ("err", f"worker {w.pid} died", [])
        if msg[0] == "ok":
            recs.extend(msg[1])
        else:
            errs.append(msg[1])
            recs.extend(msg[2])
        w.join()
    if errs:
        say(f"  WARNING load worker problem: {errs[0]}")
    recs.sort(key=lambda r: (r[2], r[0]))
    return t_begin, recs, event_out


def prepare_items(args):
    items, man = load_items(args)
    key = read_key(args.key_file)
    global _ITEMS
    _ITEMS = [(i, build_request(args.host, args.port, key, i, data, ct, os.path.basename(p)))
              for (i, p, data, ct) in items]
    return items, man


def to_rows(recs, tag, config, n, run, level_start):
    for (u, item_id, ts, tf, te, st, rid, xu, err) in recs:
        ts_s, te_s = iso_ms(ts), iso_ms(te)
        yield {"tag": tag, "config": config, "n": n, "run": run, "user": u, "item_id": item_id,
               "level_start": iso_ms(level_start), "t_start": ts_s, "t_first": iso_ms(tf), "t_end": te_s,
               "latency_ms": (parse_iso_ms(te_s) - parse_iso_ms(ts_s)) if (err is None and te_s) else None,
               "status": st, "request_id": rid, "x_upstream": xu, "error": err}


def append_rows(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    k = 0
    with open(path, "a", encoding="utf-8") as fh:
        for r in rows:
            fh.write(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n")
            k += 1
        fh.flush()
        os.fsync(fh.fileno())
    return k


def read_jsonl(path):
    rows = []
    if not os.path.exists(path) and os.path.exists(path + ".gz"):
        path = path + ".gz"
    if not os.path.exists(path):
        return rows
    op = gzip.open if path.endswith(".gz") else open
    with op(path, "rt", encoding="utf-8") as fh:
        for ln, line in enumerate(fh, 1):
            line = line.strip()
            if line:
                try:
                    rows.append(json.loads(line))
                except json.JSONDecodeError:
                    say(f"  WARNING {path}:{ln} is not JSON, skipped")
    return rows


def existing_runs(raw_path):
    """{(config, n): set(level_start)} already present in loadgen_raw.jsonl."""
    seen = defaultdict(set)
    for r in read_jsonl(raw_path):
        seen[(r.get("config"), r.get("n"))].add(r.get("level_start"))
    return seen


# =====================================================================================
# statistics (only from loadgen_raw.jsonl rows)
# =====================================================================================
def nearest_rank(sorted_xs, q_pct):
    if not sorted_xs:
        return None
    k = (q_pct * len(sorted_xs) + 99) // 100                # ceil(q * len) with integers
    return sorted_xs[max(1, k) - 1]


def is_error(r):
    return r.get("error") is not None or r.get("status") != 200


def latency_of(r):
    return parse_iso_ms(r["t_end"]) - parse_iso_ms(r["t_start"])


def level_stats(rows, level_start_ms, warmup_s=WARMUP_S, measure_s=MEASURE_S):
    a, b = level_start_ms + warmup_s * 1000, level_start_ms + (warmup_s + measure_s) * 1000
    counted = [r for r in rows if a <= parse_iso_ms(r["t_start"]) < b]
    errors = sum(1 for r in counted if is_error(r))
    lats = sorted(latency_of(r) for r in counted if not is_error(r))
    req = len(counted)
    p95 = nearest_rank(lats, 95)
    ok = req > 0 and p95 is not None and p95 <= SLO_P95_MS and errors * 100 < SLO_ERR_PCT * req
    return {"requests": req, "errors": errors, "successes": len(lats),
            "error_rate_pct": round(errors * 100 / req, 4) if req else None,
            "throughput_rps": round(len(lats) / measure_s, 4),
            "p95_ms": p95, "p50_ms": nearest_rank(lats, 50), "p99_ms": nearest_rank(lats, 99),
            "pass": bool(ok), "sent_total": len(rows)}


def failover_stats(rows, t0_ms, stop_ms, stop_at=FAILOVER_STOP_AT, duration=FAILOVER_S):
    """Keys keep the README names (errors_0_30 ...); bounds move only for shortened dry runs."""
    names = FAILOVER_BUCKETS
    bounds = ((0, stop_at), (stop_at, stop_at + 10), (stop_at + 10, duration))
    out = {}
    for lo, hi in names:
        out[f"requests_{lo}_{hi}"] = 0
        out[f"errors_{lo}_{hi}"] = 0
    for r in rows:
        ts = parse_iso_ms(r["t_start"])
        te = parse_iso_ms(r["t_end"]) if r.get("t_end") else None
        rel = ts - t0_ms
        if rel < stop_at * 1000 and stop_ms is not None and ts < stop_ms and (te is None or te > stop_ms):
            key = names[1]                                      # in flight when the upstreams were stopped
        else:
            key = next((nm for nm, (lo, hi) in zip(names, bounds) if lo * 1000 <= rel < hi * 1000), None)
        if key is None:
            continue
        out[f"requests_{key[0]}_{key[1]}"] += 1
        out[f"errors_{key[0]}_{key[1]}"] += int(is_error(r))
    out["pass"] = out["errors_40_90"] == 0 and out["requests_40_90"] > 0
    return out


def build_summary(raw_path, timeline_path, warmup_s=WARMUP_S, measure_s=MEASURE_S):
    rows = read_jsonl(raw_path)
    levels = defaultdict(list)
    for r in rows:
        levels[(r["config"], int(r["n"]), int(r.get("run", 1)), r["level_start"])].append(r)
    summary = {"tag": rows[0]["tag"] if rows else None,
               "slo": {"p95_latency_ms_max": SLO_P95_MS, "error_rate_pct_lt": SLO_ERR_PCT,
                       "warmup_s": warmup_s, "measure_s": measure_s, "timeout_s": TIMEOUT_S,
                       "percentile": "nearest-rank xs[ceil(q*len)-1]",
                       "ladder": LADDER},
               "generated_utc": iso_ms(now_ms()), "source": os.path.basename(raw_path)}
    for cfg in ("c1", "c2", "c3"):
        lv = sorted((k for k in levels if k[0] == cfg), key=lambda k: parse_iso_ms(k[3]))
        out, cap = [], 0
        for (_, n, run, ls) in lv:
            st = level_stats(levels[(cfg, n, run, ls)], parse_iso_ms(ls), warmup_s, measure_s)
            out.append({"n": n, "run": run, "level_start": ls, **st})
            if run == 1 and st["pass"]:
                cap = max(cap, n)
        summary[cfg] = {"capacity": cap, "levels": out}
    summary["failover"] = None
    fo = [r for r in rows if r.get("config") == "failover" and int(r.get("run", 1)) == 1]
    tl = None
    if os.path.exists(timeline_path):
        with open(timeline_path, encoding="utf-8") as fh:
            tl = json.load(fh)
    if fo and tl:
        t0 = parse_iso_ms(tl["t0_utc"])
        stop = parse_iso_ms(tl["stop_utc"]) if tl.get("stop_utc") else None
        summary["failover"] = {"n_users": tl.get("n_users", fo[0]["n"]), "t0_utc": tl["t0_utc"],
                               "stop_utc": tl.get("stop_utc"), "restart_utc": tl.get("restart_utc"),
                               **failover_stats(fo, t0, stop, tl.get("planned_stop_at_s", FAILOVER_STOP_AT),
                                                tl.get("duration_s", FAILOVER_S))}
    return summary


def write_json(path, doc):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
        fh.flush()
        os.fsync(fh.fileno())
    os.replace(tmp, path)


def fmt_level(cfg, n, run, st):
    p95 = "-" if st["p95_ms"] is None else f"{st['p95_ms']}"
    err = "-" if st["error_rate_pct"] is None else f"{st['error_rate_pct']:.2f}"
    return (f"  {cfg} N={n:<4d} run={run} counted={st['requests']:<6d} err={st['errors']:<4d} ({err}%) "
            f"p95={p95:>6} ms  thr={st['throughput_rps']:.2f} rps  -> {'PASS' if st['pass'] else 'FAIL'}")


def print_summary(s):
    for cfg in ("c1", "c2", "c3"):
        say(f"{cfg}: capacity {s[cfg]['capacity']}")
        for L in s[cfg]["levels"]:
            say(fmt_level(cfg, L["n"], L["run"], L))
    f = s.get("failover")
    if f:
        say(f"failover: N_f={f['n_users']} errors [0,30)={f['errors_0_30']} [30,40)={f['errors_30_40']} "
            f"[40,90)={f['errors_40_90']} -> {'PASS' if f['pass'] else 'FAIL'}")


# =====================================================================================
# subcommands
# =====================================================================================
def serving_dir(args):
    return os.path.expanduser(args.results_dir or os.path.join(hw_root(), "results")) + "/serving"


def warn_dry(args):
    if args.port != 8080:
        say(f"NOTE port {args.port} != 8080: a dry run, these numbers are not C3/C4 evidence")
    if getattr(args, "warmup", WARMUP_S) != WARMUP_S or getattr(args, "measure", MEASURE_S) != MEASURE_S:
        say("NOTE warm-up/measure differ from 10 s / 60 s: a dry run, hw_checker will not agree")


def cmd_order(args):
    hidden = os.path.expanduser(args.hidden_dir or os.path.join(hw_root(), "hidden_eval"))
    ids, _ = read_manifest(find_manifest(hidden, args.manifest))
    order = compute_order(ids, args.nonce)
    seed = int(hashlib.sha256(args.nonce.encode()).hexdigest()[:8], 16)
    say(f"# nonce={args.nonce} SEED={seed} items={len(order)}")
    for k, i in enumerate(order[: args.first or len(order)]):
        say(f"{k}\t{i}")


def cmd_capacity(args):
    check_target(args.host)
    raise_nofile()
    warn_dry(args)
    items, man = prepare_items(args)
    out = serving_dir(args)
    raw_path = os.path.join(out, "loadgen_raw.jsonl")
    ladder = [int(x) for x in args.ladder.split(",")]
    if args.start_n:
        ladder = [n for n in ladder if n >= args.start_n]
    seen = existing_runs(raw_path)
    say(f"capacity {args.config}: {len(items)} items in ORDER from {man} -> {raw_path}")
    say(f"  ladder {ladder} · {args.warmup}s warm-up + {args.measure}s measured · stop after 2 failing levels in a row")
    fails = 0
    for n in ladder:
        run = len(seen[(args.config, n)]) + 1
        ls, recs, _ = run_level(n, args.host, args.port, args.timeout, args.warmup + args.measure, args.procs)
        rows = list(to_rows(recs, args.tag, args.config, n, run, ls))
        append_rows(raw_path, rows)
        seen[(args.config, n)].add(iso_ms(ls))
        st = level_stats(rows, ls, args.warmup, args.measure)
        say(fmt_level(args.config, n, run, st))
        fails = 0 if st["pass"] else fails + 1
        if fails >= 2:
            say(f"  stop: 2 levels in a row failed the SLO (last N={n})")
            break
        time.sleep(args.pause)
    s = build_summary(raw_path, os.path.join(out, "failover_timeline.json"), args.warmup, args.measure)
    write_json(os.path.join(out, "summary.json"), s)
    say(f"{args.config}: capacity {s[args.config]['capacity']} -> {os.path.join(out, 'summary.json')}")


def read_stopped_ports():
    """Ports SIGKILLed by start.sh stop-gpu1 (last STOPPED_PORTS line of ai/serve/.run/state.env)."""
    try:
        with open(SERVE_STATE, encoding="utf-8") as fh:
            lines = [l for l in fh if "STOPPED_PORTS=" in l]
        if lines:
            m = re.search(r'STOPPED_PORTS="?([0-9 ]+)"?', lines[-1])
            if m:
                return [int(p) for p in m.group(1).split()]
    except OSError:
        pass
    return None


def run_cmd(cmd):
    p = subprocess.run(cmd, shell=True, cwd=APP, capture_output=True, text=True, timeout=600)
    return p.returncode, (p.stdout + p.stderr).strip()


def cmd_failover(args):
    check_target(args.host)
    raise_nofile()
    warn_dry(args)
    out = serving_dir(args)
    raw_path = os.path.join(out, "loadgen_raw.jsonl")
    tl_path = os.path.join(out, "failover_timeline.json")
    if args.users:
        n = args.users
    else:
        s = build_summary(raw_path, tl_path, args.warmup, args.measure)
        cap = s["c3"]["capacity"]
        if not s["c3"]["levels"]:
            die("no c3 levels in loadgen_raw.jsonl: run `capacity --config c3` first (or give --users)")
        n = max(1, math.floor(cap * 0.5))
        say(f"capacity(c3) = {cap} -> N_f = max(1, floor({cap} * 0.5)) = {n}")
    items, man = prepare_items(args)
    seen = existing_runs(raw_path)
    run = sum(len(v) for k, v in seen.items() if k[0] == "failover") + 1
    if run > 1:
        say(f"NOTE failover already ran {run - 1} time(s); hw_checker uses run 1. This is run {run}.")
        tl_path = os.path.join(out, f"failover_timeline_run{run}.json")
    stop_cmd = args.stop_cmd or f"bash {shlex.quote(START_SH)} stop-gpu1"
    restart_cmd = args.restart_cmd or f"bash {shlex.quote(START_SH)} start-gpu1"
    say(f"failover: {n} users · {args.duration}s · stop at second {args.stop_at}: {stop_cmd}")

    def stop():
        t = now_ms()
        rc, txt = run_cmd(stop_cmd)
        say(f"  stop at {iso_ms(t)} rc={rc}: {txt.splitlines()[-1] if txt else ''}")
        m = re.search(r"STOPPED_UTC=(\S+)|at (\d{4}-\d\d-\d\dT[\d:.]+Z)", txt or "")
        if m:                                       # start.sh takes its time right before kill -9
            try:
                t = parse_iso_ms(m.group(1) or m.group(2))
            except ValueError:
                pass
        return t, rc

    t0, recs, (stop_ms, stop_rc) = run_level(n, args.host, args.port, args.timeout, args.duration, args.procs,
                                             event=(args.stop_at, stop))
    rows = list(to_rows(recs, args.tag, "failover", n, run, t0))
    append_rows(raw_path, rows)
    if now_ms() < t0 + args.duration * 1000:
        time.sleep((t0 + args.duration * 1000 - now_ms()) / 1000)
    restart_ms = now_ms()
    rc, txt = run_cmd(restart_cmd)
    say(f"  restart at {iso_ms(restart_ms)} rc={rc}: {txt.splitlines()[-1] if txt else ''}")
    ports = read_stopped_ports() if not args.stopped_upstreams else [int(p) for p in args.stopped_upstreams.split(",")]
    ports = ports or list(GPU1_PORTS)
    timeline = {"tag": args.tag, "t0_utc": iso_ms(t0), "stop_utc": iso_ms(stop_ms), "restart_utc": iso_ms(restart_ms),
                "stopped_upstreams": [f"127.0.0.1:{p}" for p in ports], "n_users": n, "run": run,
                "duration_s": args.duration, "planned_stop_at_s": args.stop_at, "stop_at_s": round((stop_ms - t0) / 1000, 3),
                "stop_cmd_rc": stop_rc, "restart_cmd_rc": rc}
    write_json(tl_path, timeline)
    st = failover_stats(rows, t0, stop_ms, args.stop_at, args.duration)
    say(f"  errors [0,30)={st['errors_0_30']}/{st['requests_0_30']}  [30,40)={st['errors_30_40']}/{st['requests_30_40']}"
        f"  [40,90)={st['errors_40_90']}/{st['requests_40_90']}  -> {'PASS' if st['pass'] else 'FAIL'}")
    if abs((stop_ms - t0) / 1000 - FAILOVER_STOP_AT) > 2 and args.stop_at == FAILOVER_STOP_AT:
        say("  WARNING the stop was more than 2 s away from second 30")
    s = build_summary(raw_path, os.path.join(out, "failover_timeline.json"), args.warmup, args.measure)
    write_json(os.path.join(out, "summary.json"), s)
    say(f"-> {tl_path} · {os.path.join(out, 'summary.json')}")


def cmd_summary(args):
    out = serving_dir(args)
    s = build_summary(os.path.join(out, "loadgen_raw.jsonl"), os.path.join(out, "failover_timeline.json"),
                      args.warmup, args.measure)
    write_json(os.path.join(out, "summary.json"), s)
    print_summary(s)
    say(f"-> {os.path.join(out, 'summary.json')}")


# ---------------------------------------------------------------- eval (C2) ----------
def answer_from_raw(raw):
    """answer = per-class count of raw.boxes with conf >= raw.conf_threshold."""
    if not isinstance(raw, dict) or not isinstance(raw.get("boxes"), list):
        raise ValueError("raw.boxes missing")
    thr = raw.get("conf_threshold")
    if not isinstance(thr, (int, float)) or not 0.10 <= thr <= 0.90:
        raise ValueError(f"raw.conf_threshold {thr!r} not in 0.10-0.90")
    ans = {c: 0 for c in CLASSES}
    for b in raw["boxes"]:
        c = CLS_MAP.get(str(b.get("cls", "")).strip().lower())
        if c is None:
            raise ValueError(f"unknown class {b.get('cls')!r}")
        if float(b["conf"]) >= thr:
            ans[c] += 1
    if any(v > 999 for v in ans.values()):
        raise ValueError("count > 999")
    return ans


async def health_check(args, key, expect_model):
    """GET /health through NGINX (no image sent) to be sure the right model is up."""
    conn = Conn(args.host, args.port)
    req = (f"GET /health HTTP/1.1\r\nHost: {args.host}:{args.port}\r\nAuthorization: Bearer {key}\r\n\r\n").encode()
    r = await do_request(conn, req, 10, want_body=True)
    conn.close()
    if r["status"] != 200:
        return f"/health via NGINX answered {r['status']} ({r['error']})"
    try:
        h = json.loads(r["body"] or b"{}")
    except ValueError:
        return None
    m = h.get("model")
    if m and m != expect_model:
        return f"/health says model={m!r}, expected {expect_model!r} (start.sh up c3 --model {expect_model})"
    return None


async def eval_run(args, items, key, out_path, total):
    queue = asyncio.Queue()
    for it in items:
        queue.put_nowait(it)
    stats = {"done": 0, "err": 0, "model_mismatch": 0, "up": defaultdict(int)}
    fh = open(out_path, "a", encoding="utf-8")

    async def worker():
        conn = Conn(args.host, args.port)
        while True:
            try:
                (i, p, data, ct) = queue.get_nowait()
            except asyncio.QueueEmpty:
                break
            req = build_request(args.host, args.port, key, i, data, ct, os.path.basename(p))
            r = await do_request(conn, req, args.timeout, want_body=True)
            raw, answer, error = {}, None, r["error"]
            if r["status"] == 200:
                try:
                    body = json.loads(r["body"])
                    raw = body.get("raw") if isinstance(body.get("raw"), dict) else {}
                    answer = answer_from_raw(raw)
                    if body.get("model") and body["model"] != args.model:
                        stats["model_mismatch"] += 1
                except (ValueError, TypeError, KeyError, AttributeError) as exc:
                    answer, error = None, f"bad response: {str(exc)[:160]}"
            else:
                try:
                    detail = json.loads(r["body"]).get("detail") if r["body"] else None
                    if detail and error:
                        error = f"{error}: {str(detail)[:120]}"
                except (ValueError, AttributeError):
                    pass
            row = {"tag": args.tag, "id": i, "model": args.model, "request_id": r["request_id"],
                   "x_upstream": r["x_upstream"], "t_send": iso_ms(r["t_start"]), "t_recv": iso_ms(r["t_end"]),
                   "status": r["status"], "raw": raw, "answer": answer, "error": error}
            fh.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
            fh.flush()
            stats["done"] += 1
            stats["err"] += int(error is not None)
            stats["up"][r["x_upstream"]] += 1
            if stats["done"] % 20 == 0 or stats["done"] == total:
                say(f"  {stats['done']}/{total} answered · errors {stats['err']}")
        conn.close()

    try:
        await asyncio.gather(*(worker() for _ in range(args.concurrency)))
    finally:
        fh.flush()
        os.fsync(fh.fileno())
        fh.close()
    return stats


def cmd_eval(args):
    check_target(args.host)
    if args.port != 8080:
        say(f"NOTE port {args.port} != 8080: a dry run, not C2 evidence")
    items, man = load_items(args)
    key = read_key(args.key_file)
    qdir = os.path.expanduser(args.results_dir or os.path.join(hw_root(), "results")) + "/quality"
    out_path = args.out or os.path.join(qdir, "baseline_predictions.jsonl" if args.model == "baseline"
                                        else "predictions.jsonl")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if not args.out:  # README: results/quality/manifest.csv, written during the run so its hash is in the heartbeat
        dst = os.path.join(qdir, "manifest.csv")
        if not os.path.exists(dst) or not os.path.samefile(man, dst):
            shutil.copyfile(man, dst)
    if os.path.exists(out_path) and os.path.getsize(out_path) > 0:
        if not args.overwrite:
            die(f"{out_path} already exists; README forbids re-sending items. Use --overwrite only for a dry run")
        os.remove(out_path)
    problem = asyncio.run(health_check(args, key, args.model))
    if problem and not args.skip_health:
        die(problem + " · no image was sent (use --skip-health to ignore)")
    say(f"eval {args.model}: {len(items)} items in ORDER ({man}) · {args.concurrency} at a time -> {out_path}")
    stats = asyncio.run(eval_run(args, items, key, out_path, len(items)))
    ids = [json.loads(l)["id"] for l in open(out_path, encoding="utf-8") if l.strip()]
    ok = len(ids) == len(items) and len(set(ids)) == len(ids)
    say(f"done: {len(ids)} lines · unique ids {len(set(ids))}/{len(items)} · errors {stats['err']} · "
        f"per upstream {dict(sorted((k or 'none', v) for k, v in stats['up'].items()))}")
    if stats["model_mismatch"]:
        say(f"WARNING {stats['model_mismatch']} answers came from a model other than {args.model!r}")
    if not ok:
        die("predictions file is incomplete or has duplicate ids")


# ---------------------------------------------------------------- example data -------
def png_bytes(w, h, rgb):
    raw = b"".join(b"\x00" + bytes(rgb) * w for _ in range(h))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def cmd_sample(args):
    out = os.path.expanduser(args.out)
    os.makedirs(out, exist_ok=True)
    rnd = random.Random(args.seed)
    rows = []
    for k in range(args.count):
        i = "".join(rnd.choice("0123456789abcdef") for _ in range(8))
        data = png_bytes(args.width, args.height, (rnd.randrange(256), rnd.randrange(256), rnd.randrange(256)))
        with open(os.path.join(out, i + ".png"), "wb") as fh:
            fh.write(data)
        rows.append((i, hashlib.sha256(data).hexdigest()))
    with open(os.path.join(out, "manifest.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["id", "sha256"])
        w.writerows(rows)
    say(f"{args.count} example images + manifest.csv -> {out}")


class FakeNginx:
    """Loopback stand-in for NGINX (least_conn, max_fails=1 fail_timeout=10s) + upstreams."""

    def __init__(self, args):
        self.a = args
        self.ups = {"c1": [8101], "c2": [8101]}.get(args.layout, [8101, 8102, 8103, 8104, 8201, 8202, 8203, 8204])
        self.active = defaultdict(int)
        self.fail_until = defaultdict(float)
        os.makedirs(args.log_dir, exist_ok=True)
        self.acc = open(os.path.join(args.log_dir, "nginx_access.log"), "a", buffering=1)
        self.err = open(os.path.join(args.log_dir, "nginx_error.log"), "a", buffering=1)
        self.key = os.environ.get("AI_API_KEY", "")
        self.conn_no = 0

    def down(self, port):
        return port // 100 == 82 and self.a.down_file and os.path.exists(self.a.down_file)

    def pick(self, tried):
        now = time.time()
        cand = [p for p in self.ups if p not in tried and self.fail_until[p] <= now]
        if not cand:
            return None
        lo = min(self.active[p] for p in cand)
        return random.choice([p for p in cand if self.active[p] == lo])

    def elog(self, msg):
        self.err.write(datetime.now(timezone.utc).strftime("%Y/%m/%d %H:%M:%S") + f" [error] 1#0: *{self.conn_no} {msg}\n")

    async def handle(self, reader, writer):
        self.conn_no += 1
        try:
            while True:
                try:
                    head = await reader.readuntil(b"\r\n\r\n")
                except (asyncio.IncompleteReadError, ConnectionError):
                    break
                t_in = time.time()
                lines = head.decode("latin-1").split("\r\n")
                method, uri = lines[0].split(" ")[:2]
                hd = {l.split(":", 1)[0].strip().lower(): l.split(":", 1)[1].strip() for l in lines[1:] if ":" in l}
                body = await reader.readexactly(int(hd.get("content-length", "0") or 0))
                rid = uuid.uuid4().hex
                addrs, utimes = [], []
                if uri == "/health":
                    status, out = 200, {"status": "ready", "model": self.a.model}
                elif self.key and hd.get("authorization") != f"Bearer {self.key}":
                    status, out = 401, {"detail": "missing or invalid API key"}
                else:
                    status, out = 502, {"detail": "no live upstream"}
                    while True:
                        p = self.pick(addrs and [int(x.rsplit(':', 1)[1]) for x in addrs] or [])
                        if p is None:
                            break
                        addrs.append(f"127.0.0.1:{p}")
                        if self.down(p):                      # connect() refused -> next upstream
                            self.fail_until[p] = time.time() + 10
                            utimes.append("0.000")
                            self.elog(f"connect() failed (111: Connection refused) while connecting to upstream, "
                                      f"client: 127.0.0.1, server: _, request: \"{method} {uri} HTTP/1.1\", "
                                      f"upstream: \"http://127.0.0.1:{p}{uri}\", host: \"127.0.0.1\"")
                            continue
                        self.active[p] += 1
                        t_up = time.time()
                        await asyncio.sleep((self.a.base_ms + self.a.per_req_ms * self.active[p]) / 1000)
                        self.active[p] -= 1
                        utimes.append(f"{time.time() - t_up:.3f}")
                        if self.down(p):                      # killed while the request was in flight
                            self.fail_until[p] = time.time() + 10
                            self.elog(f"upstream prematurely closed connection while reading response header from "
                                      f"upstream, client: 127.0.0.1, server: _, request: \"{method} {uri} HTTP/1.1\", "
                                      f"upstream: \"http://127.0.0.1:{p}{uri}\", host: \"127.0.0.1\"")
                            status, out = 502, {"detail": "bad gateway"}
                            break
                        rnd = random.Random(hashlib.sha256(body).digest())
                        boxes = []
                        for cls in ("coca-cola", "fanta", "sprite"):
                            for _ in range(rnd.randrange(0, 14)):
                                x, y = rnd.randrange(1800), rnd.randrange(1000)
                                boxes.append({"cls": cls, "conf": round(rnd.uniform(0.10, 0.99), 4),
                                              "xyxy": [x, y, x + 60, y + 120]})
                        raw = {"boxes": boxes, "conf_threshold": 0.25, "imgsz": 1280}
                        ans = {c: sum(1 for b in boxes if CLS_MAP[b["cls"]] == c and b["conf"] >= 0.25) for c in CLASSES}
                        status, out = 200, {"server": f"fake-{p}", "model": self.a.model, "mode": "micro",
                                            "raw": raw, "answer": ans}
                        break
                data = json.dumps(out).encode()
                xu = ", ".join(addrs)
                resp = (f"HTTP/1.1 {status} X\r\nContent-Type: application/json\r\nContent-Length: {len(data)}\r\n"
                        f"X-Request-Id: {rid}\r\n" + (f"X-Upstream: {xu}\r\n" if xu else "") + "\r\n").encode() + data
                writer.write(resp)
                await writer.drain()
                t_out = time.time()
                self.acc.write(f"{rid}|{t_out:.3f}|{xu or '-'}|{', '.join(utimes) or '-'}|{t_out - t_in:.3f}|"
                               f"{status}|{method}|{uri}|{self.a.tag}\n")
        except (ConnectionError, asyncio.IncompleteReadError):
            pass
        finally:
            writer.close()

    async def serve(self):
        srv = await asyncio.start_server(self.handle, self.a.host, self.a.port, backlog=4096, limit=1 << 22)
        say(f"fake-nginx {self.a.layout} on {self.a.host}:{self.a.port} · logs in {self.a.log_dir} · "
            f"GPU1 group down while {self.a.down_file} exists")
        async with srv:
            await srv.serve_forever()


def cmd_fake_nginx(args):
    check_target(args.host)
    raise_nofile()
    try:
        asyncio.run(FakeNginx(args).serve())
    except KeyboardInterrupt:
        pass


# =====================================================================================
def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p, load=True):
        p.add_argument("--nonce", default=os.environ.get("HW_NONCE", NONCE_DEFAULT))
        p.add_argument("--tag", default=os.environ.get("STUDENT_TAG", TAG_DEFAULT))
        p.add_argument("--hidden-dir", help="folder of hidden images (default $HW_ROOT/hidden_eval)")
        p.add_argument("--manifest", help="manifest.csv (default <hidden-dir>/manifest.csv)")
        p.add_argument("--results-dir", help="default $HW_ROOT/results (HW_ROOT default ~/hw)")
        if load:
            p.add_argument("--host", default="127.0.0.1", help="loopback only")
            p.add_argument("--port", type=int, default=8080, help="NGINX port (8080)")
            p.add_argument("--key-file", default=os.path.join(hw_root(), "secrets", "ai_api_key.env"))
            p.add_argument("--timeout", type=float, default=TIMEOUT_S)

    p = sub.add_parser("order", help="print ORDER")
    common(p, load=False)
    p.add_argument("--first", type=int, default=0, help="only the first k (C1 uses 10)")
    p.set_defaults(fn=cmd_order)

    p = sub.add_parser("eval", help="C2 hidden-set predictions through NGINX")
    common(p)
    p.add_argument("--model", required=True, choices=["baseline", "trained"])
    p.add_argument("--out", help="default results/quality/{baseline_predictions|predictions}.jsonl")
    p.add_argument("--concurrency", type=int, default=EVAL_CONCURRENCY)
    p.add_argument("--overwrite", action="store_true", help="dry runs only")
    p.add_argument("--skip-health", action="store_true")
    p.set_defaults(fn=cmd_eval)

    p = sub.add_parser("capacity", help="C3 one layout, ladder until 2 failing levels in a row")
    common(p)
    p.add_argument("--config", required=True, choices=["c1", "c2", "c3"])
    p.add_argument("--ladder", default=",".join(map(str, LADDER)))
    p.add_argument("--start-n", type=int, default=0, help="resume the ladder from this N (new rows get run+1)")
    p.add_argument("--warmup", type=float, default=WARMUP_S)
    p.add_argument("--measure", type=float, default=MEASURE_S)
    p.add_argument("--pause", type=float, default=2.0, help="seconds between levels")
    p.add_argument("--procs", type=int, default=0, help="load processes (0 = 1 per 32 users, max 8)")
    p.set_defaults(fn=cmd_capacity)

    p = sub.add_parser("failover", help="C4 stop the GPU 1 group at second 30 of 90")
    common(p)
    p.add_argument("--users", type=int, default=0, help="default max(1, floor(capacity(c3) * 0.5))")
    p.add_argument("--duration", type=float, default=FAILOVER_S)
    p.add_argument("--stop-at", type=float, default=FAILOVER_STOP_AT)
    p.add_argument("--stop-cmd", help="default: bash ai/serve/start.sh stop-gpu1")
    p.add_argument("--restart-cmd", help="default: bash ai/serve/start.sh start-gpu1")
    p.add_argument("--stopped-upstreams", help="ports, default from start.sh state or 8201-8204")
    p.add_argument("--procs", type=int, default=0)
    p.add_argument("--warmup", type=float, default=WARMUP_S, help=argparse.SUPPRESS)
    p.add_argument("--measure", type=float, default=MEASURE_S, help=argparse.SUPPRESS)
    p.set_defaults(fn=cmd_failover)

    p = sub.add_parser("summary", help="recompute summary.json from loadgen_raw.jsonl")
    common(p, load=False)
    p.add_argument("--warmup", type=float, default=WARMUP_S)
    p.add_argument("--measure", type=float, default=MEASURE_S)
    p.set_defaults(fn=cmd_summary)

    p = sub.add_parser("sample", help="write example hidden_eval/ for dry runs")
    p.add_argument("--out", required=True)
    p.add_argument("--count", type=int, default=24)
    p.add_argument("--width", type=int, default=192)
    p.add_argument("--height", type=int, default=108)
    p.add_argument("--seed", type=int, default=4201905768)
    p.set_defaults(fn=cmd_sample)

    p = sub.add_parser("fake-nginx", help="loopback NGINX + upstream stand-in for dry runs")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=18080)
    p.add_argument("--layout", default="c3", choices=["c1", "c2", "c3"])
    p.add_argument("--log-dir", required=True)
    p.add_argument("--down-file", help="while this file exists the 82xx upstreams are dead")
    p.add_argument("--base-ms", type=float, default=20)
    p.add_argument("--per-req-ms", type=float, default=5, help="extra ms per request in flight on that upstream")
    p.add_argument("--model", default="trained")
    p.add_argument("--tag", default=os.environ.get("STUDENT_TAG", TAG_DEFAULT))
    p.set_defaults(fn=cmd_fake_nginx)

    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
