"""CoolerCheck · GPU serving (track A) · FastAPI + YOLO11s micro-batching.

One process = one GPU (CUDA_VISIBLE_DEVICES set by start.sh) = one port
(GPU 0: 8101-8104 · GPU 1: 8201-8204). Requests are queued; ONE worker thread owns the
model for the whole life of the process (load, warm-up, every inference) and takes
every waiting image (up to MAX_BATCH) into one model call, waiting at most MAX_WAIT_MS
for more when the batch is not full. MAX_BATCH=1 = one image per call (layout c1).

Contract (docs/DESIGN.md section 5):
  GET  /health      -> 200 when the model is loaded and warmed up (no auth)
  POST /v1/detect   -> Authorization: Bearer <AI_API_KEY> · multipart field "file"
       200 {"server", "batch_size", "queue_ms", "model_ms",
            "raw": {"boxes": [{"cls", "conf", "xyxy"}], "conf_threshold", "imgsz"},
            "answer": {"cola", "fanta", "sprite"}}
       raw.boxes = EVERY box with conf >= 0.10 · cls in coca-cola | fanta | sprite ·
       conf 4 decimals · xyxy = pixels of the ORIGINAL image (1920 x 1080, not resized)
       answer    = per-class count of raw.boxes with conf >= CONF_THRESHOLD
       400 unreadable image · 401 bad key · 413 too large · 500 inference failed

Environment (start.sh sets these; nothing secret is ever printed):
  MODEL_PATH        .pt file (best.pt or baseline.pt)                       required
  AI_API_KEY        Bearer token (API_KEY accepted as an alias)              required
  IMGSZ             model input size        (fallback: train-config.json, then 1280)
  CONF_THRESHOLD    threshold for "answer"  (fallback: train-config.json, then 0.25)
  TRAIN_CONFIG      path of train-config.json used for the two fallbacks above
  MAX_BATCH=32  MAX_WAIT_MS=5  SERVER_ID=gpu0-8101  IOU=0.7  MAX_DET=300  HALF=1
  MAX_UPLOAD_MB=32  GPU_MEM_FRACTION=0 (0 = no limit)  MODEL_TAG (free text in /health)
"""
import asyncio
import hashlib
import hmac
import json
import os
import queue
import threading
import time
from contextlib import asynccontextmanager

import numpy as np
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse

RAW_CONF_MIN = 0.10                      # raw.boxes keeps every box with conf >= 0.10 (fixed by the spec)
ANSWER_KEYS = ("cola", "fanta", "sprite")
CLS_TO_ANSWER = {"coca-cola": "cola", "fanta": "fanta", "sprite": "sprite"}


def _env(name, default=None):
    v = os.environ.get(name)
    return v if v is not None and v.strip() != "" else default


def _train_config():
    path = _env("TRAIN_CONFIG")
    if not path or not os.path.isfile(path):
        return {}
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


_TC = _train_config()
MODEL_PATH = _env("MODEL_PATH", "best.pt")
MODEL_TAG = _env("MODEL_TAG", os.path.splitext(os.path.basename(MODEL_PATH))[0])
IMGSZ = int(_env("IMGSZ", _TC.get("imgsz", _TC.get("image_size", 1280))))   # B02: 1280 · train.py writes image_size
CONF_THRESHOLD = float(_env("CONF_THRESHOLD", _TC.get("conf_threshold", 0.25)))
MAX_BATCH = int(_env("MAX_BATCH", "32"))
MAX_WAIT_MS = float(_env("MAX_WAIT_MS", "5"))
SERVER_ID = _env("SERVER_ID", "gpu0-8101")
IOU = float(_env("IOU", "0.7"))
MAX_DET = int(_env("MAX_DET", "300"))
HALF = _env("HALF", "1") not in ("0", "false", "False", "no")
MAX_UPLOAD_BYTES = int(float(_env("MAX_UPLOAD_MB", "32")) * 1024 * 1024)
GPU_MEM_FRACTION = float(_env("GPU_MEM_FRACTION", "0"))
API_KEY = _env("AI_API_KEY", _env("API_KEY", ""))

if not API_KEY:
    raise SystemExit("AI_API_KEY is not set")
if not 0.10 <= CONF_THRESHOLD <= 0.90:
    raise SystemExit(f"CONF_THRESHOLD must be 0.10..0.90, got {CONF_THRESHOLD}")
if not 32 <= IMGSZ <= 4096 or IMGSZ % 32:
    raise SystemExit(f"IMGSZ must be a multiple of 32 in 32..4096, got {IMGSZ}")
if not 1 <= MAX_BATCH <= 256:
    raise SystemExit(f"MAX_BATCH must be 1..256, got {MAX_BATCH}")
MODE = "single" if MAX_BATCH == 1 else "micro"


def canon_cls(name):
    """Model class name -> name of the raw answer key (coca-cola | fanta | sprite), by NAME not index."""
    n = str(name).strip().lower().replace("_", "-").replace(" ", "-")
    if n in ("coca-cola", "cola", "coke", "cocacola", "coca", "coca-cola-bottle") or "coca" in n or n.startswith("cola"):
        return "coca-cola"
    if "fanta" in n:
        return "fanta"
    if "sprite" in n:
        return "sprite"
    return None


def build_output(xyxy, confs, clss, cls_map, width, height):
    """Turn one image's model output into raw.boxes + answer (pure function, unit-testable)."""
    boxes = []
    answer = {k: 0 for k in ANSWER_KEYS}
    order = np.argsort(-np.asarray(confs, dtype=float), kind="stable") if len(confs) else []
    for i in order:
        cls = cls_map.get(int(clss[i]))
        if cls is None:
            continue
        conf = round(float(confs[i]), 4)
        if conf < RAW_CONF_MIN:
            continue
        x1, y1, x2, y2 = (float(v) for v in xyxy[i])
        box = [
            int(round(min(max(x1, 0.0), width))),
            int(round(min(max(y1, 0.0), height))),
            int(round(min(max(x2, 0.0), width))),
            int(round(min(max(y2, 0.0), height))),
        ]
        boxes.append({"cls": cls, "conf": conf, "xyxy": box})
        if conf >= CONF_THRESHOLD:                    # counted from the SAME rounded conf the caller sees
            answer[CLS_TO_ANSWER[cls]] = min(answer[CLS_TO_ANSWER[cls]] + 1, 999)
    raw = {"boxes": boxes, "conf_threshold": CONF_THRESHOLD, "imgsz": IMGSZ}
    return raw, answer


class Job:
    __slots__ = ("image", "loop", "future", "t_enqueue")

    def __init__(self, image, loop):
        self.image = image
        self.loop = loop
        self.future = loop.create_future()
        self.t_enqueue = time.perf_counter()


class InferenceWorker(threading.Thread):
    """The only thread that ever touches the model."""

    def __init__(self):
        super().__init__(name="inference-worker", daemon=True)
        self.jobs: "queue.Queue[Job | None]" = queue.Queue()
        self.ready = threading.Event()
        self.error = None
        self.model = None
        self.device = None
        self.half = False
        self.names = {}
        self.cls_map = {}
        self.model_sha256 = None
        self.warmup_ms = {}
        self.served = 0
        self.batches = 0

    def _predict(self, images):
        return self.model.predict(
            images, imgsz=IMGSZ, conf=RAW_CONF_MIN - 1e-4, iou=IOU, max_det=MAX_DET,
            half=self.half, device=self.device, verbose=False,
        )

    def _load_and_warmup(self):
        import torch
        from ultralytics import YOLO

        if not os.path.isfile(MODEL_PATH):
            raise FileNotFoundError(f"MODEL_PATH not found: {MODEL_PATH}")
        h = hashlib.sha256()
        with open(MODEL_PATH, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
        self.model_sha256 = h.hexdigest()

        self.device = "cuda:0" if torch.cuda.is_available() else "cpu"
        if self.device != "cpu" and 0 < GPU_MEM_FRACTION < 1:
            torch.cuda.set_per_process_memory_fraction(GPU_MEM_FRACTION, 0)
        self.half = HALF and self.device != "cpu"
        self.model = YOLO(MODEL_PATH)
        self.names = {int(k): str(v) for k, v in dict(self.model.names).items()}
        self.cls_map = {k: canon_cls(v) for k, v in self.names.items()}
        missing = set(CLS_TO_ANSWER) - {c for c in self.cls_map.values() if c}
        if missing:
            raise RuntimeError(f"model classes {self.names} lack {sorted(missing)} (wrong MODEL_PATH?)")

        dummy = np.random.default_rng(0).integers(0, 255, (1080, 1920, 3), dtype=np.uint8)
        self._predict([dummy])                        # first call: builds predictor, CUDA init
        sizes = sorted({1, MAX_BATCH} | {n for n in (2, 4, 8, 16, 32, 64, 128) if n < MAX_BATCH})
        for n in sizes:
            t0 = time.perf_counter()
            self._predict([dummy] * n)
            self.warmup_ms[n] = round((time.perf_counter() - t0) * 1000, 2)

    def _take_batch(self):
        first = self.jobs.get()                       # block until there is work
        if first is None:
            return None
        batch = [first]
        if MAX_BATCH > 1:
            deadline = time.perf_counter() + MAX_WAIT_MS / 1000.0
            while len(batch) < MAX_BATCH:
                try:                                  # everything already waiting comes out at once,
                    remaining = deadline - time.perf_counter()   # then wait until the deadline
                    job = self.jobs.get_nowait() if remaining <= 0 else self.jobs.get(timeout=remaining)
                except queue.Empty:
                    break
                if job is None:
                    self.jobs.put(None)
                    break
                batch.append(job)
        return batch

    def run(self):
        try:
            self._load_and_warmup()
        except Exception as exc:                      # reported by lifespan -> process exits
            self.error = f"{type(exc).__name__}: {exc}"
            self.ready.set()
            return
        self.ready.set()
        while True:
            batch = self._take_batch()
            if batch is None:
                return
            batch = [j for j in batch if not j.future.done()]   # client already gone
            if not batch:
                continue
            t0 = time.perf_counter()
            try:
                results = self._predict([j.image for j in batch])
                model_ms = round((time.perf_counter() - t0) * 1000, 2)
                for job, res in zip(batch, results):
                    b = res.boxes
                    h, w = job.image.shape[:2]
                    raw, answer = build_output(
                        b.xyxy.cpu().numpy(), b.conf.cpu().numpy(), b.cls.cpu().numpy().astype(int),
                        self.cls_map, w, h,
                    )
                    out = {
                        "server": SERVER_ID,
                        "model": MODEL_TAG,
                        "mode": MODE,
                        "batch_size": len(batch),
                        "queue_ms": round((t0 - job.t_enqueue) * 1000, 2),
                        "model_ms": model_ms,
                        "image": {"width": int(w), "height": int(h)},
                        "raw": raw,
                        "answer": answer,
                    }
                    job.loop.call_soon_threadsafe(_resolve, job.future, out, None)
                self.served += len(batch)
                self.batches += 1
            except Exception as exc:
                for job in batch:
                    job.loop.call_soon_threadsafe(_resolve, job.future, None, exc)


def _resolve(future, value, exc):
    if future.done():
        return
    if exc is not None:
        future.set_exception(exc)
    else:
        future.set_result(value)


worker = InferenceWorker()


@asynccontextmanager
async def lifespan(app: FastAPI):
    worker.start()
    await asyncio.to_thread(worker.ready.wait)        # the port opens only after warm-up
    if worker.error:
        raise RuntimeError(f"model startup failed: {worker.error}")
    yield
    worker.jobs.put(None)


app = FastAPI(title="CoolerCheck detect API", lifespan=lifespan)


def _key_ok(request: Request) -> bool:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    return scheme.lower() == "bearer" and hmac.compare_digest(token.strip().encode(), API_KEY.encode())


@app.middleware("http")
async def auth_before_body(request: Request, call_next):
    # the key is checked again here (NGINX checks first); a bad key never makes us read the upload
    if request.url.path.startswith("/v1/") and not _key_ok(request):
        return JSONResponse({"detail": "missing or invalid API key"}, status_code=401,
                            headers={"WWW-Authenticate": "Bearer"})
    return await call_next(request)


@app.get("/health")
async def health():
    ok = worker.ready.is_set() and worker.error is None and worker.is_alive()
    body = {
        "status": "ready" if ok else "not_ready",
        "server": SERVER_ID,
        "model": MODEL_TAG,
        "model_path": MODEL_PATH,
        "model_sha256": worker.model_sha256,
        "mode": MODE,
        "max_batch": MAX_BATCH,
        "max_wait_ms": MAX_WAIT_MS if MAX_BATCH > 1 else 0,
        "imgsz": IMGSZ,
        "conf_threshold": CONF_THRESHOLD,
        "raw_conf_min": RAW_CONF_MIN,
        "device": worker.device,
        "half": worker.half,
        "classes": worker.names,
        "warmup_ms": worker.warmup_ms,
        "queue_len": worker.jobs.qsize(),
        "served": worker.served,
        "batches": worker.batches,
        "error": worker.error,
    }
    return JSONResponse(body, status_code=200 if ok else 503)


def _decode(data: bytes):
    import cv2
    return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)


@app.post("/v1/detect")
async def detect(file: UploadFile = File(...)):
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="file too large")
    image = await asyncio.to_thread(_decode, data) if data else None
    if image is None:
        raise HTTPException(status_code=400, detail="file is not a readable image")
    job = Job(image, asyncio.get_running_loop())
    worker.jobs.put(job)
    try:
        out = await job.future
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"inference failed: {type(exc).__name__}")
    return {"filename": file.filename, **out}
