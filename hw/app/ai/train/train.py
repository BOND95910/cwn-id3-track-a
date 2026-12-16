"""M2 · Fine-tune YOLO11s (COCO) on 3 classes (coca-cola · fanta · sprite) on ONE GPU · baseline.pt = end of epoch 3.

phase `train`:   echo train > ~/hw/PHASE
    python ai/train/train.py --imgsz 1280 --epochs 24 --batch 16 --device 0   # B02 decision (defaults)
CPU rehearsal (no GPU, small fraction of the data):
    python ai/train/train.py --device cpu --fraction 0.05 --epochs 3 --imgsz 320 --batch 4 --conf-threshold 0.25
Resume after a crash (same results dir, continues the logs):
    python ai/train/train.py --resume

Rules (spec 10 §3 · README ระยะ M):
  * seed 4201905768 (sha256 of nonce omhr9xwcstrx) for python · numpy · torch · CUDA · Ultralytics (deterministic=True)
  * stops by --epochs only (>= 10 on GPU) · Ultralytics `time=` is never used · early stopping disabled
  * baseline.pt = copy of last.pt taken right after Ultralytics finished saving epoch 3 (1-based) of THIS run
  * best.pt = epoch with the highest Ultralytics fitness on the Validation Set (selection on validation only)
  * conf_threshold: a float 0.10–0.90, or `auto` = sweep on the Validation Set with best.pt (eval_val.py logic)

Writes to $RESULTS_DIR (default ~/hw/results/train) WHILE training:
  train-log.csv      tag,ts_utc,step,epoch,train_loss,lr,gpu_mem_mb      1 row per optimizer step
  val-log.csv        tag,ts_utc,epoch,step,val_loss,val_metric           1 row per epoch (val_metric = mAP50)
  train-config.json  written at start, completed at the end
  weights/baseline.pt (after epoch 3) · weights/best.pt (end)
  curves.png · model-card.json · conf_sweep.csv (auto) at the end
Ultralytics run folder: $RUNS_DIR (default ~/hw/runs)/coolercheck_yolo11s
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import shutil
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (CLASS_NAMES, CONF_GRID, CONF_MAX, CONF_MIN, NONCE, SEED, TAG, now_utc, results_dir,  # noqa: E402
                    seed_everything, sha256_file, write_json)

TRAIN_COLS = ["tag", "ts_utc", "step", "epoch", "train_loss", "lr", "gpu_mem_mb"]
VAL_COLS = ["tag", "ts_utc", "epoch", "step", "val_loss", "val_metric"]
BASELINE_EPOCH = 3          # 1-based
RUN_NAME = "coolercheck_yolo11s"
TRAIN_LIMIT_MIN = 60


def parse_args():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--imgsz", type=int, default=1280, help="B02 decision: 1280 (same for train/val/baseline/serving)")
    ap.add_argument("--epochs", type=int, default=24, help=">= 10 on GPU (B02 decision: 24)")
    ap.add_argument("--batch", type=int, default=16, help="B02 decision: 16 (fixed, no AutoBatch)")
    ap.add_argument("--conf-threshold", default="auto", help="float 0.10–0.90 or 'auto' (choose on validation)")
    ap.add_argument("--device", default="0", help="ONE GPU index (e.g. 0) or 'cpu' for rehearsal")
    ap.add_argument("--fraction", type=float, default=1.0, help="fraction of the Training Set (rehearsal only)")
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--model", default="yolo11s.pt", help="COCO-pretrained start weights")
    ap.add_argument("--optimizer", default="auto", help="Ultralytics optimizer (auto · SGD · AdamW …)")
    ap.add_argument("--lr0", type=float, default=None, help="initial lr (ignored by Ultralytics when optimizer=auto)")
    ap.add_argument("--close-mosaic", type=int, default=5)
    ap.add_argument("--cache", default="ram", choices=["false", "ram", "disk"], help="B02: ram (use disk if RAM is short)")
    ap.add_argument("--amp", default="true", choices=["true", "false"])
    ap.add_argument("--data", type=Path, default=None, help="default <results-dir>/data.yaml (from prepare_data.py)")
    ap.add_argument("--results-dir", type=Path, default=results_dir())
    ap.add_argument("--runs-dir", type=Path,
                    default=Path(os.environ.get("RUNS_DIR", str(Path.home() / "hw" / "runs"))).expanduser())
    ap.add_argument("--resume", action="store_true", help="continue from <runs-dir>/coolercheck_yolo11s/weights/last.pt")
    ap.add_argument("--eval-batch", type=int, default=8, help="batch for the validation conf sweep")
    return ap.parse_args()


def check_args(a) -> bool:
    """Return True when running on CPU (rehearsal)."""
    dev = str(a.device).strip().lower()
    cpu = dev == "cpu"
    if not cpu:
        idx = dev.replace("cuda:", "")
        if not idx.isdigit():
            sys.exit(f"--device must be ONE GPU index (e.g. 0) or cpu · got {a.device!r} (training uses 1 GPU)")
    min_epochs = BASELINE_EPOCH if cpu else 10
    if a.epochs < min_epochs:
        sys.exit(f"--epochs must be >= {min_epochs} ({'CPU rehearsal needs epoch 3 for baseline' if cpu else 'spec: training >= 10 epochs'})")
    if a.conf_threshold != "auto":
        c = float(a.conf_threshold)
        if not CONF_MIN <= c <= CONF_MAX:
            sys.exit(f"--conf-threshold must be within {CONF_MIN}–{CONF_MAX} or auto")
    if not 0 < a.fraction <= 1:
        sys.exit("--fraction must be in (0, 1]")
    if cpu:
        print("[train] CPU rehearsal: results are NOT valid for submission", flush=True)
    return cpu


class Logger:
    """Writes train-log.csv / val-log.csv live (flushed every row) and tracks the state needed for the reports."""

    def __init__(self, res: Path, resume: bool):
        self.res = res
        self.train_path, self.val_path = res / "train-log.csv", res / "val-log.csv"
        if not resume:
            for p in (self.train_path, self.val_path):
                if p.exists():
                    p.unlink()
        self.step = self._last_int(self.train_path, "step")
        self.train_f, self.train_w = self._open(self.train_path, TRAIN_COLS)
        self.val_f, self.val_w = self._open(self.val_path, VAL_COLS)
        self.logged_epochs = {int(r["epoch"]) for r in self._rows(self.val_path)}
        self.pending_epoch = None    # 0-based epoch whose training finished and awaits its val row
        self.best_epoch, self.best_fitness = None, None
        self.baseline_info = None
        self.t_start = time.time()
        self.first_epoch_s = None

    @staticmethod
    def _rows(p: Path):
        if not p.exists():
            return []
        with open(p, newline="") as f:
            return list(csv.DictReader(f))

    def _last_int(self, p: Path, col: str) -> int:
        rows = self._rows(p)
        return int(rows[-1][col]) if rows else 0

    @staticmethod
    def _open(p: Path, cols):
        new = not p.exists() or p.stat().st_size == 0
        f = open(p, "a", newline="", buffering=1)
        w = csv.DictWriter(f, fieldnames=cols)
        if new:
            w.writeheader()
            f.flush()
        return f, w

    def close(self):
        self.train_f.close()
        self.val_f.close()


def _loss_sum(items) -> float:
    if items is None:
        return float("nan")
    if isinstance(items, dict):
        return float(sum(float(v) for v in items.values()))
    return float(items.sum())


def _weight_lr(optimizer) -> float:
    groups = optimizer.param_groups
    for g in groups:
        if g.get("param_group") == "weight":
            return float(g["lr"])
    return float(groups[0]["lr"])


def _initial_lr(optimizer) -> float | None:
    for g in optimizer.param_groups:
        if g.get("param_group") == "weight":
            return float(g.get("initial_lr", g["lr"]))
    return float(optimizer.param_groups[0].get("initial_lr", optimizer.param_groups[0]["lr"])) if optimizer.param_groups else None


def make_callbacks(log: Logger, weights_dir: Path, run_info: dict):
    import torch

    def gpu_mem_mb(tr) -> float:
        if tr.device.type == "cuda":
            return round(torch.cuda.memory_reserved(tr.device) / 2 ** 20, 1)
        return 0.0

    def on_train_start(tr):
        run_info["optimizer"] = type(tr.optimizer).__name__
        run_info["learning_rate"] = _initial_lr(tr.optimizer)
        run_info["accumulate"] = int(getattr(tr, "accumulate", 1))
        run_info["batches_per_epoch"] = len(tr.train_loader)
        orig_step = tr.optimizer_step

        def optimizer_step_logged():   # 1 row per real optimizer step (gradient accumulation aware)
            orig_step()
            log.step += 1
            log.train_w.writerow({
                "tag": TAG, "ts_utc": now_utc(), "step": log.step, "epoch": tr.epoch + 1,
                "train_loss": round(_loss_sum(tr.loss_items), 6), "lr": f"{_weight_lr(tr.optimizer):.8g}",
                "gpu_mem_mb": gpu_mem_mb(tr),
            })

        tr.optimizer_step = optimizer_step_logged

    def on_train_epoch_end(tr):
        log.pending_epoch = tr.epoch

    def on_model_save(tr):
        # Ultralytics has just written last.pt for epoch tr.epoch (0-based) -> baseline at the end of epoch 3
        if tr.epoch + 1 == BASELINE_EPOCH:
            from ultralytics.utils.torch_utils import strip_optimizer
            dst = weights_dir / "baseline.pt"
            shutil.copy2(tr.last, dst)
            try:
                strip_optimizer(dst, updates={"coolercheck": {"tag": TAG, "baseline_epoch": BASELINE_EPOCH}})
            except TypeError:  # older Ultralytics without `updates`
                strip_optimizer(dst)
            log.baseline_info = {"file": "baseline.pt", "epoch": BASELINE_EPOCH, "saved_utc": now_utc(),
                                 "source": str(tr.last), "sha256": sha256_file(dst)}
            write_json(weights_dir / "baseline.json", log.baseline_info)
            print(f"\n[train] baseline.pt saved after epoch {BASELINE_EPOCH} -> {dst}", flush=True)

    def on_fit_epoch_end(tr):
        # skip the extra call from final_eval() (epoch+1 trick) and any duplicate
        if log.pending_epoch is None or tr.epoch != log.pending_epoch:
            return
        ep = tr.epoch + 1
        log.pending_epoch = None
        m = tr.metrics or {}
        val_loss = sum(float(v) for k, v in m.items() if k.startswith("val/") and k.endswith("_loss"))
        if ep not in log.logged_epochs:
            log.val_w.writerow({"tag": TAG, "ts_utc": now_utc(), "epoch": ep, "step": log.step,
                                "val_loss": round(val_loss, 6), "val_metric": round(float(m.get("metrics/mAP50(B)", 0.0)), 6)})
            log.logged_epochs.add(ep)
        fit = tr.fitness
        if fit is not None and (log.best_fitness is None or float(fit) > log.best_fitness):
            log.best_fitness, log.best_epoch = float(fit), ep
        elapsed = time.time() - log.t_start
        # persisted every epoch so a resume after a hard crash still adds up the whole train time
        write_json(run_info["state_path"], {"train_seconds": round(run_info["prev_seconds"] + elapsed, 1),
                                            "best_epoch": log.best_epoch, "best_fitness": log.best_fitness})
        done = ep - run_info.get("start_epoch", 0)
        eta_total = elapsed / max(done, 1) * (tr.epochs - run_info.get("start_epoch", 0))
        warn = "  !! projected train time exceeds 60 min" if eta_total / 60 > TRAIN_LIMIT_MIN - 2 else ""
        print(f"\n[progress] epoch {ep}/{tr.epochs} step {log.step} val_loss={val_loss:.4f} "
              f"mAP50={m.get('metrics/mAP50(B)', 0):.4f} elapsed={elapsed / 60:.1f}m "
              f"projected={eta_total / 60:.1f}m{warn}", flush=True)

    return {"on_train_start": on_train_start, "on_train_epoch_end": on_train_epoch_end,
            "on_model_save": on_model_save, "on_fit_epoch_end": on_fit_epoch_end}


def plot_curves(res: Path, out: Path, best_epoch: int | None) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.ticker import MaxNLocator

    def rows(p):
        with open(p, newline="") as f:
            return list(csv.DictReader(f))

    tr, va = rows(res / "train-log.csv"), rows(res / "val-log.csv")
    blue, orange = "#2a78d6", "#eb6834"
    ink, ink2, grid, surface = "#0b0b0b", "#52514e", "#e6e5e0", "#fcfcfb"
    fig, axes = plt.subplots(1, 3, figsize=(16, 4.6), dpi=110, facecolor=surface)
    for ax in axes:
        ax.set_facecolor(surface)
        ax.grid(True, color=grid, linewidth=0.8)
        ax.tick_params(colors=ink2, labelsize=9)
        for s in ("top", "right"):
            ax.spines[s].set_visible(False)
        for s in ("left", "bottom"):
            ax.spines[s].set_color(grid)
        ax.xaxis.set_major_locator(MaxNLocator(integer=True))

    # 1 · train loss per optimizer step (light) + moving average (2px)
    ax = axes[0]
    steps = [int(r["step"]) for r in tr]
    loss = [float(r["train_loss"]) for r in tr]
    if steps:
        ax.plot(steps, loss, color=blue, alpha=0.25, linewidth=0.8)
        k = max(1, len(loss) // 50)
        ma = [sum(loss[max(0, i - k + 1):i + 1]) / len(loss[max(0, i - k + 1):i + 1]) for i in range(len(loss))]
        ax.plot(steps, ma, color=blue, linewidth=2)
    ax.set_title("Train loss per optimizer step (box + cls + dfl)", color=ink, fontsize=11, loc="left")
    ax.set_xlabel("optimizer step", color=ink2)

    # 2 · per-epoch mean train loss vs val loss (same scale, one axis)
    ax = axes[1]
    by_ep: dict[int, list[float]] = {}
    for r in tr:
        by_ep.setdefault(int(r["epoch"]), []).append(float(r["train_loss"]))
    ep_t = sorted(by_ep)
    ax.plot(ep_t, [sum(by_ep[e]) / len(by_ep[e]) for e in ep_t], color=blue, linewidth=2, marker="o", markersize=5,
            label="train loss (epoch mean)")
    ep_v = [int(r["epoch"]) for r in va]
    ax.plot(ep_v, [float(r["val_loss"]) for r in va], color=orange, linewidth=2, marker="o", markersize=5,
            label="val loss")
    ax.legend(frameon=False, fontsize=9, labelcolor=ink2, loc="lower right", bbox_to_anchor=(1.0, 1.0), ncol=2,
              borderaxespad=0.2)
    ax.set_title("Loss per epoch", color=ink, fontsize=11, loc="left")
    ax.set_xlabel("epoch", color=ink2)

    # 3 · val mAP50 per epoch · baseline (epoch 3) and best epoch annotated
    ax = axes[2]
    mp = [float(r["val_metric"]) for r in va]
    ax.plot(ep_v, mp, color=blue, linewidth=2, marker="o", markersize=5)
    for ep, label in ((BASELINE_EPOCH, "baseline.pt"), (best_epoch, "best.pt")):
        if ep in ep_v:
            y = mp[ep_v.index(ep)]
            ax.plot([ep], [y], marker="o", markersize=9, color=blue, markeredgecolor=surface, markeredgewidth=2)
            ax.annotate(f"{label}\nepoch {ep} · {y:.3f}", (ep, y), textcoords="offset points", xytext=(6, -26),
                        fontsize=9, color=ink)
    ax.set_title("Validation mAP50 per epoch", color=ink, fontsize=11, loc="left")
    ax.set_xlabel("epoch", color=ink2)
    fig.suptitle(f"CoolerCheck · YOLO11s · {TAG} · seed {SEED}", color=ink, fontsize=12, x=0.01, ha="left")
    fig.tight_layout()
    fig.savefig(out, facecolor=surface)
    plt.close(fig)


def main() -> None:
    a = parse_args()
    cpu = check_args(a)
    seed_everything(SEED)
    try:
        import cv2  # noqa: F401
    except ImportError as e:
        sys.exit(f"import cv2 failed ({e}) · fix: apt-get install -y libgl1 libglib2.0-0")
    import torch
    import ultralytics
    from ultralytics import YOLO

    if not cpu and not torch.cuda.is_available():
        sys.exit("CUDA is not available · use --device cpu for a rehearsal")

    res = a.results_dir.expanduser().resolve()
    weights_dir = res / "weights"
    data = (a.data or res / "data.yaml").expanduser().resolve()
    if not data.exists():
        sys.exit(f"{data} not found · run ai/train/prepare_data.py first (or set RESULTS_DIR)")
    run_dir = a.runs_dir.expanduser().resolve() / RUN_NAME
    last = run_dir / "weights" / "last.pt"
    if a.resume and not last.exists():
        sys.exit(f"--resume: {last} does not exist")
    weights_dir.mkdir(parents=True, exist_ok=True)

    state_path = run_dir / "b09_state.json"
    prev = json.loads(state_path.read_text()) if a.resume and state_path.exists() else {}
    cfg_path = res / "train-config.json"
    cfg = json.loads(cfg_path.read_text()) if a.resume and cfg_path.exists() else {
        "tag": TAG,
        "base_model": a.model,
        "method": "finetune",
        "seed": SEED,
        "epochs": a.epochs,
        "batch_size": a.batch,
        "learning_rate": a.lr0,
        "image_size": a.imgsz,
        "gpus": 0 if cpu else 1,
        "conf_threshold": None if a.conf_threshold == "auto" else float(a.conf_threshold),
        "selected_checkpoint": "best.pt",
        # extra (not required by the format, kept for reproducibility)
        "nonce": NONCE,
        "classes": CLASS_NAMES,
        "device": "cpu" if cpu else f"cuda:{str(a.device).replace('cuda:', '')}",
        "fraction": a.fraction,
        "optimizer": a.optimizer,
        "close_mosaic": a.close_mosaic,
        "cache": a.cache,
        "amp": a.amp == "true" and not cpu,
        "deterministic": True,
        "early_stopping": False,
        "time_limit_arg": None,
        "baseline": {"file": "baseline.pt", "epoch": BASELINE_EPOCH, "rule": "copy of last.pt right after epoch 3 was saved"},
        "data": str(data),
        "ultralytics": ultralytics.__version__,
        "torch": torch.__version__,
        "rehearsal": cpu or a.fraction < 1,
        "started_utc": now_utc(),
    }
    write_json(cfg_path, cfg)

    run_dir.mkdir(parents=True, exist_ok=True)
    log = Logger(res, resume=a.resume)
    run_info = {"start_epoch": len(log.logged_epochs), "state_path": state_path,
                "prev_seconds": prev.get("train_seconds", 0.0)}
    cbs = make_callbacks(log, weights_dir, run_info)
    if a.resume and (weights_dir / "baseline.json").exists():
        log.baseline_info = json.loads((weights_dir / "baseline.json").read_text())
    if a.resume:
        log.best_epoch, log.best_fitness = prev.get("best_epoch"), prev.get("best_fitness")

    print(f"[train] {TAG} · seed {SEED} · imgsz {cfg['image_size']} · epochs {cfg['epochs']} · batch {cfg['batch_size']} "
          f"· device {a.device} · fraction {cfg.get('fraction')} · {'RESUME from ' + str(last) if a.resume else 'new run'} "
          f"· results -> {res}", flush=True)
    t0 = time.time()
    try:
        if a.resume:
            model = YOLO(str(last))
            for ev, fn in cbs.items():
                model.add_callback(ev, fn)
            model.train(resume=True)
        else:
            model = YOLO(a.model)
            for ev, fn in cbs.items():
                model.add_callback(ev, fn)
            kw = dict(
                data=str(data), epochs=a.epochs, imgsz=a.imgsz, batch=a.batch, device=a.device,
                seed=SEED, deterministic=True, workers=a.workers, fraction=a.fraction,
                project=str(run_dir.parent), name=RUN_NAME, exist_ok=True,
                patience=a.epochs + 1,          # no early stop: the run ends by --epochs only
                optimizer=a.optimizer, close_mosaic=a.close_mosaic, amp=(a.amp == "true" and not cpu),
                cache=(False if a.cache == "false" else a.cache), save=True, val=True, plots=True, verbose=True,
            )
            if a.lr0 is not None:
                kw["lr0"] = a.lr0
            model.train(**kw)              # NOTE: no `time=` argument on purpose
    finally:
        train_seconds = prev.get("train_seconds", 0.0) + (time.time() - t0)
        state = {"train_seconds": round(train_seconds, 1), "best_epoch": log.best_epoch, "best_fitness": log.best_fitness}
        run_dir.mkdir(parents=True, exist_ok=True)
        write_json(state_path, state)
        log.close()
    print(f"[train] training done in {train_seconds / 60:.1f} min", flush=True)

    # ---- weights for the Release
    best_src = run_dir / "weights" / "best.pt"
    if not best_src.exists():
        best_src = last
    shutil.copy2(best_src, weights_dir / "best.pt")
    if not (weights_dir / "baseline.pt").exists():
        sys.exit("baseline.pt was not created (training ended before epoch 3?)")

    # ---- conf_threshold (validation only)
    if cfg.get("conf_threshold") is None:
        from eval_val import select_conf_threshold
        conf, _ = select_conf_threshold(weights_dir / "best.pt", res, int(cfg["image_size"]), a.device, a.eval_batch)
        cfg["conf_threshold"] = conf
        cfg["conf_selection"] = {"method": "max status_agreement on validation (trained) · ties: min wape_total",
                                 "grid": [CONF_GRID[0], CONF_GRID[-1], 0.01], "file": "conf_sweep.csv"}

    cfg.update({
        "learning_rate": run_info.get("learning_rate", cfg.get("learning_rate")),
        "optimizer": run_info.get("optimizer", cfg.get("optimizer")),
        "accumulate": run_info.get("accumulate"),
        "selected_checkpoint": f"best.pt (epoch {log.best_epoch} · highest Ultralytics fitness "
                               "0.1·mAP50 + 0.9·mAP50-95 on the Validation Set)",
        "best_epoch": log.best_epoch,
        "train_seconds": round(train_seconds, 1),
        "finished_utc": now_utc(),
    })
    write_json(cfg_path, cfg)

    plot_curves(res, res / "curves.png", log.best_epoch)

    files = []
    for name in ("best.pt", "baseline.pt"):
        p = weights_dir / name
        files.append({"name": name, "sha256": sha256_file(p), "bytes": p.stat().st_size})
    write_json(res / "model-card.json", {
        "tag": TAG,
        "base_model": a.model if not a.resume else cfg.get("base_model"),
        "train_seconds": round(train_seconds, 1),
        "best_epoch": log.best_epoch,
        "files": files,
        # extra
        "baseline_epoch": BASELINE_EPOCH,
        "classes": CLASS_NAMES,
        "image_size": cfg.get("image_size"),
        "conf_threshold": cfg.get("conf_threshold"),
        "seed": SEED,
        "epochs": cfg.get("epochs"),
        "license": "weights fine-tuned from Ultralytics YOLO11s (AGPL-3.0) · data soda-bottles v4 (CC BY 4.0)",
    })
    print(f"[train] wrote train-log.csv · val-log.csv · curves.png · train-config.json · model-card.json · "
          f"weights/best.pt · weights/baseline.pt in {res}", flush=True)
    if train_seconds / 60 > TRAIN_LIMIT_MIN:
        print(f"[train] WARNING: {train_seconds / 60:.1f} min > {TRAIN_LIMIT_MIN} min limit of phase train", flush=True)


if __name__ == "__main__":
    main()
