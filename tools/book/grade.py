"""Grade a ground-corrected photo of a black cover to the publisher's scan.

Three steps, each measured against the scan: a pedestal (the photo's black
still sits a little above the scan's, from sensor noise the opening can't
see) is taken off in linear light; the white balance is set from the
lettering, which is neutral white in print; and the thin line pattern,
which is all that is left in the mid-tones, has its hue moved to the
scan's. Lettering is kept out of the hue move by a dilated mask.

usage: grade.py in.png scan.png out.png pedestal_L trim_frac out_w out_h [trim_x_frac]
"""
import sys

import cv2
import numpy as np

src, scan, out = sys.argv[1:4]
pedestal, trim = float(sys.argv[4]), float(sys.argv[5])
ow, oh = int(sys.argv[6]), int(sys.argv[7])


def lab_of(path):
    return cv2.cvtColor(cv2.imread(path).astype(np.float32) / 255, cv2.COLOR_BGR2LAB)


def to_lin(l):
    f = (l + 16) / 116
    return np.where(l > 8, f**3, l / 903.3)


def to_l(y):
    return np.where(y > 0.008856, 116 * np.cbrt(y) - 16, 903.3 * y)


lab = lab_of(src)
h, w = lab.shape[:2]
ty, tx = int(h * trim), int(w * (float(sys.argv[8]) if len(sys.argv) > 8 else trim))
lab = lab[ty : h - ty, tx : w - tx]
L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]

p = to_lin(np.float32(pedestal))
L = to_l(np.clip((to_lin(L) - p) / (1 - p), 0, 1)).astype(np.float32)

text = L > 85
wa, wb = a[text].mean(), b[text].mean()
a = a - wa * L / 100
b = b - wb * L / 100

ref = lab_of(scan)
rmid = (ref[..., 0] > 25) & (ref[..., 0] < 75)
ra, rb = ref[..., 1][rmid].mean(), ref[..., 2][rmid].mean()
near_text = cv2.dilate(text.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
# Light printed boxes (the barcode panel) are not line pattern either.
box = cv2.morphologyEx((L > 60).astype(np.uint8), cv2.MORPH_OPEN, np.ones((41, 41), np.uint8))
near_text |= cv2.dilate(box, np.ones((61, 61), np.uint8)) > 0
# A printed box is black on white: any colour in it is the photo's.
inbox = cv2.GaussianBlur((cv2.dilate(box, np.ones((15, 15), np.uint8)) > 0).astype(np.float32), (0, 0), 3)
a = a * (1 - inbox)
b = b * (1 - inbox)
mid = (L > 25) & (L < 75) & ~near_text
ma, mb = a[mid].mean(), b[mid].mean()
weight = np.clip(L / 50, 0, 1.4) * (~near_text)
weight = cv2.GaussianBlur(weight.astype(np.float32), (0, 0), 1.5)
a = a + (ra - ma) * weight
b = b + (rb - mb) * weight

bgr = cv2.cvtColor(np.dstack([L, a, b]).astype(np.float32), cv2.COLOR_LAB2BGR)
bgr = np.clip(bgr * 255 + 0.5, 0, 255).astype(np.uint8)
cv2.imwrite(out, cv2.resize(bgr, (ow, oh), interpolation=cv2.INTER_AREA))
print("white balance a %+.1f b %+.1f; lines a %.1f b %.1f -> scan a %.1f b %.1f" % (wa, wb, ma, mb, ra, rb))
