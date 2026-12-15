"""M3 · Measure Baseline and the trained model on the Validation Set with the spec formula (spec 10 §6).

phase `eval`:   echo eval > ~/hw/PHASE
    python ai/train/eval_val.py                       # conf_threshold / imgsz from train-config.json
    python ai/train/eval_val.py --select              # sweep conf 0.10…0.90 on validation, store the choice
    python ai/train/eval_val.py --selftest            # formula check (spec §6 worked example) · no GPU needed

Pipeline (same for both models): predict every validation image at the model's imgsz with conf 0.10 (raw keeps every
box with conf >= 0.10, conf rounded to 4 decimals) -> answer = boxes with conf >= conf_threshold per class ->
status by R1-R4 + G7 -> status_agreement · wape_cola · wape_fanta · wape_sprite · wape_total (1 decimal, half-up).

conf_threshold selection (one value, validation only, trained model only): maximise status_agreement; ties -> lower
wape_total -> closer to 0.25 -> lower value. The same value is then used for Baseline and for serving.

Writes to $RESULTS_DIR (default ~/hw/results/train):
    val_predictions.jsonl   1 line per (model, id) · schema of README "schema ของ predictions.jsonl" + `truth`
    val_metrics.json        metrics of baseline and trained + the conf_threshold used
    conf_sweep.csv          only with --select / auto: metrics of the trained model at every threshold
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
import time
import uuid
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (ANSWER_KEY, ANSWER_KEYS, CONF_GRID, CONF_MAX, CONF_MIN, RAW_CONF_FLOOR, TAG,  # noqa: E402
                    _selftest, count_answer, metrics, now_utc, results_dir, sha256_file, write_json)

IMG_EXT = (".jpg", ".jpeg", ".png", ".bmp", ".webp")
PREDICT_IOU, PREDICT_MAX_DET = 0.7, 300  # serving must use the same values (see ai/train/README.md)


# ---------------------------------------------------------------- data

def load_val(res_dir: Path, data_yaml: Path | None = None, verify_sha: bool = True) -> list[dict]:
    """Validation items in split.json order: {"id", "path", "truth"} · truth from the YOLO label file by class name."""
    split = json.loads((res_dir / "split.json").read_text())["val"]
    cfg = yaml.safe_load((data_yaml or res_dir / "data.yaml").read_text())
    names = cfg["names"]
    names = {int(k): v for k, v in names.items()} if isinstance(names, dict) else dict(enumerate(names))
    root = Path(cfg["path"])
    img_dir = root / cfg["val"]
    lbl_dir = Path(str(img_dir).replace("/images", "/labels"))
    by_stem = {p.stem: p for p in img_dir.iterdir() if p.suffix.lower() in IMG_EXT}
    items = []
    for e in split:
        p = by_stem.get(e["id"])
        if p is None:
            sys.exit(f"validation image {e['id']} from split.json not found in {img_dir}")
        if verify_sha and sha256_file(p) != e["sha256"]:
            sys.exit(f"sha256 mismatch for {p} (split.json changed or image replaced)")
        truth = {k: 0 for k in ANSWER_KEYS}
        lf = lbl_dir / f"{p.stem}.txt"
        if lf.exists():
            for line in lf.read_text().split("\n"):
                if line.strip():
                    truth[ANSWER_KEY[names[int(float(line.split()[0]))]]] += 1
        items.append({"id": e["id"], "path": p, "truth": truth})
    return items


# ---------------------------------------------------------------- inference

def predict(weights: Path | str, items: list[dict], imgsz: int, device: str, batch: int = 8) -> dict[str, dict]:
    """id -> {"boxes", "t_send", "t_recv", "status", "error"} · boxes = every box with conf >= 0.10 (conf 4 dp)."""
    from ultralytics import YOLO

    model = YOLO(str(weights))
    names = model.names
    out: dict[str, dict] = {}
    model.predict(str(items[0]["path"]), imgsz=imgsz, conf=RAW_CONF_FLOOR, iou=PREDICT_IOU, device=device,
                  max_det=PREDICT_MAX_DET, verbose=False)  # warm-up
    for i in range(0, len(items), batch):
        chunk = items[i:i + batch]
        t_send = now_utc()
        try:
            res = model.predict([str(it["path"]) for it in chunk], imgsz=imgsz, conf=RAW_CONF_FLOOR, iou=PREDICT_IOU,
                                device=device, max_det=PREDICT_MAX_DET, batch=len(chunk), verbose=False)
            t_recv = now_utc()
            for it, r in zip(chunk, res):
                boxes = []
                for c, cf, xy in zip(r.boxes.cls.tolist(), r.boxes.conf.tolist(), r.boxes.xyxy.tolist()):
                    cf = round(float(cf), 4)
                    if cf >= RAW_CONF_FLOOR:
                        boxes.append({"cls": names[int(c)], "conf": cf, "xyxy": [round(float(v), 1) for v in xy]})
                boxes.sort(key=lambda b: -b["conf"])
                out[it["id"]] = {"boxes": boxes, "t_send": t_send, "t_recv": t_recv, "status": 200, "error": None}
        except Exception as e:  # noqa: BLE001 · an error line is still written (answer null)
            t_recv = now_utc()
            for it in chunk:
                out[it["id"]] = {"boxes": None, "t_send": t_send, "t_recv": t_recv, "status": 0,
                                 "error": f"{type(e).__name__}: {e}"[:300]}
        print(f"\r[eval] {Path(str(weights)).name}: {min(i + batch, len(items))}/{len(items)}", end="", flush=True)
    print(flush=True)
    return out


# ---------------------------------------------------------------- metrics / selection

def score(items: list[dict], preds: dict[str, dict], conf: float) -> dict:
    pairs = []
    for it in items:
        p = preds[it["id"]]
        pairs.append((count_answer(p["boxes"], conf) if p["boxes"] is not None else None, it["truth"]))
    return metrics(pairs)


def sweep(items: list[dict], preds: dict[str, dict], grid=CONF_GRID) -> list[dict]:
    return [{"conf_threshold": c, **score(items, preds, c)} for c in grid]


def select_conf(rows: list[dict]) -> dict:
    """max status_agreement -> min wape_total -> closest to 0.25 -> lowest conf."""
    def key(r):
        wt = r["wape_total"] if r["wape_total"] is not None else 1e9
        return (-r["status_agreement"], wt, abs(r["conf_threshold"] - 0.25), r["conf_threshold"])
    return sorted(rows, key=key)[0]


def write_sweep_csv(path: Path, rows: list[dict]) -> None:
    cols = ["tag", "conf_threshold", "status_agreement", "wape_cola", "wape_fanta", "wape_sprite", "wape_total", "agree", "M"]
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({"tag": TAG, **r})


def select_conf_threshold(weights: Path, res_dir: Path, imgsz: int, device: str, batch: int = 8,
                          items: list[dict] | None = None) -> tuple[float, list[dict]]:
    """Used by train.py --conf-threshold auto: sweep on validation with the trained model, write conf_sweep.csv."""
    items = items or load_val(res_dir)
    rows = sweep(items, predict(weights, items, imgsz, device, batch))
    write_sweep_csv(res_dir / "conf_sweep.csv", rows)
    best = select_conf(rows)
    print(f"[eval] selected conf_threshold {best['conf_threshold']} · status_agreement {best['status_agreement']} "
          f"· wape_total {best['wape_total']} (validation, trained model)", flush=True)
    return best["conf_threshold"], rows


# ---------------------------------------------------------------- main

def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--results-dir", type=Path, default=results_dir())
    ap.add_argument("--data", type=Path, help="data.yaml (default <results-dir>/data.yaml)")
    ap.add_argument("--trained", type=Path, help="default <results-dir>/weights/best.pt")
    ap.add_argument("--baseline", type=Path, help="default <results-dir>/weights/baseline.pt")
    ap.add_argument("--conf-threshold", default=None, help="float 0.10–0.90 · 'auto' = sweep · default: train-config.json")
    ap.add_argument("--select", action="store_true", help="same as --conf-threshold auto")
    ap.add_argument("--imgsz", type=int, default=None, help="default: image_size of train-config.json")
    ap.add_argument("--device", default="0", help="'0' (one GPU) or 'cpu'")
    ap.add_argument("--batch", type=int, default=8)
    ap.add_argument("--no-verify-sha", action="store_true")
    ap.add_argument("--selftest", action="store_true", help="check the formulas against spec §6 and exit")
    args = ap.parse_args()

    if args.selftest:
        _selftest()
        return

    res = args.results_dir
    cfg_path = res / "train-config.json"
    cfg = json.loads(cfg_path.read_text()) if cfg_path.exists() else {}
    imgsz = args.imgsz or cfg.get("image_size") or 1280
    conf_arg = "auto" if args.select else (args.conf_threshold if args.conf_threshold is not None else cfg.get("conf_threshold"))
    if conf_arg is None:
        conf_arg = "auto"
    trained = args.trained or res / "weights" / "best.pt"
    baseline = args.baseline or res / "weights" / "baseline.pt"
    for w in (trained, baseline):
        if not Path(w).exists():
            sys.exit(f"missing weights {w} (run train.py first)")

    items = load_val(res, args.data, verify_sha=not args.no_verify_sha)
    print(f"[eval] validation images: {len(items)} · imgsz {imgsz} · device {args.device}", flush=True)
    t0 = time.time()
    preds = {"trained": predict(trained, items, imgsz, args.device, args.batch)}

    sweep_rows = None
    if str(conf_arg) == "auto":
        sweep_rows = sweep(items, preds["trained"])
        write_sweep_csv(res / "conf_sweep.csv", sweep_rows)
        conf = select_conf(sweep_rows)["conf_threshold"]
        if cfg:  # keep train-config.json the single source of the chosen value
            cfg["conf_threshold"] = conf
            cfg["conf_selection"] = {"method": "max status_agreement on validation (trained) · ties: min wape_total",
                                     "grid": [CONF_GRID[0], CONF_GRID[-1], 0.01], "file": "conf_sweep.csv"}
            write_json(cfg_path, cfg)
    else:
        conf = float(conf_arg)
    if not CONF_MIN - 1e-9 <= conf <= CONF_MAX + 1e-9:
        sys.exit(f"conf_threshold {conf} outside {CONF_MIN}–{CONF_MAX}")

    preds["baseline"] = predict(baseline, items, imgsz, args.device, args.batch)

    out_path = res / "val_predictions.jsonl"
    tmp = out_path.with_suffix(".jsonl.tmp")
    with open(tmp, "w") as f:
        for model_name in ("baseline", "trained"):
            for it in items:
                p = preds[model_name][it["id"]]
                ok = p["boxes"] is not None
                line = {
                    "tag": TAG, "id": it["id"], "model": model_name, "request_id": uuid.uuid4().hex,
                    "x_upstream": f"local:{args.device}", "t_send": p["t_send"], "t_recv": p["t_recv"],
                    "status": p["status"],
                    "raw": {"boxes": p["boxes"] if ok else [], "conf_threshold": conf, "imgsz": imgsz},
                    "answer": count_answer(p["boxes"], conf) if ok else None,
                    "truth": it["truth"], "error": p["error"],
                }
                f.write(json.dumps(line, ensure_ascii=False) + "\n")
    tmp.replace(out_path)

    # recompute from the written file (what the checker does) so the reported numbers are exactly reproducible
    rows = [json.loads(x) for x in out_path.read_text().splitlines()]
    result = {"tag": TAG, "conf_threshold": conf, "imgsz": imgsz, "M": len(items),
              "seconds": round(time.time() - t0, 1), "created_utc": now_utc()}
    for model_name in ("baseline", "trained"):
        result[model_name] = metrics([(r["answer"], r["truth"]) for r in rows if r["model"] == model_name])
        for r in rows:
            if r["model"] == model_name and r["answer"] is not None:
                assert r["answer"] == count_answer(r["raw"]["boxes"], r["raw"]["conf_threshold"]), r["id"]
    result["delta_status_agreement"] = round(result["trained"]["status_agreement"] - result["baseline"]["status_agreement"], 1)
    if sweep_rows:
        result["conf_sweep"] = sweep_rows
    write_json(res / "val_metrics.json", result)

    print(f"[eval] conf_threshold {conf} · imgsz {imgsz} · M {len(items)}")
    print(f"{'model':<9} {'status_agr':>10} {'wape_cola':>10} {'wape_fanta':>11} {'wape_sprite':>12} {'wape_total':>11}")
    for m in ("baseline", "trained"):
        r = result[m]
        print(f"{m:<9} {r['status_agreement']:>10} {r['wape_cola']!s:>10} {r['wape_fanta']!s:>11} "
              f"{r['wape_sprite']!s:>12} {r['wape_total']!s:>11}")
    print(f"[eval] trained − baseline = {result['delta_status_agreement']} · wrote {out_path} · val_metrics.json", flush=True)


if __name__ == "__main__":
    main()
