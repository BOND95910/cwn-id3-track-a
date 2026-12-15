"""Re-create the upload files used in EXPLORATION.md (tiny JPEGs named by the mock rule a<cola>_f<fanta>_s<sprite>)."""
import os, shutil, sys
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "files")
os.makedirs(os.path.join(d, "g1"), exist_ok=True)
jpg = bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffd9")
names = ["a8_f6_s6", "a7_f6_s6", "a12_f12_s0", "a12_f12_s2", "a20_f20_s6", "a0_f0_s0", "a3_f3_s3", "fail2_a9_f9_s9", "poison", "cooler_photo"]
names += [f"a8_f6_s6_u2ok{i}" for i in range(3)] + [f"a3_f3_s3_u2al{i}" for i in range(3)]
names += [f"n{i}_a9_f9_s9" for i in range(4)] + [f"u{i}_a9_f9_s9" for i in range(5)]
for n in names:
    open(os.path.join(d, n + ".jpg"), "wb").write(jpg)
for i in range(31):
    open(os.path.join(d, "g1", f"a9_f9_s9_{i:02d}.jpg"), "wb").write(jpg)
open(os.path.join(d, "not_image.jpg"), "wb").write(b"hello, not a jpeg")
pad = lambda size: jpg[:-2] + b"\0" * (size - len(jpg)) + jpg[-2:]
open(os.path.join(d, "big_5mib_plus1.jpg"), "wb").write(pad(5 * 1024 * 1024 + 1))
open(os.path.join(d, "exact_5mib_a9_f9_s9.jpg"), "wb").write(pad(5 * 1024 * 1024))
print("wrote", d)
