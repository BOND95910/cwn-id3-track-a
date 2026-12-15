"""D5: list Test Cases that fail only under BUG_MODE=1 (vs the BUG_MODE=0 run). Prints a markdown table.

    python -X utf8 bughunt_diff.py [results.json] [../evidence/bughunt/results.json]
"""
import sys
from pathlib import Path

from make_report import load

HERE = Path(__file__).resolve().parent
base = load(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "results.json")[1]
bug = load(Path(sys.argv[2]) if len(sys.argv) > 2 else HERE.parent / "evidence" / "bughunt" / "results.json")[1]
failed = lambda r: r["status"] not in ("passed", "skipped")
print("| รหัส | BUG_MODE=0 | BUG_MODE=1 | ข้อความที่ตรวจไม่ผ่านใน BUG_MODE=1 |")
print("|---|---|---|---|")
for tc, r in bug.items():
    if failed(r) and not failed(base[tc]):
        print(f"| {tc} | {base[tc]['status']} | {r['status']} | {r['err'].replace('|', '/')} |")
print()
print("both runs failed:", [t for t, r in bug.items() if failed(r) and failed(base[t])])
print("fail only in BUG_MODE=0:", [t for t, r in bug.items() if failed(base[t]) and not failed(r)])
