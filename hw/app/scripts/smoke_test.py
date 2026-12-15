#!/usr/bin/env python3
"""CoolerCheck smoke test (B13) · โหมดจำลอง · ใช้แค่ stdlib

    python3 scripts/smoke_test.py                 # ทุกหัวข้อ (ยกเว้น failover)
    python3 scripts/smoke_test.py --only rules,g4 # เฉพาะบางหัวข้อ
    python3 scripts/smoke_test.py --failover      # V16: docker compose stop mock-ai-1 → 20 รายการไม่เป็น ERROR
    python3 scripts/smoke_test.py --expect-bugs   # V17: รันกับ BUG_MODE=1 และคาดว่า rules/g4 ผิด ≥ 3 กติกา

ไฟล์ภาพเป็น JPEG ขนาดเล็ก (mock ไม่ดูเนื้อภาพ · ตรวจแค่ magic bytes และชื่อไฟล์) · exit 0 เมื่อทุกข้อผ่าน
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:3430")
TEST_KEY = os.environ.get("TEST_KEY", "hw-test-key")
PASSWORD = "Hw-test-pass"
APP_DIR = Path(__file__).resolve().parent.parent
TAG = "hw-3a-omhr9x"
FINAL = {"OK", "WARN", "ALERT", "INVALID", "ERROR"}

JPEG = bytes.fromhex("FFD8FFE000104A46494600010100000100010000FFDB004300") + b"\x08" * 64 + bytes.fromhex("FFD9")

RESULTS: list[tuple[str, str, bool, str]] = []


def check(code: str, name: str, ok: bool, detail: str = "") -> bool:
    RESULTS.append((code, name, bool(ok), detail))
    print(f"[{'PASS' if ok else 'FAIL'}] {code} {name}" + (f" · {detail}" if detail else ""), flush=True)
    return ok


# ------------------------------------------------------------------ http
class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def http(method: str, path: str, body: bytes | None = None, headers: dict | None = None, cookie: str | None = None):
    h = dict(headers or {})
    if cookie:
        h["Cookie"] = cookie
    req = urllib.request.Request(BASE + path, data=body, method=method, headers=h)
    try:
        with _OPENER.open(req, timeout=120) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


def jbody(b: bytes):
    try:
        return json.loads(b.decode() or "null")
    except Exception:
        return None


def login(user: str, pw: str = PASSWORD):
    st, hd, b = http("POST", "/api/auth/login", json.dumps({"username": user, "password": pw}).encode(),
                     {"Content-Type": "application/json"})
    m = re.search(r"cc_session=([^;]+)", hd.get("Set-Cookie", "") or hd.get("set-cookie", ""))
    return st, (f"cc_session={m.group(1)}" if m else None)


def test_api(path: str, payload: dict | None = None, key: str = TEST_KEY):
    return http("POST", path, json.dumps(payload or {}).encode(),
                {"Content-Type": "application/json", "X-Test-Key": key})


def submit(cookie: str, files: list[tuple[str, bytes]], urgent: bool = False):
    boundary = "----cc" + uuid.uuid4().hex
    parts = []
    for name, data in files:
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="files[]"; filename="{name}"\r\n'
                     f"Content-Type: image/jpeg\r\n\r\n".encode() + data + b"\r\n")
    parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="urgent"\r\n\r\n{"true" if urgent else "false"}\r\n'.encode())
    parts.append(f"--{boundary}--\r\n".encode())
    st, hd, b = http("POST", "/api/submit", b"".join(parts),
                     {"Content-Type": f"multipart/form-data; boundary={boundary}"}, cookie)
    return st, hd, jbody(b)


def results(cookie: str):
    st, _, b = http("GET", "/api/results", cookie=cookie)
    return st, (jbody(b) or {}).get("items", [])


def wait_final(cookie: str, n: int, timeout: float = 60.0) -> tuple[list[dict], float]:
    t0 = time.time()
    items: list[dict] = []
    while time.time() - t0 < timeout:
        _, items = results(cookie)
        if len(items) >= n and all(i["status"] in FINAL for i in items):
            break
        time.sleep(0.5)
    return items, time.time() - t0


def jpgs(names):
    return [(n, JPEG) for n in names]


# ------------------------------------------------------------------ sections
RULE_CASES = {  # TEST-DATA.md §2–§3 (R1–R4 · G7 · mock default)
    "a3_f3_s3.jpg": "ALERT", "a4_f3_s3.jpg": "WARN", "a5_f3_s3.jpg": "WARN",
    "a7_f6_s6.jpg": "WARN", "a8_f6_s6.jpg": "OK", "a9_f6_s6.jpg": "OK",
    "a12_f12_s0.jpg": "ALERT", "a12_f12_s1.jpg": "WARN", "a12_f12_s2.jpg": "WARN",
    "a12_f12_s3.jpg": "OK", "a12_f12_s4.jpg": "OK",
    "a0_f0_s0.jpg": "INVALID", "a1_f0_s0.jpg": "ALERT", "a1_f1_s0.jpg": "ALERT",
    "a20_f18_s6.jpg": "OK", "a20_f19_s6.jpg": "OK", "a20_f20_s6.jpg": "INVALID",
    "a0_f0_s0_pri.jpg": "INVALID", "a30_f15_s1.jpg": "INVALID", "a5_f3_s1.jpg": "ALERT",
    "cooler.jpg": "OK",
}


def sec_v1(ctx):
    st, _, b = http("GET", "/api/health")
    check("V1", "GET /api/health 200 {status:ok}", st == 200 and (jbody(b) or {}).get("status") == "ok", f"{st} {b[:60]!r}")
    for u in ("staff1", "staff2", "reviewer1", "admin1"):
        st, ck = login(u)
        ctx[u] = ck
        check("V1", f"login {u}", st == 200 and ck is not None, str(st))
    st, ck = login("staff1", "wrong-pass")
    check("V1", "wrong password rejected", st == 401 and ck is None, str(st))
    st, hd, b = http("GET", "/submit", cookie=ctx["staff1"])
    html = b.decode(errors="replace")
    check("V1", "build-stamp has STUDENT_TAG + AI_MODE", 'data-testid="build-stamp"' in html and TAG in html and "mock" in html)


def reset():
    st, _, b = test_api("/api/test/reset")
    assert st == 200 and (jbody(b) or {}).get("ok") is True, (st, b)


def sec_testapi(ctx):
    st, _, _ = test_api("/api/test/reset", key="wrong")
    check("§7.3", "test API wrong X-Test-Key → 403", st == 403, str(st))
    st, _, b = test_api("/api/test/reset")
    check("§7.3", "POST /api/test/reset → 200 {ok:true}", st == 200 and (jbody(b) or {}).get("ok") is True, str(st))


def sec_rules(ctx):
    reset()
    st, _, body = submit(ctx["staff1"], jpgs(RULE_CASES))
    check("V2-V6", f"submit {len(RULE_CASES)} rule files → 201", st == 201, str(st))
    items, dt = wait_final(ctx["staff1"], len(RULE_CASES))
    got = {i["item"]: i for i in items}
    wrong = []
    for name, exp in RULE_CASES.items():
        it = got.get(name)
        ok = it is not None and it["status"] == exp and it["original_status"] == exp
        if not ok:
            wrong.append(f"{name}: want {exp} got {it and it['status']}")
    ctx["rule_wrong"] = wrong
    check("V2-V6", "R1-R4 + G7 boundary statuses (TEST-DATA §2-§3)", not wrong, "; ".join(wrong) or f"{len(items)} final in {dt:.1f}s")


def sec_g1g2(ctx):
    reset()
    st, _, b = submit(ctx["staff1"], jpgs([f"a8_f8_s8_g1-{i}.jpg" for i in range(31)]))
    check("V7", "G1 31 files → 400", st == 400, f"{st} {b and b.get('error')}")
    st, _, _ = submit(ctx["staff1"], jpgs([f"a8_f8_s8_g1-{i}.jpg" for i in range(30)]))
    check("V7", "G1 30 files → 201", st == 201, str(st))
    items, dt = wait_final(ctx["staff1"], 30)
    check("§7.1", "batch of 30 final within 60 s", len(items) == 30 and all(i["status"] in FINAL for i in items), f"{dt:.1f}s")
    ctx["g1_items"] = items
    big = JPEG[:-2] + b"\x00" * (5_242_880 - len(JPEG)) + JPEG[-2:]
    st, _, _ = submit(ctx["staff1"], [("a8_f8_s8_size-eq.jpg", big)])
    check("V7", "G2 exactly 5,242,880 bytes → 201", st == 201 and len(big) == 5_242_880, str(st))
    st, _, b = submit(ctx["staff1"], [("a8_f8_s8_ok.jpg", JPEG), ("a8_f8_s8_size-over.jpg", big + b"\x00")])
    check("V7", "G2 5,242,881 bytes → 400 (whole batch)", st == 400, f"{st} {b and b.get('error')}")
    st, _, b = submit(ctx["staff1"], [("note.jpg", b"hello not an image")])
    check("V7", "G2 non-image bytes → 400", st == 400, f"{st} {b and b.get('error')}")
    time.sleep(1)
    _, items = results(ctx["staff1"])
    check("V7", "rejected batches stored nothing", len(items) == 31 and not any("size-over" in i["item"] or i["item"] == "note.jpg" for i in items), f"{len(items)} rows")


def sec_g3(ctx):
    reset()
    st, _, _ = submit(ctx["staff1"], jpgs([f"a8_f8_s8_u{i}.jpg" for i in range(5)]), urgent=True)
    check("V8", "G3 urgent 5 → 201", st == 201, str(st))
    st, _, b = submit(ctx["staff1"], jpgs([f"a8_f8_s8_u6-{i}.jpg" for i in range(6)]), urgent=True)
    check("V8", "G3 urgent 6 → 400", st == 400, f"{st} {b and b.get('error')}")
    items, _ = wait_final(ctx["staff1"], 5)
    check("V8", "data-urgent true on the 5 urgent rows", len(items) == 5 and all(i["urgent"] is True for i in items), f"{len(items)} rows")
    st, _, b = http("GET", "/results", cookie=ctx["staff1"])
    html = b.decode(errors="replace")
    check("V8", "/results renders result-row with data-urgent", html.count('data-testid="result-row"') == 5 and 'data-urgent="true"' in html)


def sec_g4(ctx):
    reset()
    test_api("/api/test/dispatcher", {"paused": True})
    submit(ctx["staff1"], jpgs([f"a8_f8_s8_n{i:02d}.jpg" for i in range(1, 11)]))
    submit(ctx["staff1"], jpgs([f"a8_f8_s8_ua{i}.jpg" for i in range(1, 6)]), urgent=True)
    submit(ctx["staff2"], jpgs([f"a8_f8_s8_ub{i}.jpg" for i in range(1, 6)]), urgent=True)
    st, _, b = test_api("/api/test/dispatcher", {"paused": False})
    check("V9", "POST /api/test/dispatcher {paused:false} → 200", st == 200 and (jbody(b) or {}).get("paused") is False, str(st))
    items, _ = wait_final(ctx["reviewer1"], 20)
    seq = sorted(items, key=lambda i: i["seq"] or 0)
    lanes = "".join("U" if i["urgent"] else "N" for i in seq)
    expected = "UUUUNUUUUNUU" + "N" * 8
    ctx["g4_lanes"] = lanes
    check("V9", "G4 seq order 4:1 (1-4 U · 5 N · 6-9 U · 10 N · 11-12 U · 13-20 N)", lanes == expected, f"got {lanes}")
    third_normal = [i["seq"] for i in seq if not i["urgent"]][2] if lanes.count("N") >= 3 else 0
    check("V9", "all urgent picked before normal #3", all(i["seq"] < third_normal for i in seq if i["urgent"]))


def sec_g5(ctx):
    reset()
    st, _, _ = submit(ctx["staff1"], jpgs(["a12_f12_s3_fail2.jpg", "poison.jpg", "a9_f6_s6_ok.jpg"]))
    items, _ = wait_final(ctx["staff1"], 3)
    got = {i["item"]: i for i in items}
    f2, po, ok = got.get("a12_f12_s3_fail2.jpg"), got.get("poison.jpg"), got.get("a9_f6_s6_ok.jpg")
    check("V10", "fail2 → OK with attempts=3", bool(f2) and f2["status"] == "OK" and f2["attempts"] == 3, f"{f2 and (f2['status'], f2['attempts'])}")
    check("V10", "poison → ERROR with attempts=3", bool(po) and po["status"] == "ERROR" and po["attempts"] == 3, f"{po and (po['status'], po['attempts'])}")
    check("V10", "other item unaffected (OK attempts=1)", bool(ok) and ok["status"] == "OK" and ok["attempts"] == 1, f"{ok and (ok['status'], ok['attempts'])}")


def sec_g6(ctx):
    reset()
    test_api("/api/test/dispatcher", {"paused": True})
    codes = []
    for b_i in range(7):  # 6 × 30 + 20 = 200
        n = 30 if b_i < 6 else 20
        st, _, _ = submit(ctx["staff1" if b_i % 2 == 0 else "staff2"], jpgs([f"a8_f8_s8_q{b_i}-{i}.jpg" for i in range(n)]))
        codes.append(st)
    check("V11", "G6 200 normal queued → all 201", all(c == 201 for c in codes), str(codes))
    st, _, b = http("GET", "/api/telemetry", cookie=ctx["admin1"])
    check("V11", "telemetry-pending = 200", (jbody(b) or {}).get("pending") == 200, str((jbody(b) or {}).get("pending")))
    st, hd, body = submit(ctx["staff2"], jpgs(["a8_f8_s8_q201.jpg"]))
    ra = hd.get("Retry-After") or hd.get("retry-after")
    check("V11", "G6 201st → 429 + Retry-After: 60", st == 429 and ra == "60" and (body or {}).get("retry_after") == 60, f"{st} Retry-After={ra}")
    st, _, _ = submit(ctx["staff2"], jpgs(["a8_f8_s8_urgent-over.jpg"]), urgent=True)
    check("V11", "urgent still accepted when queue full", st == 201, str(st))
    test_api("/api/test/dispatcher", {"paused": False})
    reset()


def sec_override(ctx):
    reset()
    submit(ctx["staff1"], jpgs(["a8_f6_s6.jpg", "a12_f12_s2.jpg", "a0_f0_s0.jpg", "a3_f3_s3.jpg", "poison.jpg"]))
    submit(ctx["staff2"], jpgs(["a9_f6_s6.jpg", "a7_f6_s6.jpg"]))
    items, _ = wait_final(ctx["reviewer1"], 7)
    by = {i["item"]: i for i in items}
    target = by["a12_f12_s2.jpg"]

    def ov(ck, reason, status="OK", item=target):
        st, _, b = http("POST", f"/api/items/{item['id']}/override", json.dumps({"status": status, "reason": reason}).encode(),
                        {"Content-Type": "application/json"}, ck)
        return st, jbody(b)

    st, _ = ov(ctx["staff1"], "ตรวจซ้ำแล้วพบว่าถูก")
    check("V12", "staff cannot override → 403", st == 403, str(st))
    st, _ = ov(ctx["reviewer1"], "a" * 9)
    check("V12", "reason 9 chars → 400", st == 400, str(st))
    st, _ = ov(ctx["reviewer1"], "ข" * 10)
    check("V12", "reason 10 Thai chars → 200", st == 200, str(st))
    st, _ = ov(ctx["reviewer1"], "x" * 11, "WARN", by["a8_f6_s6.jpg"])
    check("V12", "reason 11 chars → 200", st == 200, str(st))
    st, _ = ov(ctx["reviewer1"], "x" * 12, "OK", by["poison.jpg"])
    check("V12", "ERROR item cannot be overridden → 409", st == 409, str(st))
    _, items = results(ctx["reviewer1"])
    t = {i["item"]: i for i in items}["a12_f12_s2.jpg"]
    check("V12", "status changed · original_status kept", t["status"] == "OK" and t["original_status"] == "WARN", f"{t['status']}/{t['original_status']}")

    # V13 · report vs CSV · INVALID excluded from rate · override reflected
    st, _, b = http("GET", "/api/report", cookie=ctx["reviewer1"])
    rep = jbody(b) or {}
    rows = {r["unit"]: r for r in rep.get("rows", [])}
    u1 = rows.get("U1", {})
    # U1: a8_f6_s6 WARN(override) · a12_f12_s2 OK(override) · a0_f0_s0 INVALID · a3_f3_s3 ALERT · poison ERROR
    # G9: rate = OK / (OK + WARN + ALERT) = 1/3 = 33.3 (INVALID and ERROR excluded)
    check("V13", "report U1 counts after override (total 5 · ok 1 · invalid 1 · error 1 · rate 33.3 · red)",
          (u1.get("total"), u1.get("ok"), u1.get("warn"), u1.get("alert"), u1.get("invalid"), u1.get("error"), u1.get("ok_rate"), u1.get("alert_attr"))
          == (5, 1, 1, 1, 1, 1, "33.3", "red"), json.dumps(u1, ensure_ascii=False))
    u2 = rows.get("U2", {})
    check("V13", "report U2 (OK 1 · WARN 1 · rate 50.0 red)", (u2.get("total"), u2.get("ok_rate"), u2.get("alert_attr")) == (2, "50.0", "red"), json.dumps(u2, ensure_ascii=False))
    st, hd, b = http("GET", f"/api/report/csv?date={rep.get('date')}", cookie=ctx["reviewer1"])
    csv = b.decode()
    lines = [l for l in csv.strip().splitlines()]
    ok_csv = st == 200 and lines[0].startswith("date,unit,total") and any(f",U1,5,1,1,1,1,1,33.3" in l for l in lines[1:])
    check("V13", "CSV row matches report-row", ok_csv, " | ".join(lines[:3]))
    st, _, b = http("GET", "/report", cookie=ctx["reviewer1"])
    html = b.decode(errors="replace")
    check("V13", "/report renders report-row data-ok-rate/data-alert", 'data-testid="report-row"' in html and 'data-ok-rate="33.3"' in html and 'data-alert="red"' in html)


def sec_rbac(ctx):
    st, _, _ = http("GET", "/api/telemetry")
    check("V14", "no session → /api/telemetry 401", st == 401, str(st))
    st, _, _ = http("GET", "/api/telemetry", cookie=ctx["staff1"])
    check("V14", "staff1 → /api/telemetry 403", st == 403, str(st))
    st, _, _ = http("GET", "/api/results", cookie=ctx["admin1"])
    check("V14", "admin1 → /api/results 403", st == 403, str(st))
    st, _, _ = http("GET", "/api/report", cookie=ctx["staff1"])
    check("V14", "staff1 → /api/report 403", st == 403, str(st))
    st, _, _ = submit(ctx["reviewer1"], jpgs(["a8_f8_s8.jpg"]))
    check("V14", "reviewer1 → POST /api/submit 403", st == 403, str(st))
    _, items = results(ctx["staff2"])
    check("V14", "staff2 sees U2 rows only", all(i["unit"] == "U2" for i in items), f"{len(items)} rows")
    st, hd, _ = http("GET", "/telemetry", cookie=ctx["staff1"])
    loc = hd.get("Location") or hd.get("location") or ""
    check("V14", "staff1 page /telemetry → redirect to /login", st in (302, 303, 307, 308) and "/login" in loc, f"{st} {loc}")


def sec_v15(ctx):
    reset()
    submit(ctx["staff1"], jpgs([f"a8_f8_s8_lb{i}.jpg" for i in range(30)]))
    wait_final(ctx["staff1"], 30)
    st, _, b = http("GET", "/api/telemetry", cookie=ctx["admin1"])
    ups = (jbody(b) or {}).get("upstreams", [])
    check("V15", "telemetry 2 upstream rows with count > 0", len(ups) == 2 and all(u["count"] > 0 for u in ups),
          ", ".join(f"{u['upstream']} {u['state']} {u['count']}" for u in ups))
    st, _, b = http("GET", "/telemetry", cookie=ctx["admin1"])
    html = b.decode(errors="replace")
    check("V15", "/telemetry renders 2 upstream-row", html.count('data-testid="upstream-row"') == 2 and 'data-testid="telemetry-pending"' in html)
    log = APP_DIR / "logs" / "nginx_access.log"
    lines = log.read_text().splitlines() if log.exists() else []
    hw = [l.split("|") for l in lines if l.count("|") == 8 and l.endswith("|" + TAG)]
    addrs = {p[2] for p in hw if p[7] == "/v1/detect" and p[2] not in ("", "-")}
    single = {a for a in addrs if "," not in a}
    check("V15", "logs/nginx_access.log in log_format hw with 2 upstream addresses",
          len(hw) == len(lines) > 0 and len(single) >= 2, f"{len(lines)} lines · {sorted(single)}")
    ctx["log_addrs"] = sorted(single)


def sec_failover(ctx):
    reset()
    subprocess.run(["docker", "compose", "stop", "mock-ai-1"], cwd=APP_DIR, check=True, capture_output=True)
    print("  stopped mock-ai-1 · waiting 10 s", flush=True)
    time.sleep(10)
    try:
        submit(ctx["staff1"], jpgs([f"a8_f8_s8_fo{i}.jpg" for i in range(20)]))
        items, dt = wait_final(ctx["staff1"], 20, timeout=120)
        errs = [i["item"] for i in items if i["status"] == "ERROR"]
        check("V16", "mock-ai-1 stopped → 20 items none ERROR", len(items) == 20 and not errs and all(i["status"] == "OK" for i in items),
              f"{len(items)} final in {dt:.1f}s · ERROR={errs} · attempts={sorted({i['attempts'] for i in items})}")
        st, _, b = http("GET", "/api/telemetry", cookie=ctx["admin1"])
        ups = (jbody(b) or {}).get("upstreams", [])
        ctx["failover_ups"] = ups
        print("  telemetry: " + ", ".join(f"{u['upstream']} {u['state']} {u['count']}" for u in ups), flush=True)
    finally:
        subprocess.run(["docker", "compose", "start", "mock-ai-1"], cwd=APP_DIR, check=True, capture_output=True)


SECTIONS = {
    "v1": sec_v1, "testapi": sec_testapi, "rules": sec_rules, "g1g2": sec_g1g2, "g3": sec_g3, "g4": sec_g4,
    "g5": sec_g5, "g6": sec_g6, "override": sec_override, "rbac": sec_rbac, "v15": sec_v15, "failover": sec_failover,
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="comma list of " + ",".join(SECTIONS))
    ap.add_argument("--failover", action="store_true", help="also run V16 (stops mock-ai-1 for ~15 s)")
    ap.add_argument("--expect-bugs", action="store_true", help="BUG_MODE=1 run: pass when >= 3 rules break (V17)")
    a = ap.parse_args()
    names = [s for s in a.only.split(",") if s] or [s for s in SECTIONS if s != "failover" or a.failover]
    if "v1" not in names:
        names.insert(0, "v1")
    ctx: dict = {}
    for n in names:
        print(f"\n== {n} ==", flush=True)
        SECTIONS[n](ctx)
    if a.expect_bugs:
        broken = []
        wrong = " ".join(ctx.get("rule_wrong", []))
        if "a8_f6_s6.jpg" in wrong:
            broken.append("R1 (T=20)")
        if "a12_f12_s3.jpg" in wrong:
            broken.append("R3 (N=3)")
        if ctx.get("g4_lanes") and ctx["g4_lanes"] != "UUUUNUUUUNUU" + "N" * 8:
            broken.append("G4 (streak)")
        print(f"\nBUG_MODE=1 broken rules: {broken}")
        ok = len(broken) >= 3
        print("V17 PASS" if ok else "V17 FAIL")
        return 0 if ok else 1
    failed = [r for r in RESULTS if not r[2]]
    print(f"\nSUMMARY: {len(RESULTS) - len(failed)}/{len(RESULTS)} passed")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
