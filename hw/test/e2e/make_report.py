"""Generate hw/test/TEST-REPORT.md from e2e/results.json (numbers are never typed by hand).

    python -X utf8 make_report.py

Inputs: results.json (D4 run, BUG_MODE=0) · results-run2.json (2nd run for E5, optional) ·
results-art.json / results-art-run2.json (TC-ART-1 run after phase M, optional; replaces its D4 skip) ·
results-postfix.json + results-retest-telemetry.json (full rerun and 2-TC retest after fix 35775c0, optional;
section 4.1 only, the D4 tables stay as run) ·
failure-classes.json (class + one-line reason for every failed Test Case, written after analysing the run) ·
../TEST-PLAN.md (level Must/Should, traceability) · ../../evidence/gif/*.gif
"""
import json
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
TEST = HERE.parent
GIF_DIR = TEST.parent / "evidence" / "gif"
BKK = timezone(timedelta(hours=7))  # Asia/Bangkok has no DST


def specs(suite):
    for sp in suite.get("specs", []):
        yield sp
    for child in suite.get("suites", []):
        yield from specs(child)


def load(path):
    data = json.loads(path.read_text(encoding="utf8"))
    out = {}
    for suite in data["suites"]:
        for sp in specs(suite):
            t = sp["tests"][0]
            r = t["results"][-1]
            ann = {a["type"]: a.get("description", "") for a in t.get("annotations", []) + r.get("annotations", [])}
            msg = re.sub(r"\x1b\[[0-9;]*m", "", (r.get("errors") or [{}])[0].get("message", "")).strip().splitlines()
            keep = [l.strip() for l in msg[1:] if re.match(r"\s*(Locator|Expected|Received)\b", l)][:4]
            err = " · ".join(msg[:1] + keep)
            out[sp["title"].split()[0]] = {"title": sp["title"], "status": r["status"], "ms": r.get("duration", 0), "ann": ann, "err": err}
    return data["stats"], out


def plan_rows():
    rows, fr, br = {}, [], []
    section = ""
    for line in (TEST / "TEST-PLAN.md").read_text(encoding="utf8").splitlines():
        if line.startswith("### "):
            section = line
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if line.startswith("| TC-"):
            rows[cells[0]] = {"name": cells[1], "level": cells[3]}
        elif section.startswith("### 3.1") and line.startswith("| FR-"):
            fr.append((cells[0], "TC-" in cells[2]))
        elif section.startswith("### 3.2") and re.match(r"\| [GR]\d", line):
            br.append((cells[0], "TC-" in cells[2]))
    return rows, fr, br


def gif_info(tc):
    p = GIF_DIR / f"{tc}.gif"
    if not p.exists():
        return None
    with Image.open(p) as im:
        ms = 0
        for i in range(im.n_frames):
            im.seek(i)
            ms += im.info.get("duration", 100)
    return {"path": f"evidence/gif/{tc}.gif", "kb": p.stat().st_size / 1024, "s": ms / 1000}


def sh(*cmd, cwd=None):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, cwd=cwd, shell=False).stdout.strip()
    except OSError:
        return "?"


RESULT = {"passed": "ผ่าน", "failed": "ไม่ผ่าน", "timedOut": "ไม่ผ่าน (หมดเวลา)", "interrupted": "ไม่ผ่าน (ถูกขัดจังหวะ)"}


def outcome(r):
    if r["status"] == "skipped":
        return "skipped"
    return "passed" if r["status"] == "passed" else "failed"


def tally(res, plan):
    """[passed, total] per level."""
    level = {"Must": [0, 0], "Should": [0, 0]}
    for tc, p in plan.items():
        level[p["level"]][1] += 1
        level[p["level"]][0] += outcome(res[tc]) == "passed"
    return level


def started_at(stats):
    return datetime.fromisoformat(stats["startTime"].replace("Z", "+00:00")).astimezone(BKK)


def late(name):
    """Separate run of TC-ART-1 after phase M (TEST-PLAN 1.2): its results replace the D4 run's skip."""
    p = HERE / name
    if not p.exists():
        return None, {}
    stats, res = load(p)
    return started_at(stats), res


def main():
    stats, res = load(HERE / "results.json")
    art_at, art = late("results-art.json")
    res.update(art)
    run2_path = HERE / "results-run2.json"
    run2 = load(run2_path)[1] if run2_path.exists() else None
    if run2 is not None:
        run2.update(late("results-art-run2.json")[1])
    plan, fr, br = plan_rows()
    classes = json.loads((HERE / "failure-classes.json").read_text(encoding="utf8"))
    started = started_at(stats)

    ids = list(plan)  # plan order
    missing = [i for i in ids if i not in res]
    assert not missing, f"Test Case without a test(): {missing}"
    lines = []
    w = lines.append

    count = {"passed": 0, "failed": 0, "skipped": 0}
    by_class = {}
    level = tally(res, plan)
    table = []
    for n, tc in enumerate(ids, 1):
        r, p = res[tc], plan[tc]
        o = outcome(r)
        count[o] += 1
        g = gif_info(tc)
        gif = f"[`{g['path']}`](../{g['path']}) ({g['s']:.1f} วิ · {g['kb']:.0f} KB)" if g else "—"
        cls, why = "", ""
        if o == "failed":
            c = classes.get(tc)
            cls = c["class"] if c else "**ยังไม่จัด**"
            why = c["reason"] if c else r["err"]
            by_class[cls] = by_class.get(cls, 0) + 1
        elif o == "skipped":
            res_txt = r["ann"].get("skip", "")
            cls, why = "ยังไม่รัน", f"{res_txt} · ยังไม่มี GIF" if res_txt else "ยังไม่มี GIF"
        if tc in art:
            why = " · ".join(x for x in (why, f"รันแยกหลังจบระยะ M {art_at:%Y-%m-%d %H:%M} (`e2e/results-art.json`)") if x)
        shown = {"passed": "ผ่าน", "failed": RESULT.get(r["status"], "ไม่ผ่าน"), "skipped": "ยังไม่รัน"}[o]
        table.append(f"| {n} | {tc} | {p['level']} | {shown} | {r['ms'] / 1000:.1f} | {gif} | {cls} | {why} |")

    total = len(ids)
    head = sh("git", "rev-parse", "--short", "HEAD", cwd=str(TEST.parent))
    stamp = res.get("TC-SYS-1", {}).get("ann", {}).get("build-stamp", "")
    built = re.search(r"commit=([0-9a-f]{7})", stamp)
    commit = f"`{built.group(1)}` ตาม `build-stamp` (HEAD ตอนสร้างรายงาน `{head}`)" if built else f"`{head}`"
    pw = json.loads((HERE / "node_modules" / "@playwright" / "test" / "package.json").read_text())["version"]
    gifs = [gif_info(t) for t in ids]
    gifs = [g for g in gifs if g]

    w("# TEST REPORT · CoolerCheck (ข้อ 10 · แทร็ก A) · ระยะ D4")
    w("")
    w(f"**วันที่รัน:** {started:%Y-%m-%d %H:%M} (Asia/Bangkok) · ใช้เวลารวม {stats['duration'] / 60000:.1f} นาที  ")
    w("**ผู้รัน:** Claude Code (Claude Opus 5.5) ตามที่ผู้สอบสั่ง · รันแบบ black-box (อ่านเฉพาะ `docs/` ที่อนุญาต · `test/` · `docker-compose.yml` · `.env.example` · ไม่เปิด `BUGS-SECRET.md` และโค้ดเว็บ)  ")
    w("**ที่มาของตัวเลข:** ตารางทั้งหมดสร้างจาก `test/e2e/results.json` ด้วย `test/e2e/make_report.py` · สาเหตุของข้อที่ไม่ผ่านอยู่ใน `test/e2e/failure-classes.json`" + ("  " if art else ""))
    if art:
        w(f"**TC-ART-1:** รันแยกเมื่อ {art_at:%Y-%m-%d %H:%M} (Asia/Bangkok) หลังจบระยะ M ตามแผนหัวข้อ 1.2 · ผลมาจาก `test/e2e/results-art.json` (รอบที่ 2 `results-art-run2.json`) แทนผล \"ยังไม่รัน\" ของรอบ D4")
    w("")
    w("## 1. สภาพแวดล้อม")
    w("")
    w("| เรื่อง | ค่า |")
    w("|---|---|")
    w(f"| ระบบที่ทดสอบ | `hw/app` โหมดจำลอง · `docker compose -p cwn-a-e2e up -d --build` · `.env` คัดจาก `.env.example` (`AI_MODE=mock` · `BUG_MODE=0` · `ENABLE_TEST_API=1` · `MOCK_DELAY_MS=200`) · commit {commit} |")
    w("| URL | `http://127.0.0.1:3430` · ก่อนทุก Test Case `POST /api/test/reset` (ยกเว้น TC-ART-1) |")
    w(f"| เครื่องมือ | Windows 11 · Docker Desktop · Node {sh('node', '--version')} · `@playwright/test` {pw} · Chromium (headless) · viewport 1280 × 720 · workers 1 · retries 0 · video on |")
    w("| ไฟล์ทดสอบ | `test/e2e/fixtures/make_fixtures.py` (Pillow: JPEG 640 × 360 · ไฟล์ G2 ขนาดตรงไบต์ · ไฟล์ปลอม · PNG) |")
    w("| GIF | `test/e2e/make_gifs.py` (ffmpeg palettegen/paletteuse · 10 fps · กว้าง 960 px · เริ่มหลังขั้นเตรียมข้อมูล) → `evidence/gif/<TC>.gif` |")
    w("")
    w("## 2. สรุปจำนวน")
    w("")
    w("| ทั้งหมด | ผ่าน | ไม่ผ่าน | ยังไม่รัน |")
    w("|---|---|---|---|")
    w(f"| {total} | {count['passed']} | {count['failed']} | {count['skipped']} |")
    w("")
    w("| สาเหตุของข้อที่ไม่ผ่าน | จำนวน |")
    w("|---|---|")
    for c in ("เว็บผิด", "แผนผิด", "สคริปต์ผิด"):
        w(f"| {c} | {by_class.get(c, 0)} |")
    for c, k in by_class.items():
        if c not in ("เว็บผิด", "แผนผิด", "สคริปต์ผิด"):
            w(f"| {c} | {k} |")
    w("")
    w("| ระดับ | ผ่าน / ทั้งหมด |")
    w("|---|---|")
    for lv, (ok, all_) in level.items():
        w(f"| {lv} | {ok} / {all_} |")
    w("")
    w("## 3. ผลรายข้อ (เรียงตาม TEST-PLAN)")
    w("")
    w("| # | รหัส | ระดับ | ผล | เวลา (วิ) | GIF | สาเหตุ | เหตุผล (1 บรรทัด) |")
    w("|---|---|---|---|---|---|---|---|")
    lines.extend(table)
    w("")

    # ---------- Exit Criteria ----------
    must_ok, must_all = level["Must"]
    sh_ok, sh_all = level["Should"]
    sh_fail_unclassified = [t for t in ids if plan[t]["level"] == "Should" and outcome(res[t]) == "failed" and t not in classes]
    high = [t for t, c in classes.items() if not t.startswith("_") and c.get("class") == "เว็บผิด" and not c.get("fixed") and c.get("severity") in ("Critical", "High")]
    medium = [t for t, c in classes.items() if not t.startswith("_") and c.get("class") == "เว็บผิด" and not c.get("fixed") and c.get("severity") == "Medium"]
    e4 = res.get("TC-G1-3", {}).get("ann", {}).get("elapsed-ms")
    if run2:
        flaky = [t for t in ids if outcome(res[t]) != outcome(run2[t])]
        e5 = (f"รอบ 1 กับรอบ 2 ต่างกัน {len(flaky)} ข้อ" + (f" ({', '.join(flaky)})" if flaky else "") + f" จาก {total}", not flaky)
    else:
        e5 = ("ยังไม่ได้รันรอบที่ 2", False)
    with_gif = sum(1 for t in ids if gif_info(t))
    no_gif = [t for t in ids if not gif_info(t)]
    must_fail = [f"{t} ({classes.get(t, {}).get('class', 'ยังไม่จัด')})" for t in ids if plan[t]["level"] == "Must" and outcome(res[t]) != "passed"]
    gif_long = [g["path"] for g in gifs if g["s"] > 20]
    fr_ok, br_ok = sum(ok for _, ok in fr), sum(ok for _, ok in br)
    crit = [
        ("E1", "Must ผ่าน (BUG_MODE=0)", f"100% ({must_all} จาก {must_all})", f"{must_ok} จาก {must_all} ({must_ok / must_all:.1%})" + (f" · ไม่ผ่าน: {', '.join(must_fail)}" if must_fail else ""), must_ok == must_all),
        ("E2", "Should ผ่าน · ข้อไม่ผ่านจัดสาเหตุครบ", "≥ 90% (≥ 13 จาก 14)", f"{sh_ok} จาก {sh_all} ({sh_ok / sh_all:.1%}) · ยังไม่จัดสาเหตุ {len(sh_fail_unclassified)} ข้อ", sh_ok >= 0.9 * sh_all and not sh_fail_unclassified),
        ("E3", "ข้อบกพร่อง Critical/High ที่เปิด", "0 · Medium ≤ 2", f"High/Critical {len(high)} ({', '.join(high) or '—'}) · Medium {len(medium)}", not high and len(medium) <= 2),
        ("E4", "ชุด 30 รายการจบครบ (TC-G1-3)", "≤ 15 วินาที", f"{int(e4) / 1000:.1f} วินาที" if e4 else "ไม่มีค่า", bool(e4) and int(e4) <= 15000),
        ("E5", "รัน 2 รอบติดกัน ผลรายข้อตรงกัน", "100% (flaky 0)", e5[0], e5[1]),
        ("E6", "มีผลใน TEST-REPORT และมี GIF · GIF ≤ 20 วินาที", "100%", f"มีผล {total - count['skipped']} จาก {total} · มี GIF {with_gif} จาก {total}" + (f" (ไม่มี: {', '.join(no_gif)} · ยังไม่รัน)" if no_gif else "") + f" · GIF ยาวเกิน 20 วิ {len(gif_long)} ไฟล์", with_gif == total and not count['skipped'] and not gif_long),
        ("E7", "FR (15) และ BR (16) มี Test Case ≥ 1", "100% (31 จาก 31)", f"FR {fr_ok}/{len(fr)} · BR {br_ok}/{len(br)}", fr_ok + br_ok == 31 and len(fr) + len(br) == 31),
    ]
    w("## 4. Exit Criteria (TEST-PLAN หัวข้อ 4.2)")
    w("")
    w("| # | เงื่อนไข | ค่าที่ต้องได้ | ผลจริง | สรุป |")
    w("|---|---|---|---|---|")
    for cid, what, want, got, met in crit:
        w(f"| {cid} | {what} | {want} | {got} | {'ผ่าน (met)' if met else '**ไม่ผ่าน (not met)**'} |")
    met_all = all(c[4] for c in crit)
    w("")
    w(f"**สรุป Exit Criteria:** {'ผ่านครบทุกข้อ' if met_all else 'ยังไม่ผ่าน: ' + ', '.join(c[0] for c in crit if not c[4])}")
    w("")
    w(f"GIF {len(gifs)} ไฟล์ · รวม {sum(g['kb'] for g in gifs) / 1024:.1f} MB (เพดาน 90 MB) · ใหญ่สุด {max((g['kb'] for g in gifs), default=0):.0f} KB (เพดาน 3 MB) · ยาวสุด {max((g['s'] for g in gifs), default=0):.1f} วินาที")
    w("")

    # ---------- 4.1 after the fixes in failure-classes.json: E1/E2/E4/E5 from the rerun; the D4 table above stays as run ----------
    post_path = HERE / "results-postfix.json"
    if post_path.exists():
        pstats, post = load(post_path)
        post.update(art)
        _, retest = load(HERE / "results-retest-telemetry.json")
        (pm_ok, pm_all), (ps_ok, ps_all) = tally(post, plan).values()
        p_fail = [t for t in ids if plan[t]["level"] == "Must" and outcome(post[t]) != "passed"]
        p_unclassified = [t for t in ids if plan[t]["level"] == "Should" and outcome(post[t]) == "failed" and t not in classes]
        pe4 = post.get("TC-G1-3", {}).get("ann", {}).get("elapsed-ms")
        diff = [t for t in retest if outcome(retest[t]) != outcome(post[t])]
        regif = [t for t in retest if (GIF_DIR / f"{t}-retest.gif").exists()]
        pbuilt = re.search(r"commit=([0-9a-f]{7})", post.get("TC-SYS-1", {}).get("ann", {}).get("build-stamp", ""))
        post_crit = [
            ("E1", f"{pm_ok} จาก {pm_all} ({pm_ok / pm_all:.1%})" + (f" · ไม่ผ่าน: {', '.join(p_fail)}" if p_fail else ""), pm_ok == pm_all),
            ("E2", f"{ps_ok} จาก {ps_all} ({ps_ok / ps_all:.1%}) · ยังไม่จัดสาเหตุ {len(p_unclassified)} ข้อ", ps_ok >= 0.9 * ps_all and not p_unclassified),
            ("E4", f"{int(pe4) / 1000:.1f} วินาที" if pe4 else "ไม่มีค่า", bool(pe4) and int(pe4) <= 15000),
            ("E5", f"ข้อที่แก้ {len(retest)} ข้อ ({', '.join(retest)}) รันซ้ำใน `e2e/results-retest-telemetry.json` · ต่างจากรอบหลังแก้ {len(diff)} ข้อ", not diff),
        ]
        carried = {c[0]: c[4] for c in crit if c[0] in ("E3", "E6", "E7")}
        post_met = all(c[2] for c in post_crit) and all(carried.values()) and len(regif) == len(retest)
        fixed = {t: c["fixed"] for t, c in classes.items() if not t.startswith("_") and c.get("fixed")}
        w(f"### 4.1 Exit Criteria หลังแก้ {' · '.join(f'`{x}`' for x in sorted(set(fixed.values())))} ({' · '.join(fixed)})")
        w("")
        w(f"รันทั้งชุดซ้ำเมื่อ {started_at(pstats):%Y-%m-%d %H:%M} (Asia/Bangkok) แบบไม่อัดวิดีโอ บน build " + (f"`{pbuilt.group(1)}`" if pbuilt else "?") + f" ตาม `build-stamp` (ทำไมไม่ใช่ commit ที่แก้: หัวข้อ 5 ข้อแรก) (`e2e/results-postfix.json`: ผ่าน {pstats['expected']} · ไม่ผ่าน {pstats['unexpected']} · ยังไม่รัน {pstats['skipped']}) · TC-ART-1 ใช้ผลรอบแยกหลังจบระยะ M · ตารางข้างบนคงผลรอบ D4 ไว้ตามที่รันจริง")
        w("")
        w("| # | ผลจริงหลังแก้ | สรุป |")
        w("|---|---|---|")
        for cid, got, met in post_crit:
            w(f"| {cid} | {got} | {'ผ่าน (met)' if met else '**ไม่ผ่าน (not met)**'} |")
        w("")
        w(f"E3 · E6 · E7 ไม่ขึ้นกับรอบที่รัน จึงใช้ผลตารางข้างบน ({' · '.join(f'{k} ' + ('ผ่าน' if v else 'ไม่ผ่าน') for k, v in carried.items())}) · ข้อที่แก้มี GIF รอบตรวจซ้ำ {len(regif)} จาก {len(retest)} ข้อ (" + " · ".join(f"`evidence/gif/{t}-retest.gif`" for t in regif) + ")")
        w("")
        w(f"**สรุป Exit Criteria หลังแก้:** {'ผ่านครบทุกข้อ' if post_met else 'ยังไม่ผ่าน'}")
        w("")
    notes = classes.get("_notes", [])
    if notes:
        w("## 5. ข้อผิดพลาดของแผนและสิ่งที่สคริปต์ทำต่างจากแผน")
        w("")
        for x in notes:
            w(f"- {x}")
        w("")
    w("## 6. วิธีรันซ้ำ")
    w("")
    w("```bash")
    w("cd hw/app && cp .env.example .env && docker compose -p cwn-a-e2e up -d --build   # รอ /api/health = 200")
    w("cd ../test/e2e && npm ci && python fixtures/make_fixtures.py")
    w("npx playwright test                       # -> results.json + test-results/*/video.webm")
    w("python make_gifs.py                       # -> ../../evidence/gif/TC-*.gif")
    w("VIDEO=off RESULTS_JSON=results-run2.json npx playwright test   # รอบที่ 2 สำหรับ E5")
    w("# หัวข้อ 4.1 หลังแก้เว็บ (docker compose -p cwn-a-e2e up -d --build ใหม่ก่อน)")
    w("VIDEO=off RESULTS_JSON=results-postfix.json npx playwright test")
    w("RESULTS_JSON=results-retest-telemetry.json npx playwright test -g \"TC-G12-3|TC-TEL-1\" && python make_gifs.py results-retest-telemetry.json")
    w("# แล้วเปลี่ยนชื่อ GIF 2 ไฟล์นั้นเป็น ../../evidence/gif/<TC>-retest.gif (ไม่ทับ GIF ของรอบ D4)")
    w("# TC-ART-1 หลังจบระยะ M (อ่าน heartbeat จาก branch evidence-live: git fetch origin evidence-live)")
    w("RESULTS_JSON=results-art.json npx playwright test 05-art.spec.ts && python make_gifs.py results-art.json")
    w("VIDEO=off RESULTS_JSON=results-art-run2.json npx playwright test 05-art.spec.ts")
    w("python -X utf8 make_report.py             # -> ../TEST-REPORT.md")
    w("```")
    (TEST / "TEST-REPORT.md").write_text("\n".join(lines) + "\n", encoding="utf8")
    print(f"TEST-REPORT.md: {count} · classes {by_class} · exit {'met' if met_all else 'not met'}")


if __name__ == "__main__":
    main()
