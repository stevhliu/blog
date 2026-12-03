"""Flatten a photographed page whose surface curls, from all of its text.

Every text line and rule on the page is tracked in vertical slices, in
bands that say where to look (a band is a rectangle of the page holding
lines that span its width). All the observations are then fitted at once:

    y_observed = Y_line + d(x, y)

where Y_line is each line's unknown true height and d is one smooth
surface, a polynomial in x and y with no x-free terms (those are the
lines' own heights). One surface for the whole page means a region's
correction comes from the lines in and around it; nothing is carried
over from elsewhere. The remap then samples each output pixel from
(x, y + d), and a sideways shift and lean centre the text block.

usage: dewarp.py in.png out.png edge_y0 edge_y1 band...
  band: y0,y1,x0,x1,slices (fractions)
  edge_y*: two rows (px) on a justified paragraph, for its lean and centre
"""
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lines import text_mask  # noqa: E402

src, out = sys.argv[1:3]
ea, eb = int(sys.argv[3]), int(sys.argv[4])
bands = [[float(v) for v in b.split(",")] for b in sys.argv[5:]]

img = cv2.imread(src)
h, w = img.shape[:2]
mask = text_mask(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY))

obs = []
line_id = 0
for y0, y1, x0, x1, slices in bands:
    ya, yb, xa, xb, slices = int(y0 * h), int(y1 * h), int(x0 * w), int(x1 * w), int(slices)
    m = mask[ya:yb, xa:xb]
    rows = np.convolve(m.sum(1).astype(float), np.ones(5) / 5, "same")
    on = np.concatenate([[False], rows > rows.max() * 0.15, [False]])
    edges = np.flatnonzero(np.diff(on.astype(int)))
    for s, e in zip(edges[::2], edges[1::2]):
        if e - s < 4:
            continue
        pad = max((e - s) // 2, 4)
        lo, hi = max(0, s - pad), min(m.shape[0], e + pad)
        found = []
        for i in range(slices):
            a, b = (xb - xa) * i // slices, (xb - xa) * (i + 1) // slices
            prof = m[lo:hi, a:b].sum(1).astype(float)
            if prof.sum() > 20:
                found.append((xa + (a + b) / 2, ya + lo + (prof * np.arange(len(prof))).sum() / prof.sum()))
        if len(found) >= 3:
            obs += [(line_id, x, y) for x, y in found]
            line_id += 1

obs = np.array(obs)
ids, ox, oy = obs[:, 0].astype(int), obs[:, 1], obs[:, 2]
xn = (ox - w / 2) / (w / 2)
yn = oy / h * 2 - 1
terms = [(p, q) for p in (1, 2) for q in (0, 1, 2, 3)]


def design(xn, yn):
    return np.stack([xn**p * yn**q for p, q in terms], axis=1)


A = np.zeros((len(obs), line_id + len(terms)))
A[np.arange(len(obs)), ids] = 1
A[:, line_id:] = design(xn, yn)
keep = np.ones(len(obs), bool)
for _ in range(2):
    sol, *_ = np.linalg.lstsq(A[keep], oy[keep], rcond=None)
    res = oy - A @ sol
    keep = np.abs(res) < max(3 * np.std(res[keep]), 2.0)
coef = sol[line_id:]

step = 8
gx = np.arange(0, w + step, step, dtype=np.float64)
gy = np.arange(0, h + step, step, dtype=np.float64)
GX, GY = np.meshgrid((gx - w / 2) / (w / 2), gy / h * 2 - 1)
dy = (design(GX.ravel(), GY.ravel()) @ coef).reshape(GX.shape)
dy = cv2.resize(dy.astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)


def left_edge(y):
    return np.flatnonzero(mask[y - 15 : y + 15].any(0)).min()


la, lb = left_edge(ea), left_edge(eb)
lean = (lb - la) / (eb - ea)
right_edge = np.flatnonzero(mask[ea - 15 : ea + 15].any(0)).max()
shift = (la + right_edge) / 2 - w / 2

X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
flat = cv2.remap(img, X + shift + lean * (Y - ea), Y + dy, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
cv2.imwrite(out, flat)
print(
    f"{line_id} lines, {int(keep.sum())}/{len(obs)} observations kept, fit residual rms {np.sqrt((res[keep] ** 2).mean()):.2f}px; "
    f"correction range {dy.min():+.1f}..{dy.max():+.1f}px; lean {lean * 1000:.2f}px/1000px; shift {shift:+.1f}px"
)
