"""Create the test files of TEST-PLAN 1.3 (Pillow). Run: python fixtures/make_fixtures.py

Only files whose bytes matter are written: base.jpg (every a<c>_f<f>_s<s>*.jpg upload reuses these
bytes under its own name, because the mock reads only the file name), the three G2 size files,
the fake .jpg and the real PNG.
"""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent / "out"
OUT.mkdir(exist_ok=True)

Image.new("RGB", (640, 360), (180, 40, 40)).save(OUT / "base.jpg", "JPEG")
Image.new("RGB", (640, 360), (40, 120, 180)).save(OUT / "a8_f8_s8_png.png", "PNG")
(OUT / "a8_f8_s8_fake.jpg").write_bytes(b"not an image")

base = (OUT / "base.jpg").read_bytes()
assert base[:3] == b"\xff\xd8\xff" and base[-2:] == b"\xff\xd9"
for size in (5_242_879, 5_242_880, 5_242_881):  # pad with \x00 after EOI, still a valid JPEG
    p = OUT / f"a8_f8_s8_{size}.jpg"
    p.write_bytes(base + b"\x00" * (size - len(base)))
    assert p.stat().st_size == size

print("fixtures ->", OUT)
