"""Take a photographed black cover back to the printed black.

The cover's ground is one black everywhere, so whatever the ground reads in
the photo (table light, a glare patch off the laminate) is light added on
top of the print. The ground is found by an opening, which deletes lettering
and the thin line pattern, then smoothed so it follows the soft light and
not the print; light printed boxes (a barcode panel) are left out and filled
in from around them. It is subtracted in linear light, where reflected light
adds, and the result is scaled so the lettering's white is full white.

usage: ground.py in.png out.png [open_px] [sigma_px]
"""
import sys

import cv2
import numpy as np

src, out = sys.argv[1:3]
open_px = int(sys.argv[3]) if len(sys.argv) > 3 else 31
sigma = float(sys.argv[4]) if len(sys.argv) > 4 else 50

img = cv2.imread(src)
lab = cv2.cvtColor(img.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
L = lab[..., 0]


def to_lin(l):
    f = (l + 16) / 116
    return np.where(l > 8, f**3, l / 903.3)


def to_l(y):
    return np.where(y > 0.008856, 116 * np.cbrt(y) - 16, 903.3 * y)


ground = cv2.morphologyEx(L, cv2.MORPH_OPEN, np.ones((open_px, open_px), np.uint8))
valid = (ground < 45).astype(np.float32)
valid = cv2.erode(valid, np.ones((open_px, open_px), np.uint8))
g_lin = to_lin(ground).astype(np.float32)
num = cv2.GaussianBlur(g_lin * valid, (0, 0), sigma)
den = cv2.GaussianBlur(valid, (0, 0), sigma)
# Deep inside a large light box there is no ground near; reach further.
num2 = cv2.GaussianBlur(g_lin * valid, (0, 0), sigma * 5)
den2 = cv2.GaussianBlur(valid, (0, 0), sigma * 5)
excess = np.where(den > 0.05, num / np.maximum(den, 1e-6), num2 / np.maximum(den2, 1e-6))

lin = np.clip(to_lin(L) - excess, 0, None)
white = np.percentile(lin, 99.7)
lin = np.clip(lin / white, 0, 1)
L_new = to_l(lin)
# The added light also washes colour out in proportion; restore chroma by
# how much lightness was taken away, capped so noise in the black stays grey.
gain = np.clip((L_new + 5) / (L + 5), 0.5, 1.6)
chroma = lab[..., 1:] * gain[..., None]
bgr = cv2.cvtColor(np.dstack([L_new, chroma]).astype(np.float32), cv2.COLOR_LAB2BGR)
cv2.imwrite(out, np.clip(bgr * 255 + 0.5, 0, 255).astype(np.uint8))
print("ground L before: min %.1f median %.1f max %.1f; white (linear) %.3f" % (to_l(excess).min(), np.median(to_l(excess)), to_l(excess).max(), white))
