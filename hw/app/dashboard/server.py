#!/usr/bin/env python3
"""Live Training Dashboard 1280x720 (CoolerCheck, track A) - stdlib only.

  python3 dashboard/server.py [--port 8765]

Panels: 1 Vast.ai Instances image (VAST_IMAGE file, default ~/hw/dashboard/vast.jpg, blurred by capture side)
        2 nvidia-smi (cached <=4 s; "no GPU found" when absent)
        3 train loss / val loss / val metric from train-log.csv + val-log.csv
        4 eval progress from results/quality/{baseline_,}predictions.jsonl
Corner: UTC clock with seconds, nonce, short sha of ~/evidence HEAD, phase from ~/hw/PHASE.
Env: HW_ROOT (~/hw) · EVIDENCE_DIR (~/evidence) · EVAL_TOTAL (200) · NONCE · VAST_IMAGE
"""
import argparse, csv, json, os, subprocess, threading, time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HOME = Path.home()
HW = Path(os.environ.get("HW_ROOT", HOME / "hw")).expanduser()
EVID = Path(os.environ.get("EVIDENCE_DIR", HOME / "evidence")).expanduser()
RES = Path(os.environ.get("RESULTS_DIR", HW / "results" / "train")).expanduser()
QUAL = Path(os.environ.get("QUALITY_DIR", HW / "results" / "quality")).expanduser()
NONCE = os.environ.get("NONCE", "omhr9xwcstrx")
EVAL_TOTAL = int(os.environ.get("EVAL_TOTAL", "200"))
VAST_IMG = Path(os.environ.get("VAST_IMAGE", HW / "dashboard" / "vast.jpg")).expanduser()

_cache = {}
_lock = threading.Lock()


def cached(key, ttl, fn):
    with _lock:
        v = _cache.get(key)
        if v and time.time() - v[0] < ttl:
            return v[1]
    val = fn()
    with _lock:
        _cache[key] = (time.time(), val)
    return val


def run(cmd, timeout=4):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout).stdout.strip()
    except Exception:
        return ""


def gpus():
    out = run(["nvidia-smi", "--query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw",
               "--format=csv,noheader,nounits"])
    res = []
    for line in out.splitlines():
        p = [x.strip() for x in line.split(",")]
        if len(p) >= 5:
            def f(x):
                try: return float(x)
                except ValueError: return None
            res.append({"index": p[0], "name": p[1], "util": f(p[2]), "mem_used": f(p[3]), "mem_total": f(p[4]),
                        "temp": f(p[5]) if len(p) > 5 else None, "power": f(p[6]) if len(p) > 6 else None})
    return res


def read_csv(path):
    try:
        with open(path, newline="") as f:
            return list(csv.DictReader(f))
    except Exception:
        return []


def num(x):
    try:
        v = float(x)
        return v if v == v else None
    except (TypeError, ValueError):
        return None


def downsample(rows, n=400):
    if len(rows) <= n:
        return rows
    k = len(rows) / n
    return [rows[int(i * k)] for i in range(n)] + [rows[-1]]


def eval_stats(path):
    done = err = 0
    ups = {}
    try:
        with open(path) as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    r = json.loads(line)
                except ValueError:
                    continue
                done += 1
                if r.get("error") or (isinstance(r.get("http_status"), int) and r["http_status"] >= 400):
                    err += 1
                u = r.get("upstream") or r.get("x_upstream") or "?"
                ups[u] = ups.get(u, 0) + 1
    except Exception:
        pass
    return {"done": done, "errors": err, "upstreams": ups}


def state():
    tr = [{"step": num(r.get("step")), "epoch": num(r.get("epoch")), "loss": num(r.get("train_loss"))} for r in read_csv(RES / "train-log.csv")]
    va = [{"epoch": num(r.get("epoch")), "step": num(r.get("step")), "loss": num(r.get("val_loss")), "metric": num(r.get("val_metric"))}
          for r in read_csv(RES / "val-log.csv")]
    try: phase = (HW / "PHASE").read_text().strip() or "-"
    except Exception: phase = "-"
    sha = cached("sha", 5, lambda: run(["git", "-C", str(EVID), "rev-parse", "--short", "HEAD"]) or "-")
    return {"utc": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"), "nonce": NONCE, "sha": sha, "phase": phase,
            "gpus": cached("gpu", 4, gpus), "has_smi": bool(cached("smi", 60, lambda: run(["which", "nvidia-smi"]))),
            "train": downsample(tr), "train_n": len(tr), "val": va,
            "eval": {"total": EVAL_TOTAL, "baseline": eval_stats(QUAL / "baseline_predictions.jsonl"),
                     "trained": eval_stats(QUAL / "predictions.jsonl")},
            "vast": VAST_IMG.is_file()}


PAGE = r"""<!doctype html><html><head><meta charset="utf-8"><title>CoolerCheck Live Training Dashboard</title>
<style>
*{box-sizing:border-box}html,body{margin:0;background:#0d1117;color:#e6edf3;font:13px/1.35 ui-monospace,Menlo,Consolas,monospace}
#root{width:1280px;height:720px;position:relative;overflow:hidden}
#top{height:44px;display:flex;justify-content:space-between;align-items:center;padding:0 14px;background:#161b22;border-bottom:1px solid #30363d}
#top h1{font-size:16px;margin:0}#top .meta{display:flex;gap:18px;font-size:14px}#clock{color:#58a6ff;font-weight:bold}
#grid{display:grid;grid-template-columns:640px 640px;grid-template-rows:338px 338px;height:676px}
.p{border:1px solid #30363d;padding:8px 10px;overflow:hidden;position:relative}.p h2{font-size:13px;margin:0 0 6px;color:#8b949e;text-transform:uppercase}
.bar{height:14px;background:#21262d;border-radius:3px;overflow:hidden}.bar i{display:block;height:100%;background:#3fb950}
.gpu{margin-bottom:10px}.gpu b{color:#e6edf3}.warn{color:#f85149;font-size:18px;margin-top:40px;text-align:center}
#vast img{width:100%;height:290px;object-fit:contain;background:#010409}.ph{color:#8b949e;text-align:center;margin-top:100px}
svg{width:100%;height:290px;background:#010409}.l1{color:#f0883e}.l2{color:#58a6ff}.l3{color:#3fb950}
.row{display:flex;justify-content:space-between;margin:2px 0}
</style></head><body><div id="root">
<div id="top"><h1>CoolerCheck · Live Training Dashboard</h1><div class="meta">
<span>phase <b id="phase">-</b></span><span>nonce <b id="nonce">-</b></span><span>sha <b id="sha">-</b></span><span id="clock">--</span></div></div>
<div id="grid">
<div class="p" id="vast"><h2>1 · Vast.ai Instances</h2><div id="vastbody"></div></div>
<div class="p"><h2>2 · nvidia-smi</h2><div id="smi"></div></div>
<div class="p"><h2>3 · loss / val metric <span class="l1">■ train loss</span> <span class="l2">■ val loss</span> <span class="l3">■ val mAP50</span></h2><svg id="chart" viewBox="0 0 620 290"></svg></div>
<div class="p"><h2>4 · Eval progress</h2><div id="ev"></div></div>
</div></div>
<script>
const $=id=>document.getElementById(id);let last=null;
function tick(){const d=new Date().toISOString();$('clock').textContent=d.slice(0,10)+' '+d.slice(11,19)+' UTC'}
setInterval(tick,250);tick();
function pct(a,b){return b?Math.min(100,100*a/b):0}
function renderSmi(s){
 if(!s.gpus.length){$('smi').innerHTML='<div class="warn">'+(s.has_smi?'nvidia-smi: no GPU responding':'ไม่พบ GPU (no GPU found)')+'</div>';return}
 $('smi').innerHTML=s.gpus.map(g=>`<div class="gpu"><div class="row"><b>GPU ${g.index} · ${g.name}</b><span>${g.temp??'-'}°C · ${g.power??'-'} W</span></div>
 <div class="row"><span>util ${g.util??'-'}%</span></div><div class="bar"><i style="width:${g.util||0}%"></i></div>
 <div class="row"><span>mem ${g.mem_used} / ${g.mem_total} MiB</span></div><div class="bar"><i style="width:${pct(g.mem_used,g.mem_total)}%;background:#58a6ff"></i></div></div>`).join('')}
function line(pts,xs,ys,col){if(!pts.length)return'';return `<polyline fill="none" stroke="${col}" stroke-width="1.8" points="${pts.map(p=>xs(p[0]).toFixed(1)+','+ys(p[1]).toFixed(1)).join(' ')}"/>`}
function renderChart(s){
 const tr=s.train.filter(r=>r.step!=null&&r.loss!=null).map(r=>[r.step,r.loss]);
 const stepOf=r=>r.step;const vl=s.val.filter(r=>r.step!=null&&r.loss!=null).map(r=>[r.step,r.loss]);
 const vm=s.val.filter(r=>r.step!=null&&r.metric!=null).map(r=>[r.step,r.metric]);
 if(!tr.length&&!vl.length){$('chart').innerHTML='<text x="310" y="150" fill="#8b949e" text-anchor="middle">ยังไม่มี train-log.csv (waiting for log)</text>';return}
 const all=tr.concat(vl,vm);const x1=Math.max(1,...all.map(p=>p[0]));
 const ymax=Math.max(0.01,...tr.concat(vl).map(p=>p[1]),...vm.map(p=>p[1]))*1.05;
 const xs=x=>40+(x/x1)*570,ys=y=>270-(y/ymax)*250;
 let g='';for(let i=0;i<=4;i++){const y=ys(ymax*i/4);g+=`<line x1="40" x2="610" y1="${y}" y2="${y}" stroke="#21262d"/><text x="36" y="${y+4}" fill="#8b949e" font-size="10" text-anchor="end">${(ymax*i/4).toFixed(2)}</text>`}
 g+=`<text x="610" y="286" fill="#8b949e" font-size="10" text-anchor="end">step ${x1} (rows ${s.train_n})</text>`;
 const lt=tr.length?tr[tr.length-1][1].toFixed(3):'-',lv=vl.length?vl[vl.length-1][1].toFixed(3):'-',lm=vm.length?vm[vm.length-1][1].toFixed(3):'-';
 g+=`<text x="50" y="16" fill="#e6edf3" font-size="12">train ${lt} · val ${lv} · mAP50 ${lm} · epoch ${s.val.length?s.val[s.val.length-1].epoch:'-'}</text>`;
 $('chart').innerHTML=g+line(tr,xs,ys,'#f0883e')+line(vl,xs,ys,'#58a6ff')+line(vm,xs,ys,'#3fb950')}
function evBlock(name,e,total){const ups=Object.entries(e.upstreams).sort().map(([k,v])=>`<div class="row"><span>${k}</span><span>${v}</span></div>`).join('')||'<div class="row"><span>-</span></div>';
 return `<div style="margin-bottom:12px"><div class="row"><b>${name}</b><span>${e.done} / ${total} · errors ${e.errors}</span></div><div class="bar"><i style="width:${pct(e.done,total)}%;background:#d29922"></i></div><div style="display:grid;grid-template-columns:1fr 1fr;column-gap:28px">${ups}</div></div>`}
function renderEv(s){$('ev').innerHTML=evBlock('baseline_predictions.jsonl',s.eval.baseline,s.eval.total)+evBlock('predictions.jsonl',s.eval.trained,s.eval.total)+(s.phase!=='eval'?'<div style="color:#8b949e">phase ≠ eval (idle)</div>':'')}
function renderVast(s){const b=$('vastbody');if(!s.vast){b.innerHTML='<div class="ph">ยังไม่มีภาพ Vast.ai (no vast.jpg)</div>';return}
 const i=b.querySelector('img');if(!i)b.innerHTML='<img>';b.querySelector('img').src='/vast.jpg?t='+Math.floor(Date.now()/5000)}
async function poll(){try{const s=await (await fetch('/api/state',{cache:'no-store'})).json();
 $('phase').textContent=s.phase;$('nonce').textContent=s.nonce;$('sha').textContent=s.sha;
 renderSmi(s);renderChart(s);renderEv(s);renderVast(s)}catch(e){}}
poll();setInterval(poll,2000);
</script></body></html>"""


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def send(self, code, body, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        p = self.path.split("?")[0]
        if p in ("/", "/index.html"):
            self.send(200, PAGE.encode(), "text/html; charset=utf-8")
        elif p == "/api/state":
            self.send(200, json.dumps(state()).encode(), "application/json")
        elif p == "/vast.jpg" and VAST_IMG.is_file():
            self.send(200, VAST_IMG.read_bytes(), "image/jpeg")
        elif p == "/health":
            self.send(200, b"ok", "text/plain")
        else:
            self.send(404, b"not found", "text/plain")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(os.environ.get("DASH_PORT", "8765")))
    ap.add_argument("--host", default="127.0.0.1")
    a = ap.parse_args()
    print(f"dashboard on http://{a.host}:{a.port}/", flush=True)
    ThreadingHTTPServer((a.host, a.port), H).serve_forever()
