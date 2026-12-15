"""Shared constants and rules for CoolerCheck training / validation (block B09).

Spec: /workspace/cwn-a/spec/10_coolercheck.md §2-3, §5-6 and spec/README.md (ระยะ M · รูปแบบของไฟล์ผล).
Pure Python (no torch / ultralytics import) so it can be unit-tested anywhere.
"""
from __future__ import annotations

import datetime as _dt
import hashlib
import json
import os
import random
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction
from pathlib import Path

TAG = os.environ.get("STUDENT_TAG", "hw-3a-omhr9x")
NONCE = "omhr9xwcstrx"
SEED = int(hashlib.sha256(NONCE.encode()).hexdigest()[:8], 16)
assert SEED == 4201905768, SEED  # value fixed by DESIGN.md · guards against an edited nonce

# Model class names = raw class names of the dataset (raw.boxes[].cls) in data.yaml order 0, 1, 2
CLASS_NAMES = ["coca-cola", "fanta", "sprite"]
# raw class name -> key of `answer`
ANSWER_KEY = {"coca-cola": "cola", "fanta": "fanta", "sprite": "sprite"}
ANSWER_KEYS = ["cola", "fanta", "sprite"]
# spellings seen in Roboflow exports, normalised to CLASS_NAMES
NAME_ALIASES = {
    "coca-cola": "coca-cola", "coca cola": "coca-cola", "cocacola": "coca-cola", "coca_cola": "coca-cola",
    "coke": "coca-cola", "cola": "coca-cola",
    "fanta": "fanta",
    "sprite": "sprite",
}

CONF_MIN, CONF_MAX = 0.10, 0.90          # allowed conf_threshold range (README · schema raw)
RAW_CONF_FLOOR = 0.10                    # raw.boxes keeps every box with conf >= 0.10
CONF_GRID = [round(0.10 + 0.01 * i, 2) for i in range(61)]  # 0.10 … 0.70 step 0.01 (B02 decision)

EXPECTED_COUNTS = {"train": 1547, "val": 486}
STATUS_ORDER = ["OK", "WARN", "ALERT", "INVALID"]  # G7 priority low -> high


def results_dir() -> Path:
    """~/hw/results/train (override with env RESULTS_DIR)."""
    return Path(os.environ.get("RESULTS_DIR", str(Path.home() / "hw" / "results" / "train"))).expanduser()


def data_root() -> Path:
    """Where the dataset is downloaded / rebuilt (override with env DATA_ROOT)."""
    return Path(os.environ.get("DATA_ROOT", str(Path.home() / "hw" / "data"))).expanduser()


def now_utc() -> str:
    """UTC ISO 8601 with milliseconds, e.g. 2026-12-20T08:15:30.123Z"""
    return _dt.datetime.now(_dt.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def sha256_file(path: Path, chunk: int = 1 << 20) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(chunk), b""):
            h.update(b)
    return h.hexdigest()


def seed_everything(seed: int = SEED) -> None:
    """Seed python · numpy · torch (CPU + CUDA). Ultralytics gets the same value via train(seed=...)."""
    os.environ["PYTHONHASHSEED"] = str(seed)
    random.seed(seed)
    try:
        import numpy as np
        np.random.seed(seed % (2 ** 32))
    except ImportError:
        pass
    try:
        import torch
        torch.manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.manual_seed_all(seed)
    except ImportError:
        pass


def write_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)


# ---------------------------------------------------------------- rules R1-R4 + G7 (spec §5)

def status_of(counts: dict | None) -> str | None:
    """Status of an answer {"cola", "fanta", "sprite"} by R1-R4 with G7 priority INVALID > ALERT > WARN > OK."""
    if counts is None:
        return None
    vals = [int(counts.get(k, 0)) for k in ANSWER_KEYS]
    t, n = sum(vals), min(vals)
    if t == 0 or t > 45:          # R4
        return "INVALID"
    if t < 10 or n == 0:          # R1 · R2
        return "ALERT"
    if t <= 19 or n in (1, 2):    # R1 · R3
        return "WARN"
    return "OK"                    # R1 (T >= 20)


def count_answer(boxes: list[dict], conf_threshold: float) -> dict:
    """answer = number of boxes with conf >= conf_threshold per class (uses the conf stored in raw)."""
    out = {k: 0 for k in ANSWER_KEYS}
    for b in boxes:
        if float(b["conf"]) >= conf_threshold - 1e-12:
            key = ANSWER_KEY.get(b["cls"])
            if key is not None:
                out[key] += 1
    return out


def pct1(num: int, den: int) -> float | None:
    """num / den × 100 rounded half-up to 1 decimal, computed exactly (no float drift)."""
    if den == 0:
        return None
    f = Fraction(num * 100, den)
    q = Decimal(f.numerator) / Decimal(f.denominator)
    return float(q.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def metrics(pairs: list[tuple[dict | None, dict]]) -> dict:
    """Spec §6. pairs = [(answer or None, truth)] · null answer = status mismatch and counts 0."""
    m = len(pairs)
    agree = 0
    abs_err = {k: 0 for k in ANSWER_KEYS}
    tot = {k: 0 for k in ANSWER_KEYS}
    abs_t = tot_t = 0
    for ans, truth in pairs:
        if ans is not None and status_of(ans) == status_of(truth):
            agree += 1
        a = ans or {k: 0 for k in ANSWER_KEYS}
        for k in ANSWER_KEYS:
            abs_err[k] += abs(int(a.get(k, 0)) - int(truth[k]))
            tot[k] += int(truth[k])
        ta, tt = sum(int(a.get(k, 0)) for k in ANSWER_KEYS), sum(int(truth[k]) for k in ANSWER_KEYS)
        abs_t += abs(ta - tt)
        tot_t += tt
    out = {"M": m, "agree": agree, "status_agreement": pct1(agree, m)}
    for k in ANSWER_KEYS:
        out[f"wape_{k}"] = pct1(abs_err[k], tot[k])
    out["wape_total"] = pct1(abs_t, tot_t)
    return out


def _selftest() -> None:
    # spec §6 worked example
    ex = [((8, 6, 6), (8, 6, 5)), ((12, 12, 0), (12, 11, 0)), ((3, 3, 3), (3, 3, 4)), ((10, 9, 8), (10, 9, 8))]
    d = lambda v: dict(zip(ANSWER_KEYS, v))  # noqa: E731
    r = metrics([(d(a), d(t)) for t, a in ex])
    assert r["status_agreement"] == 50.0 and r["wape_sprite"] == 11.8 and r["wape_total"] == 3.8, r
    # spec §5 edge table + §9 test cases
    cases = {
        (7, 6, 6): "WARN", (8, 6, 6): "OK", (9, 6, 6): "OK",
        (3, 3, 3): "ALERT", (4, 3, 3): "WARN", (5, 3, 3): "WARN",
        (12, 12, 0): "ALERT", (12, 12, 1): "WARN", (12, 12, 2): "WARN", (12, 12, 3): "OK", (12, 12, 4): "OK",
        (20, 18, 6): "OK", (20, 19, 6): "OK", (20, 20, 6): "INVALID",
        (0, 0, 0): "INVALID", (1, 0, 0): "ALERT", (1, 1, 0): "ALERT", (30, 15, 1): "INVALID", (8, 8, 8): "OK",
    }
    for v, want in cases.items():
        assert status_of(d(v)) == want, (v, status_of(d(v)), want)
    # null answer = mismatch, counts 0
    r = metrics([(None, d((0, 0, 0)))])
    assert r["status_agreement"] == 0.0, r
    assert pct1(3, 80) == 3.8 and pct1(1, 8) == 12.5 and pct1(1, 3) == 33.3
    boxes = [{"cls": "coca-cola", "conf": 0.25}, {"cls": "coca-cola", "conf": 0.2499}, {"cls": "sprite", "conf": 0.9}]
    assert count_answer(boxes, 0.25) == {"cola": 1, "fanta": 0, "sprite": 1}
    print("common selftest: OK")


if __name__ == "__main__":
    _selftest()
