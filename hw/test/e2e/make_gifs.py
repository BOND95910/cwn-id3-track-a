"""Convert each test video of results.json to hw/evidence/gif/<TC-id>.gif (10 fps · 960 px · <= 20 s · <= 3 MB).

Run after `npx playwright test` (BUG_MODE=0, video on):  python make_gifs.py [results.json]
The GIF starts at the first non-blank frame (data setup before the browser part leaves the page on a blank
about:blank) and ends 1.5 s after the 'rec-end' annotation when present. A browser part longer than 20 s is sped up (setpts), not cut.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "evidence" / "gif"
MAX_BYTES, MAX_S = 3_000_000, 20.0  # README "3 MB": the stricter decimal reading


def specs(suite):
    for sp in suite.get("specs", []):
        yield sp
    for child in suite.get("suites", []):
        yield from specs(child)


def video_seconds(path):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-f", "null", "-"], capture_output=True, text=True).stderr
    t = re.findall(r"time=(\d+):(\d+):(\d+\.\d+)", out)[-1]
    return int(t[0]) * 3600 + int(t[1]) * 60 + float(t[2])


def first_content(path):
    """Video time of the first frame that is not a blank white about:blank page (YMIN 235)."""
    out = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-vf", "fps=10,signalstats,metadata=print:key=lavfi.signalstats.YMIN:file=-",
                          "-f", "null", "-"], capture_output=True, text=True).stdout
    for t, ymin in re.findall(r"pts_time:([\d.]+)\s+lavfi\.signalstats\.YMIN=(\d+)", out):
        if int(ymin) < 200:
            return float(t)
    return 0.0


def gif_seconds(path):
    with Image.open(path) as im:
        total = 0
        for i in range(im.n_frames):
            im.seek(i)
            total += im.info.get("duration", 100)
    return total / 1000


def convert(video, gif, start, length):
    speed = max(1.0, length / (MAX_S - 0.5))
    for colors in (128, 64, 32):
        vf = (f"setpts=PTS/{speed:.3f},fps=10,scale=960:-1:flags=lanczos,split[a][b];"
              f"[a]palettegen=max_colors={colors}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{start:.2f}", "-t", f"{length:.2f}", "-i", video,
                        "-filter_complex", vf, "-loop", "0", str(gif)], check=True)
        if gif.stat().st_size <= MAX_BYTES:
            break
    return speed, colors


def main():
    results = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "results.json"
    data = json.loads(results.read_text(encoding="utf8"))
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for suite in data["suites"]:
        for sp in specs(suite):
            tc = sp["title"].split()[0]
            test = sp["tests"][0]
            res = test["results"][-1]
            video = next((a["path"] for a in res.get("attachments", []) if a["name"] == "video"), None)
            if not video:
                print(f"{tc:10} no video ({res['status']})")
                continue
            ann = {a["type"]: a.get("description") for a in test.get("annotations", []) + res.get("annotations", [])}
            dur = video_seconds(video)
            # Chromium may emit no frames while the page idles on about:blank during data setup, so the
            # video does not always contain that prefix: anchor on the first non-blank frame instead of
            # the wall-clock rec-start, and map rec-end relative to it.
            content = first_content(video)
            start = max(0.0, content - 0.3)
            end = dur
            if "rec-end" in ann:
                end = min(dur, content + (int(ann["rec-end"]) - int(ann.get("rec-start", 0))) / 1000 + 1.5)
            gif = OUT / f"{tc}.gif"
            speed, colors = convert(video, gif, start, end - start)
            secs, size = gif_seconds(gif), gif.stat().st_size
            total += size
            flag = "" if size <= MAX_BYTES and secs <= MAX_S else "  <-- OVER LIMIT"
            print(f"{tc:10} {secs:5.1f}s {size / 1024:7.0f} KB  speed x{speed:.2f} colors {colors}{flag}")
    print(f"total {total / 1024 / 1024:.1f} MB (limit 90 MB)")


if __name__ == "__main__":
    main()
