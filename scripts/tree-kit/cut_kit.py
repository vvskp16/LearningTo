"""Cut the tree art kit out of the three sheets exported from Figma.

Usage: python3 scripts/tree-kit/cut_kit.py <raw-dir> <out-dir>
<raw-dir> holds plants.png (4x2 grid), leaves.png (5x2 grid) and bark.png, each a full-size PNG with alpha.
Writes square WebP sprites, plants anchored on the bottom edge, ready for apps/web/public/tree-kit/.
See design/reference/tree/kit.md for what each sheet holds.
"""
import sys

import numpy as np
from PIL import Image

raw, out = sys.argv[1].rstrip("/") + "/", sys.argv[2].rstrip("/") + "/"


def cut(sheet, cols, rows, names, size):
    a = np.array(Image.open(raw + sheet).convert("RGBA")).astype(np.float32)
    H, W = a.shape[:2]
    cw, ch = W / cols, H / rows
    for i, name in enumerate(names):
        c, r = i % cols, i // cols
        cell = a[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)].copy()
        # Drop the faint halo the generator leaves, and make the core fully opaque.
        cell[..., 3] = np.clip((cell[..., 3] - 12) / (235 - 12), 0, 1) * 255
        ys, xs = np.where(cell[..., 3] > 8)
        crop = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        h, w = crop.shape[:2]
        s = max(h, w)
        pad = int(s * 0.04)
        sq = np.zeros((s + 2 * pad, s + 2 * pad, 4), np.float32)
        oy, ox = (s - h) + pad, (s - w) // 2 + pad  # everything stands on the bottom edge
        sq[oy:oy + h, ox:ox + w] = crop
        im = Image.fromarray(sq.clip(0, 255).astype(np.uint8), "RGBA").resize((size, size), Image.LANCZOS)
        im.save(out + name + ".webp", "WEBP", quality=88, method=6)
        print(name, w, h)


cut("plants.png", 4, 2, ["seed", "sprout", "seedling", "sapling", "blossom", "green-fruit", "ripe-fruit", "wilted"], 192)
cut("leaves.png", 5, 2, ["leaf-1", "leaf-2", "leaf-3", "leaf-4", "leaf-5", "cluster-3", "cluster-2", "lock", "watering-can", "sparkle"], 128)
Image.open(raw + "bark.png").convert("RGB").resize((256, 256), Image.LANCZOS).save(out + "bark.webp", "WEBP", quality=82, method=6)
