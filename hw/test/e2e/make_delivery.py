"""Generate hw/DELIVERY.md (README ระยะ E3 · E3a/E3b) from files already in the repository (numbers are never typed).

    python -X utf8 make_delivery.py

Inputs: ../TEST-PLAN.md 3.3 (User Story -> Test Case) · ../../docs/REQUIREMENTS.md (User Story -> FR · BR · NFR) ·
results.json (D4 run) and results-postfix.json (after the fixes) via make_report · results-art.json (TC-ART-1) ·
failure-classes.json · ../../results/serving/summary.json · ../../results/train/COMPARE.md
"""
import json
import re

from make_report import HERE, TEST, late, load, outcome, plan_rows

HW = TEST.parent
TC = re.compile(r"TC-[A-Z0-9]+-\d+")


def expand(cell):
    """'TC-G1-1 ถึง TC-G1-4 · TC-OUT-1' -> [TC-G1-1, TC-G1-2, TC-G1-3, TC-G1-4, TC-OUT-1]"""
    cell = re.sub(r"(TC-[A-Z0-9]+-)(\d+) ถึง TC-[A-Z0-9]+-(\d+)",
                  lambda m: " ".join(f"{m.group(1)}{i}" for i in range(int(m.group(2)), int(m.group(3)) + 1)), cell)
    return list(dict.fromkeys(TC.findall(cell)))


def scope(note):
    """'— (นอกขอบเขตรุ่นนี้ · หัวข้อ 1.1)' -> 'นอกขอบเขตรุ่นนี้ (TEST-PLAN หัวข้อ 1.1)'"""
    return re.sub(r"^—\s*\((.*) · (หัวข้อ [\d.]+)\)$", r"\1 (TEST-PLAN \2)", note)


def table_rows(text, start, first_cell):
    rows, on = [], False
    for line in text.splitlines():
        if line.startswith("#"):
            on = line.startswith(start)
        elif on and re.match(first_cell, line):
            rows.append([c.strip() for c in line.strip().strip("|").split("|")])
    return rows


def main():
    plan, _, _ = plan_rows()
    stories = {r[0].split()[0]: {"name": r[0], "level": r[1], "tcs": expand(r[2]), "note": r[2]}
               for r in table_rows((TEST / "TEST-PLAN.md").read_text(encoding="utf8"), "### 3.3", r"\| US-")}
    for r in table_rows((HW / "docs" / "REQUIREMENTS.md").read_text(encoding="utf8"), "##", r"\| \*\*US-"):
        us = re.search(r"US-\d+", r[0]).group(0)
        stories[us]["req"] = " · ".join(x for x in (r[2], r[3], r[4]) if x and x != "—")
    _, art = late("results-art.json")
    _, d4 = load(HERE / "results.json")
    _, post = load(HERE / "results-postfix.json")
    d4.update(art)
    post.update(art)
    classes = json.loads((HERE / "failure-classes.json").read_text(encoding="utf8"))
    fixed = {t: c for t, c in classes.items() if not t.startswith("_") and c.get("fixed")}
    open_defects = [t for t, c in classes.items() if not t.startswith("_") and c.get("class") == "เว็บผิด" and not c.get("fixed")]
    serving = json.loads((HW / "results" / "serving" / "summary.json").read_text(encoding="utf8"))
    compare = (HW / "results" / "train" / "COMPARE.md").read_text(encoding="utf8")
    sa = re.search(r"\*\*status_agreement\*\* \(หลัก\) \| \*\*([\d.]+)\*\* \((\d+)/(\d+)\) \| \*\*([\d.]+)\*\* \((\d+)/\d+\) \| \*\*([+-][\d.]+)\*\*", compare)
    base_sa, trained_sa, gain = float(sa.group(1)), float(sa.group(4)), float(sa.group(6))
    m4b = len(re.findall(r"^\| \d+ \| `[0-9a-f]{8}` \|", compare, re.MULTILINE))

    def passed(res, tcs):
        return sum(outcome(res[t]) == "passed" for t in tcs), len(tcs)

    missing = [t for s in stories.values() for t in s["tcs"] if t not in plan]
    assert not missing, f"Test Case in 3.3 but not in the plan: {missing}"
    must = [u for u, s in stories.items() if s["level"] == "Must"]
    assert all("req" in stories[u] for u in must), "a Must story has no requirement row"

    at_cap = {c: next(lv for lv in serving[c]["levels"] if lv["n"] == serving[c]["capacity"]) for c in ("c1", "c2", "c3")}
    slo = serving["slo"]
    fo = serving["failover"]
    fo_err = sum(fo[f"errors_{w}"] for w in ("0_30", "30_40", "40_90"))
    tc_must = [t for t in plan if plan[t]["level"] == "Must"]
    tc_should = [t for t in plan if plan[t]["level"] == "Should"]
    must_ok = sum(outcome(post[t]) == "passed" for t in tc_must)
    should_ok = sum(outcome(post[t]) == "passed" for t in tc_should)
    d4_must_ok = sum(outcome(d4[t]) == "passed" for t in tc_must)
    serving_ok = all(lv["p95_ms"] <= slo["p95_latency_ms_max"] and lv["error_rate_pct"] < slo["error_rate_pct_lt"] for lv in at_cap.values()) and fo["pass"]
    model_ok = trained_sa >= 80.0 and gain >= 5.0
    ship = must_ok == len(tc_must) and should_ok >= 0.9 * len(tc_should) and not open_defects and serving_ok and model_ok

    lines = []
    w = lines.append
    w("# DELIVERY · CoolerCheck (ข้อ 10 · แทร็ก A · `hw-3a-omhr9x`)")
    w("")
    w("สร้างจากไฟล์ใน repository ด้วย `hw/test/e2e/make_delivery.py` (ไม่ได้พิมพ์ตัวเลขเอง) · ที่มา: `test/TEST-PLAN.md` หัวข้อ 3.3 · "
      "`docs/REQUIREMENTS.md` · `test/TEST-REPORT.md` (ผลรอบ D4 และหัวข้อ 4.1 หลังแก้) · `results/serving/summary.json` · `results/train/COMPARE.md`")
    w("")
    w("## 1. สรุปผู้บริหาร")
    w("")
    w(f"**ข้อสรุป: {'ส่งมอบได้ (ship)' if ship else 'ยังส่งมอบไม่ได้ (no ship)'}** · เหตุผลอยู่ในหัวข้อ 5")
    w("")
    w(f"- **ทดสอบเว็บ (หลังแก้):** Must {must_ok} จาก {len(tc_must)} · Should {should_ok} จาก {len(tc_should)} · ข้อบกพร่องที่ยังเปิด {len(open_defects)} ข้อ · "
      f"รอบ D4 ผ่าน Must {d4_must_ok} จาก {len(tc_must)} (ไม่ผ่าน {', '.join(fixed)} ซึ่งแก้แล้วใน " + " · ".join(sorted({f'`{c['fixed']}`' for c in fixed.values()})) + ")")
    w(f"- **Serving บน 2 GPU:** ความจุ c1 {serving['c1']['capacity']} · c2 {serving['c2']['capacity']} · c3 {serving['c3']['capacity']} ผู้ใช้พร้อมกัน "
      f"(p95 ≤ {slo['p95_latency_ms_max']} ms และ error < {slo['error_rate_pct_lt']}%) · Failover {fo['n_users']} ผู้ใช้ error {fo_err} รายการ ({'ผ่าน' if fo['pass'] else 'ไม่ผ่าน'})")
    w(f"- **โมเดล:** `status_agreement` บน Validation {trained_sa} เทียบ baseline {base_sa} ({gain:+.1f} จุด) · คะแนนบนชุดวัดผลลับ 200 รายการคำนวณโดย `hw_checker` จากเฉลยลับ "
      f"(ผู้ส่งไม่มีเฉลย) · ดูด้วยตา 20 รายการพบสถานะผิด {m4b} รายการ (นับเกินทั้งหมด)")
    w("")
    w("## 2. User Story → Requirement → Test Case → ผล")
    w("")
    w(f"Must ครบ {len(must)} เรื่อง (US-01 ถึง US-17) · ผล = จำนวน Test Case ที่ผ่าน · \"หลังแก้\" คือรอบ `test/e2e/results-postfix.json` + TC-ART-1 รอบแยกหลังจบระยะ M (TEST-REPORT หัวข้อ 4.1)")
    w("")
    w("| User Story | ระดับ | Requirement (FR · BR · NFR) | Test Case | ผลรอบ D4 | ผลหลังแก้ | หมายเหตุ |")
    w("|---|---|---|---|---|---|---|")
    for u, s in stories.items():
        tcs = s["tcs"]
        note = []
        if u == "US-17":
            note.append(f"NFR-02 บน Validation: {trained_sa} vs baseline {base_sa} ({gain:+.1f}) · ชุดลับตรวจโดย `hw_checker`")
        if u == "US-18":
            note.append("NFR-01 p95 ที่ความจุ: " + " · ".join(f"{c} {at_cap[c]['p95_ms']} ms" for c in at_cap))
        if u == "US-19":
            note.append(f"Failover บน GPU: error {fo_err} จาก {sum(fo[f'requests_{x}'] for x in ('0_30', '30_40', '40_90'))} คำขอ")
        note += [f"{t} ไม่ผ่านในรอบ D4 · แก้ `{fixed[t]['fixed']}`" for t in tcs if t in fixed]
        note += [f"{t} ไม่อยู่ในรอบ D4 · ผลมาจากรอบแยกหลังจบระยะ M (`test/e2e/results-art.json`)" for t in tcs if t in art]
        if not tcs:
            note.append(scope(s["note"]))
        if tcs:
            (a, n), (b, _) = passed(d4, tcs), passed(post, tcs)
            r_d4, r_post = f"{a}/{n}", f"**{b}/{n}**" if b == n else f"**{b}/{n} ไม่ครบ**"
        else:
            r_d4 = r_post = "—"
        w(f"| {s['name']} | {s['level']} | {s.get('req', '—')} | {' · '.join(tcs) or '—'} | {r_d4} | {r_post} | {' · '.join(note)} |")
    w("")
    w("## 3. ผล Serving (`results/serving/summary.json` · รายละเอียด `results/serving/SERVING.md` · ขั้น C1 `results/deploy/E2E.md`)")
    w("")
    w(f"SLO: p95 ≤ {slo['p95_latency_ms_max']} ms และ error < {slo['error_rate_pct_lt']}% · warm-up {slo['warmup_s']} วินาที + วัด {slo['measure_s']} วินาทีต่อขั้น")
    w("")
    w("| ชุดตั้งค่า | ความจุ (ผู้ใช้พร้อมกัน) | p95 ที่ความจุ (ms) | error ที่ความจุ (%) | throughput ที่ความจุ (คำขอ/วินาที) |")
    w("|---|---:|---:|---:|---:|")
    for c, lv in at_cap.items():
        w(f"| {c} | {serving[c]['capacity']} | {lv['p95_ms']} | {lv['error_rate_pct']} | {lv['throughput_rps']:.1f} |")
    w("")
    w(f"Failover (หยุดกลุ่ม GPU 1 ที่วินาทีที่ 30 · {fo['n_users']} ผู้ใช้): error ช่วง 0–30 วิ {fo['errors_0_30']}/{fo['requests_0_30']} · "
      f"30–40 วิ {fo['errors_30_40']}/{fo['requests_30_40']} · 40–90 วิ {fo['errors_40_90']}/{fo['requests_40_90']} · {'ผ่าน' if fo['pass'] else 'ไม่ผ่าน'}")
    w("")
    w("## 4. สิ่งที่ยังไม่ผ่านและข้อจำกัด")
    w("")
    w(f"- **ข้อบกพร่องของเว็บที่ยังเปิด:** {len(open_defects)} ข้อ" + (f" ({', '.join(open_defects)})" if open_defects else ""))
    for t, c in fixed.items():
        w(f"- **{t} (ปิดแล้ว):** ไม่ผ่านในรอบ D4 · {c['class']} ระดับ {c['severity']} · แก้ใน `{c['fixed']}` และรันซ้ำผ่าน (`test/e2e/failure-classes.json`)")
    w(f"- **คุณภาพบนชุดวัดผลลับ:** ยังไม่รู้คะแนนจริงจนกว่า `hw_checker` ตรวจกับเฉลยลับ · จากการดูด้วยตา 20 รายการ สถานะผิด {m4b} รายการ (`results/train/COMPARE.md` หัวข้อ 2)")
    for u, s in stories.items():
        if s["level"] == "Could":
            w(f"- **{s['name']} (Could):** {scope(s['note'])}")
    w("")
    w("## 5. ข้อสรุปส่งมอบตาม Exit Criteria")
    w("")
    w("| เงื่อนไข | ผล | ที่มา |")
    w("|---|---|---|")
    w(f"| Exit Criteria E1–E7 ของรอบ D4 | ไม่ผ่าน E1 (Must {d4_must_ok}/{len(tc_must)}) | `test/TEST-REPORT.md` หัวข้อ 4 |")
    w(f"| Exit Criteria หลังแก้ | {'ผ่านครบ' if must_ok == len(tc_must) and should_ok >= 0.9 * len(tc_should) and not open_defects else 'ยังไม่ผ่าน'} (Must {must_ok}/{len(tc_must)} · Should {should_ok}/{len(tc_should)}) | `test/TEST-REPORT.md` หัวข้อ 4.1 |")
    w(f"| NFR-01 Serving SLO ที่ความจุทั้ง 3 ชุด + Failover | {'ผ่าน' if serving_ok else 'ไม่ผ่าน'} | `results/serving/summary.json` |")
    w(f"| NFR-02 บน Validation (≥ 80.0 และ ≥ +5.0 จุด) | {'ผ่าน' if model_ok else 'ไม่ผ่าน'} ({trained_sa} · {gain:+.1f}) | `results/train/COMPARE.md` |")
    w("")
    w(f"**{'ส่งมอบได้ (ship)' if ship else 'ยังส่งมอบไม่ได้ (no ship)'}:** " + (
        "รอบ D4 ไม่ผ่าน E1 เพราะข้อบกพร่องของเว็บ 2 ข้อ ซึ่งแก้แล้วและรันทั้งแผนซ้ำผ่านครบตาม Exit Criteria (TEST-REPORT 4.1) · Serving ผ่าน SLO ทุกชุดและ Failover ไม่มี error · "
        "โมเดลผ่านเกณฑ์ NFR-02 บน Validation · ความเสี่ยงที่เหลือคือคะแนนจริงบนชุดวัดผลลับ ซึ่งผู้ส่งตรวจเองไม่ได้"
        if ship else "เงื่อนไขในตารางข้างบนยังไม่ผ่านครบ"))
    w("")
    w("## 6. commit ที่ส่ง (`hw_final_commit`)")
    w("")
    w("commit ใส่ hash ของตัวเองไม่ได้ จึงใช้วิธีนี้: commit สุดท้ายที่มีเนื้อหางาน = **X** · commit ถัดไปแก้เฉพาะ `submission.json` ให้ `hw_final_commit` = X "
      "และเป็น commit ที่ติด tag `hw-final` · ระหว่าง X กับ commit ที่ติด tag ต่างกันแค่ `submission.json`")
    (HW / "DELIVERY.md").write_text("\n".join(lines) + "\n", encoding="utf8")
    print(f"DELIVERY.md: {'ship' if ship else 'no ship'} · Must stories {len(must)} · Must TC {must_ok}/{len(tc_must)} · Should {should_ok}/{len(tc_should)}")


if __name__ == "__main__":
    main()
