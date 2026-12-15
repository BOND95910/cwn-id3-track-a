"""M1 · Download soda-bottles v4 (Roboflow 100) and build the CoolerCheck training dataset.

phase `setup`:   echo setup > ~/hw/PHASE
    export ROBOFLOW_API_KEY=...            # from env only · never written to any file
    python ai/train/prepare_data.py

What it does
  1. Download `roboflow-100/soda-bottles` version 4 in YOLO format into $DATA_ROOT/raw/ (skip if present,
     or use --src for an already-extracted copy).
  2. Uses ONLY the Training Set (1,547 images) and the Validation Set (486 images). The Test Set is never read;
     by default its folder is deleted right after download so nothing can use it by mistake (--keep-test to keep).
  3. Maps classes BY NAME (not by id) to data.yaml ids 0 coca-cola · 1 fanta · 2 sprite and rewrites the labels into
     $DATA_ROOT/coolercheck/{train,valid}/ (images are hard-linked, labels re-written with the new ids).
     answer keys: coca-cola -> cola · fanta -> fanta · sprite -> sprite.
  4. Writes to $RESULTS_DIR (default ~/hw/results/train):
       data.yaml     the dataset config used for training (absolute path · names 0..2)
       split.json    {"train": [{"id","sha256"}...], "val": [...]}  id = image file stem · sha256 of the image file
       DATA-CARD.md  counts per split and per class, bottles per image, status distribution (R1-R4 + G7) of the truth
"""
from __future__ import annotations

import argparse
import os
import shutil
import statistics
import sys
from collections import Counter
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (ANSWER_KEY, ANSWER_KEYS, CLASS_NAMES, EXPECTED_COUNTS, NAME_ALIASES, SEED, STATUS_ORDER,  # noqa: E402
                    TAG, data_root, now_utc, results_dir, sha256_file, status_of, write_json)

RF_WORKSPACE, RF_PROJECT, RF_VERSION = "roboflow-100", "soda-bottles", 4
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
SPLITS = {"train": "train", "val": "valid"}  # split.json key -> Roboflow folder (test is deliberately absent)


def download(raw_dir: Path, fmt: str) -> Path:
    key = os.environ.get("ROBOFLOW_API_KEY", "").strip()
    if not key:
        sys.exit("ROBOFLOW_API_KEY is not set (export it in the shell · do not write it into any file)")
    try:
        from roboflow import Roboflow
    except ImportError:
        sys.exit("pip install roboflow   (see ai/train/requirements.txt)")
    raw_dir.parent.mkdir(parents=True, exist_ok=True)
    print(f"[setup] downloading {RF_WORKSPACE}/{RF_PROJECT} v{RF_VERSION} ({fmt}) -> {raw_dir}", flush=True)
    rf = Roboflow(api_key=key)
    ds = rf.workspace(RF_WORKSPACE).project(RF_PROJECT).version(RF_VERSION).download(fmt, location=str(raw_dir))
    return Path(getattr(ds, "location", raw_dir))


def find_root(src: Path) -> Path:
    """Folder that holds data.yaml + train/ + valid/ (Roboflow zips sometimes add one extra level)."""
    for cand in [src, *sorted(p.parent for p in src.rglob("data.yaml"))]:
        if (cand / "data.yaml").exists() and (cand / "train").is_dir() and (cand / "valid").is_dir():
            return cand
    sys.exit(f"no data.yaml with train/ and valid/ under {src}")


def build_class_map(raw_names) -> dict[int, int | None]:
    """raw class id -> new id (0 coca-cola · 1 fanta · 2 sprite) or None for a name outside the 3 classes."""
    if isinstance(raw_names, dict):
        items = sorted((int(k), v) for k, v in raw_names.items())
    else:
        items = list(enumerate(raw_names))
    cmap = {}
    for rid, name in items:
        norm = NAME_ALIASES.get(str(name).strip().lower())
        cmap[rid] = CLASS_NAMES.index(norm) if norm else None
    found = {CLASS_NAMES[v] for v in cmap.values() if v is not None}
    if found != set(CLASS_NAMES):
        sys.exit(f"raw data.yaml names {items} do not contain all of {CLASS_NAMES}")
    return cmap


def link_or_copy(src: Path, dst: Path) -> None:
    if dst.exists():
        dst.unlink()
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def process_split(raw_root: Path, out_root: Path, folder: str, cmap: dict, drop_unknown: bool):
    img_dir, lbl_dir = raw_root / folder / "images", raw_root / folder / "labels"
    out_img, out_lbl = out_root / folder / "images", out_root / folder / "labels"
    if out_root.joinpath(folder).exists():
        shutil.rmtree(out_root / folder)
    out_img.mkdir(parents=True)
    out_lbl.mkdir(parents=True)
    images = sorted(p for p in img_dir.iterdir() if p.suffix.lower() in IMG_EXT)
    entries, per_image, unknown, empty, sizes = [], [], Counter(), 0, Counter()
    seen = set()
    for p in images:
        iid = p.stem
        if iid in seen:
            sys.exit(f"duplicate image id {iid} in {folder}")
        seen.add(iid)
        rows = []
        lf = lbl_dir / f"{p.stem}.txt"
        if lf.exists():
            for line in lf.read_text().splitlines():
                parts = line.split()
                if not parts:
                    continue
                new = cmap.get(int(float(parts[0])))
                if new is None:
                    unknown[parts[0]] += 1
                    if not drop_unknown:
                        sys.exit(f"{lf}: class id {parts[0]} is not coca-cola/fanta/sprite (use --drop-unknown)")
                    continue
                rows.append(" ".join([str(new), *parts[1:]]))
        if not rows:
            empty += 1
        link_or_copy(p, out_img / p.name)
        (out_lbl / f"{p.stem}.txt").write_text("\n".join(rows) + ("\n" if rows else ""))
        counts = {k: 0 for k in ANSWER_KEYS}
        for r in rows:
            counts[ANSWER_KEY[CLASS_NAMES[int(r.split()[0])]]] += 1
        per_image.append(counts)
        entries.append({"id": iid, "sha256": sha256_file(p)})
        try:
            from PIL import Image
            with Image.open(p) as im:
                sizes[f"{im.width}x{im.height}"] += 1
        except Exception:  # noqa: BLE001 · size is informational only
            sizes["unknown"] += 1
    return entries, per_image, unknown, empty, sizes


def split_stats(per_image: list[dict]) -> dict:
    tot = [sum(c.values()) for c in per_image]
    st = Counter(status_of(c) for c in per_image)
    return {
        "images": len(per_image),
        "boxes": {k: sum(c[k] for c in per_image) for k in ANSWER_KEYS},
        "images_with": {k: sum(1 for c in per_image if c[k] > 0) for k in ANSWER_KEYS},
        "boxes_total": sum(tot),
        "mean_T": round(statistics.mean(tot), 2) if tot else 0,
        "median_T": statistics.median(tot) if tot else 0,
        "max_T": max(tot) if tot else 0,
        "min_T": min(tot) if tot else 0,
        "T_bins": {
            "0": sum(1 for t in tot if t == 0), "1-9": sum(1 for t in tot if 1 <= t <= 9),
            "10-19": sum(1 for t in tot if 10 <= t <= 19), "20-45": sum(1 for t in tot if 20 <= t <= 45),
            ">45": sum(1 for t in tot if t > 45),
        },
        "N_bins": {"0": sum(1 for c in per_image if min(c.values()) == 0),
                   "1-2": sum(1 for c in per_image if min(c.values()) in (1, 2)),
                   ">=3": sum(1 for c in per_image if min(c.values()) >= 3)},
        "status": {s: st.get(s, 0) for s in STATUS_ORDER},
    }


def data_card(stats: dict, raw_names, cmap, info: dict) -> str:
    tr, va = stats["train"], stats["val"]
    L = [
        f"# DATA-CARD · CoolerCheck · `{TAG}`",
        "",
        f"สร้างโดย `ai/train/prepare_data.py` เมื่อ {info['created_utc']} (UTC) · seed `{SEED}` (ไม่มีการสุ่มแบ่งข้อมูล ใช้ split ทางการของ Dataset)",
        "",
        "## ที่มา",
        "",
        "| เรื่อง | ค่า |",
        "|---|---|",
        f"| Dataset | [`{RF_WORKSPACE}/{RF_PROJECT}` รุ่น {RF_VERSION}](https://universe.roboflow.com/{RF_WORKSPACE}/{RF_PROJECT}/dataset/{RF_VERSION}) · Roboflow 100 |",
        "| สัญญาอนุญาต | CC BY 4.0 (ต้องอ้างที่มา: Roboflow 100 · soda-bottles) |",
        f"| รูปแบบ | YOLO (`{info['format']}`) · กรอบ normalised cx cy w h |",
        f"| ขนาดภาพ | {', '.join(f'{k}: {v}' for k, v in sorted(info['sizes'].items()))} |",
        "| ใช้ | **Training Set** ทั้งหมด → `train` · **Validation Set** ทั้งหมด → `val` (เลือก checkpoint และ `conf_threshold`) |",
        f"| ไม่ใช้ | **Test Set (216 ภาพ)** ไม่ถูกอ่าน ไม่อยู่ใน `data.yaml` ไม่อยู่ใน `split.json` · {info['test_note']} |",
        "",
        "## การแปลงคลาส (ยึดชื่อคลาส ไม่ยึดเลข)",
        "",
        "| เลขเดิม | ชื่อในเฉลยดิบ | เลขใน `data.yaml` ที่เทรน | key ของ `answer` |",
        "|---|---|---|---|",
    ]
    items = sorted((int(k), v) for k, v in raw_names.items()) if isinstance(raw_names, dict) else list(enumerate(raw_names))
    for rid, name in items:
        new = cmap.get(rid)
        L.append(f"| {rid} | `{name}` | " + (f"{new} (`{CLASS_NAMES[new]}`) | `{ANSWER_KEY[CLASS_NAMES[new]]}`" if new is not None else "— (ตัดทิ้ง) | —") + " |")
    L += [
        "",
        "## จำนวน",
        "",
        "| ชุด | ภาพ | กรอบ `cola` | กรอบ `fanta` | กรอบ `sprite` | กรอบรวม | ขวดเฉลี่ยต่อภาพ (T) | มัธยฐาน T | ต่ำสุด–สูงสุด T |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---|",
    ]
    for name, s in (("train", tr), ("val", va)):
        L.append(f"| `{name}` | {s['images']:,} | {s['boxes']['cola']:,} | {s['boxes']['fanta']:,} | {s['boxes']['sprite']:,} | "
                 f"{s['boxes_total']:,} | {s['mean_T']} | {s['median_T']} | {s['min_T']}–{s['max_T']} |")
    L.append(f"| **รวม** | **{tr['images'] + va['images']:,}** | {tr['boxes']['cola'] + va['boxes']['cola']:,} | "
             f"{tr['boxes']['fanta'] + va['boxes']['fanta']:,} | {tr['boxes']['sprite'] + va['boxes']['sprite']:,} | "
             f"{tr['boxes_total'] + va['boxes_total']:,} | | | |")
    L += [
        "",
        f"ตรงกับโจทย์: train {EXPECTED_COUNTS['train']:,} ภาพ → **{'ตรง' if tr['images'] == EXPECTED_COUNTS['train'] else 'ไม่ตรง'}** · "
        f"val {EXPECTED_COUNTS['val']:,} ภาพ → **{'ตรง' if va['images'] == EXPECTED_COUNTS['val'] else 'ไม่ตรง'}**",
        "",
        "### จำนวนภาพที่มีแต่ละยี่ห้อ",
        "",
        "| ชุด | มี `cola` | มี `fanta` | มี `sprite` | ภาพที่ไม่มีกรอบเลย |",
        "|---|---:|---:|---:|---:|",
        f"| `train` | {tr['images_with']['cola']} | {tr['images_with']['fanta']} | {tr['images_with']['sprite']} | {info['empty']['train']} |",
        f"| `val` | {va['images_with']['cola']} | {va['images_with']['fanta']} | {va['images_with']['sprite']} | {info['empty']['val']} |",
        "",
        "## การกระจายตามกติกา R1–R4 (คิดจากเฉลย)",
        "",
        "| ชุด | T = 0 | T 1–9 | T 10–19 | T 20–45 | T > 45 | N = 0 | N 1–2 | N ≥ 3 |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for name, s in (("train", tr), ("val", va)):
        b, n = s["T_bins"], s["N_bins"]
        L.append(f"| `{name}` | {b['0']} | {b['1-9']} | {b['10-19']} | {b['20-45']} | {b['>45']} | {n['0']} | {n['1-2']} | {n['>=3']} |")
    L += [
        "",
        "| ชุด | `OK` | `WARN` | `ALERT` | `INVALID` |",
        "|---|---:|---:|---:|---:|",
    ]
    for name, s in (("train", tr), ("val", va)):
        st = s["status"]
        L.append(f"| `{name}` | {st['OK']} ({st['OK'] / max(s['images'], 1):.1%}) | {st['WARN']} ({st['WARN'] / max(s['images'], 1):.1%}) | "
                 f"{st['ALERT']} ({st['ALERT'] / max(s['images'], 1):.1%}) | {st['INVALID']} ({st['INVALID'] / max(s['images'], 1):.1%}) |")
    L += [
        "",
        "## ข้อสังเกต",
        "",
        f"- ขวดเฉลี่ยต่อภาพ train {tr['mean_T']} · val {va['mean_T']}: train ส่วนมากเป็นตู้เต็ม ส่วน val มีตู้ที่ของเหลือน้อยมากกว่า "
        "การกระจายจึงต่างกัน (distribution shift) · จึงเลือก checkpoint และ `conf_threshold` บน val เท่านั้น",
        "- `status_agreement` ไวต่อการนับขาด/เกินรอบเส้น T = 10 · T = 20 · N = 1–3 · T = 45 ดูจำนวนภาพในแต่ละช่วงจากตารางด้านบน",
        f"- กรอบที่คลาสไม่อยู่ใน 3 ยี่ห้อ: {dict(info['unknown']) or 'ไม่มี'}",
        "",
        "## ไฟล์",
        "",
        "- `data.yaml` — config ที่ใช้เทรน (path แบบ absolute · names 0 `coca-cola` · 1 `fanta` · 2 `sprite` · ไม่มี key `test`)",
        "- `split.json` — `train` และ `val`: รายการ `{\"id\", \"sha256\"}` · `id` = ชื่อไฟล์ภาพไม่รวมนามสกุล · `sha256` ของไฟล์ภาพ",
        "",
    ]
    return "\n".join(L)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", type=Path, help="already-extracted Roboflow export (skip download)")
    ap.add_argument("--data-root", type=Path, default=data_root(), help="default $DATA_ROOT or ~/hw/data")
    ap.add_argument("--results-dir", type=Path, default=results_dir(), help="default $RESULTS_DIR or ~/hw/results/train")
    ap.add_argument("--format", default="yolov11", help="Roboflow export format (yolov11 · yolov8 have the same layout)")
    ap.add_argument("--keep-test", action="store_true", help="do not delete the downloaded test/ folder")
    ap.add_argument("--drop-unknown", action="store_true", help="drop labels whose class is not one of the 3 brands")
    ap.add_argument("--allow-count-mismatch", action="store_true",
                    help="rehearsal only: do not stop when image counts differ from 1,547 / 486")
    args = ap.parse_args()

    raw_dir = args.data_root / "raw" / f"{RF_PROJECT}-{RF_VERSION}"
    if args.src:
        src = args.src.expanduser().resolve()
    elif raw_dir.exists() and any(raw_dir.rglob("data.yaml")):
        print(f"[setup] using existing download {raw_dir}", flush=True)
        src = raw_dir
    else:
        src = download(raw_dir, args.format)
    root = find_root(src)

    test_note = "ไม่ได้ดาวน์โหลดผ่านสคริปต์นี้"
    if (root / "test").exists():
        if args.keep_test or args.src:
            test_note = f"โฟลเดอร์ `test/` ยังอยู่ที่แหล่งเดิมแต่ไม่ถูกอ่าน"
        else:
            shutil.rmtree(root / "test")
            test_note = "ลบโฟลเดอร์ `test/` ทิ้งทันทีหลังดาวน์โหลดโดยไม่อ่านไฟล์ใน"
    else:
        test_note = "ไม่มีโฟลเดอร์ `test/` ในแหล่งข้อมูล"

    raw_yaml = yaml.safe_load((root / "data.yaml").read_text())
    raw_names = raw_yaml["names"]
    cmap = build_class_map(raw_names)
    print(f"[setup] raw names {raw_names} -> map {cmap}", flush=True)

    out_root = args.data_root.resolve() / "coolercheck"
    out_root.mkdir(parents=True, exist_ok=True)
    split, stats, unknown, empty, sizes = {}, {}, Counter(), {}, Counter()
    for key, folder in SPLITS.items():
        entries, per_image, unk, emp, sz = process_split(root, out_root, folder, cmap, args.drop_unknown)
        split[key], stats[key], empty[key] = entries, split_stats(per_image), emp
        unknown.update(unk)
        sizes.update(sz)
        print(f"[setup] {key}: {len(entries)} images · boxes {stats[key]['boxes']} · mean T {stats[key]['mean_T']}", flush=True)

    bad = [k for k in SPLITS if len(split[k]) != EXPECTED_COUNTS[k]]
    if bad and not args.allow_count_mismatch:
        sys.exit(f"image counts {[(k, len(split[k])) for k in SPLITS]} != {EXPECTED_COUNTS} (wrong dataset version?)")

    data_cfg = {
        "path": str(out_root),
        "train": "train/images",
        "val": "valid/images",
        "nc": len(CLASS_NAMES),
        "names": {i: n for i, n in enumerate(CLASS_NAMES)},
    }
    header = (f"# CoolerCheck · {TAG} · {RF_WORKSPACE}/{RF_PROJECT} v{RF_VERSION} (CC BY 4.0) · Test Set not used\n"
              "# answer keys: coca-cola -> cola · fanta -> fanta · sprite -> sprite\n")
    body = header + yaml.safe_dump(data_cfg, sort_keys=False, allow_unicode=True)
    (out_root / "data.yaml").write_text(body)
    args.results_dir.mkdir(parents=True, exist_ok=True)
    (args.results_dir / "data.yaml").write_text(body)
    write_json(args.results_dir / "split.json", {"train": split["train"], "val": split["val"]})
    info = {"created_utc": now_utc(), "format": args.format, "sizes": sizes, "test_note": test_note,
            "unknown": unknown, "empty": empty}
    (args.results_dir / "DATA-CARD.md").write_text(data_card(stats, raw_names, cmap, info), encoding="utf-8")
    print(f"[setup] wrote {args.results_dir}/data.yaml · split.json · DATA-CARD.md", flush=True)


if __name__ == "__main__":
    main()
